import { deriveKey, encryptString, decryptString, randomSalt, PBKDF2_ITERATIONS } from './crypto';
import { readItem, writeItem, removeItem } from './vault';
import { collectRecords, DEVICE_ONLY, RECORD_PREFIX, MIN_BACKUP_PASSWORD, MAX_BACKUP_BYTES, MAX_ITERATIONS } from './backup';
import { CHILDREN_KEY, EMPTY_CHILDREN, ChildRecord, ChildrenState, updateChild } from '../context/children';

/**
 * Family sharing by file: one child's records, locked with a password, for a
 * parent to send to another parent. Nothing goes to a server. The child keeps
 * the same id on both phones, so opening a newer file updates that child
 * instead of adding a second copy.
 */
// Internal format marker keeps the app's old name, like backups do.
export const SHARE_FORMAT = 'pedipulse-child-share';

interface ShareFile {
  format: typeof SHARE_FORMAT;
  version: 1;
  createdAt: string;
  salt: string;
  iterations: number;
  data: string;
}

export interface ChildShare {
  child: ChildRecord;
  records: Record<string, string>;
  createdAt: string;
}

export class ShareError extends Error {}

const CHILD_ID = /^[A-Za-z0-9-]{1,64}$/;

/** True for a record that belongs to this child, such as pedipulse_history:<id> or pedipulse_moments_<id>. */
export const belongsToChild = (key: string, childId: string): boolean =>
  key.startsWith(RECORD_PREFIX) && !DEVICE_ONLY.includes(key) && (key.endsWith(`:${childId}`) || key.endsWith(`_${childId}`));

const readChildren = (): ChildrenState => {
  const raw = readItem(CHILDREN_KEY);
  if (!raw) return EMPTY_CHILDREN;
  try { return JSON.parse(raw) as ChildrenState; } catch { return EMPTY_CHILDREN; }
};

/** One child's profile and records from this phone. */
export function collectChild(childId: string): { child: ChildRecord; records: Record<string, string> } {
  const child = readChildren().children.find(c => c.id === childId);
  if (!child) throw new ShareError("Couldn't find that child on this phone.");
  const records = Object.fromEntries(Object.entries(collectRecords()).filter(([k]) => belongsToChild(k, childId)));
  return { child, records };
}

export async function createChildShare(password: string, childId: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  if (password.length < MIN_BACKUP_PASSWORD) throw new ShareError(`Use a password of at least ${MIN_BACKUP_PASSWORD} characters.`);
  const payload = collectChild(childId);
  const salt = randomSalt();
  const key = await deriveKey(password, salt, iterations);
  const file: ShareFile = {
    format: SHARE_FORMAT,
    version: 1,
    createdAt: new Date().toISOString(),
    salt,
    iterations,
    data: await encryptString(key, JSON.stringify(payload)),
  };
  return JSON.stringify(file);
}

/** Opens a share file. Throws ShareError with a message safe to show. */
export async function readChildShare(text: string, password: string): Promise<ChildShare> {
  const damaged = () => new ShareError('This file is damaged.');
  if (text.length > MAX_BACKUP_BYTES) throw new ShareError('This file is too large to be a Paeds Pouch share file.');
  let file: ShareFile;
  try { file = JSON.parse(text); } catch { throw new ShareError("This isn't a Paeds Pouch share file."); }
  if (file?.format !== SHARE_FORMAT || file.version !== 1 || typeof file.salt !== 'string' || typeof file.data !== 'string') {
    throw new ShareError("This isn't a Paeds Pouch share file, or it was made by a newer version.");
  }
  if (!Number.isInteger(file.iterations) || file.iterations < 1 || file.iterations > MAX_ITERATIONS || !/^[A-Za-z0-9+/=]{16,64}$/.test(file.salt)) throw damaged();
  let json: string;
  try {
    json = await decryptString(await deriveKey(password, file.salt, file.iterations), file.data);
  } catch {
    throw new ShareError("That password doesn't open this file.");
  }
  let parsed: any;
  try { parsed = JSON.parse(json); } catch { throw damaged(); }
  const child = parsed?.child;
  if (!child || typeof child !== 'object' || typeof child.id !== 'string' || !CHILD_ID.test(child.id) || typeof child.name !== 'string') throw damaged();
  const records = parsed.records;
  if (!records || typeof records !== 'object' || Array.isArray(records)) throw damaged();
  const entries = Object.entries(records as Record<string, unknown>);
  if (!entries.every(([k, v]) => belongsToChild(k, child.id) && typeof v === 'string')) throw damaged();
  return { child, records: records as Record<string, string>, createdAt: typeof file.createdAt === 'string' ? file.createdAt : '' };
}

/** True when this phone already has the child in the file. */
export const hasChild = (childId: string): boolean => readChildren().children.some(c => c.id === childId);

/**
 * Adds the child, or replaces that child's profile and records with the file's.
 * Other children and device settings are left alone. The child becomes the active one.
 */
export async function applyChildShare({ child, records }: ChildShare): Promise<void> {
  const state = readChildren();
  const exists = state.children.some(c => c.id === child.id);
  const withChild: ChildrenState = exists ? state : { ...state, children: [...state.children, child] };
  // updateChild drops any old account fields (email, password) from the profile.
  const next = { ...updateChild(withChild, child.id, child), activeId: child.id };

  for (const key of Object.keys(collectRecords())) {
    if (belongsToChild(key, child.id) && !(key in records)) removeItem(key);
  }
  for (const [key, value] of Object.entries(records)) await writeItem(key, value);
  await writeItem(CHILDREN_KEY, JSON.stringify(next));
}

// The file name leaves out the child's name, since the file may be sent by message or email.
export const shareFileName = (date = new Date()) => `paeds-pouch-share-${date.toISOString().slice(0, 10)}.json`;
