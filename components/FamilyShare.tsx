import React, { useRef, useState } from 'react';
import { createChildShare, readChildShare, applyChildShare, hasChild, shareFileName, ShareError } from '../utils/familyShare';
import { MIN_BACKUP_PASSWORD, MAX_BACKUP_BYTES } from '../utils/backup';
import { useChildProfile } from '../context/ChildProfileContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { Icon } from './Icon';

/** Send one child's records to another parent as a locked file, or open a file they sent. */
export const FamilyShare: React.FC = () => {
  const { children, activeChildId } = useChildProfile();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const [childId, setChildId] = useState(activeChildId);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [openPassword, setOpenPassword] = useState('');
  const [openError, setOpenError] = useState<string | null>(null);

  const chosen = children.find(c => c.id === childId) ?? children[0];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    if (!chosen) return;
    if (password.length < MIN_BACKUP_PASSWORD) return setSendError(`Use a password of at least ${MIN_BACKUP_PASSWORD} characters.`);
    if (password !== confirmation) return setSendError("The two passwords don't match.");
    setBusy(true);
    try {
      const blob = new Blob([await createChildShare(password, chosen.id)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = shareFileName();
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPassword('');
      setConfirmation('');
      showToast('Share file saved. Send it, then tell them the password another way.');
    } catch (err) {
      setSendError(err instanceof ShareError ? err.message : "Couldn't make the share file. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setOpenError(null);
    setBusy(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new ShareError('This file is too large to be a Paeds Pouch share file.');
      const share = await readChildShare(await file.text(), openPassword);
      const name = share.child.name.split(' ')[0] || 'this child';
      const date = new Date(share.createdAt);
      const made = isNaN(date.getTime()) ? 'an unknown date' : date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
      const update = hasChild(share.child.id);
      const ok = await confirm(update
        ? { title: `Update ${name}'s records?`, message: `This replaces ${name}'s records on this phone with the ones in the file from ${made}. Your other children stay as they are.`, confirmLabel: 'Update', danger: true }
        : { title: `Add ${name} to this phone?`, message: `This adds ${name}'s records from the file made on ${made}. Your other children stay as they are.`, confirmLabel: 'Add' });
      if (!ok) return;
      await applyChildShare(share);
      showToast(update ? `${name}'s records are updated.` : `${name} is added.`);
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setOpenError(err instanceof ShareError ? err.message : "Couldn't open this file.");
    } finally {
      setBusy(false);
    }
  };

  const inputClass = "w-full p-3 rounded-xl border-2 border-ink-300 focus:border-terracotta-600 outline-hidden font-black text-ink-900";

  return (
    <section aria-labelledby="family-share-heading" className="bg-white p-6 sm:p-10 rounded-4xl sm:rounded-[3rem] border border-ink-100 shadow-xl space-y-6">
      <div className="flex items-center gap-3">
        <Icon name="family" className="w-7 h-7" />
        <h3 id="family-share-heading" className="text-xl font-black text-ink-800 uppercase tracking-tight">Share with family</h3>
      </div>
      <p className="text-sm font-medium text-ink-600 leading-relaxed">
        Send a child's records to another parent or carer. They open the file in Paeds Pouch on their phone. The file is locked with a password, and nothing goes to us.
      </p>

      {chosen ? (
        <form onSubmit={handleSend} className="space-y-3">
          <h4 className="font-black text-ink-800">Send a share file</h4>
          {children.length > 1 && (
            <label className="block max-w-sm">
              <span className="block text-xs font-bold text-ink-700 mb-1">Child to share</span>
              <select value={chosen.id} onChange={e => setChildId(e.target.value)} className={inputClass}>
                {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-bold text-ink-700 mb-1">File password (at least {MIN_BACKUP_PASSWORD} characters)</span>
              <input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="block text-xs font-bold text-ink-700 mb-1">Repeat password</span>
              <input type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} className={inputClass} />
            </label>
          </div>
          <p className="text-xs font-bold text-amber-800">Tell them the password another way, such as in person or by phone, not in the same message as the file.</p>
          {sendError && <p role="alert" className="text-sm font-bold text-terracotta-700">{sendError}</p>}
          <button type="submit" disabled={busy} className="px-5 py-3 min-h-[44px] rounded-xl bg-terracotta-600 text-white font-black text-xs uppercase tracking-widest disabled:bg-ink-400">
            {busy ? 'Working…' : 'Save Share File'}
          </button>
        </form>
      ) : (
        <p className="text-sm font-bold text-ink-700">Add a child first, then you can share their records.</p>
      )}

      <form onSubmit={handleOpen} className="space-y-3 pt-4 border-t border-ink-100">
        <h4 className="font-black text-ink-800">Open a share file</h4>
        <p className="text-sm font-medium text-ink-600">If you already have this child, their records on this phone are replaced with the ones in the file. Changes don't copy across by themselves, so send a new file after big updates.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" aria-label="Share file" onChange={e => { setFile(e.target.files?.[0] || null); setOpenError(null); }} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => fileRef.current?.click()} className="px-5 py-3 min-h-[44px] rounded-xl bg-white border-2 border-ink-300 text-ink-800 font-black text-xs uppercase tracking-widest">
            Choose Share File
          </button>
          <span className="text-sm font-bold text-ink-600">{file ? file.name : 'No file chosen'}</span>
        </div>
        {file && (
          <>
            <label className="block max-w-sm">
              <span className="block text-xs font-bold text-ink-700 mb-1">File password</span>
              <input type="password" autoComplete="off" value={openPassword} onChange={e => setOpenPassword(e.target.value)} className={inputClass} />
            </label>
            {openError && <p role="alert" className="text-sm font-bold text-terracotta-700">{openError}</p>}
            <button type="submit" disabled={busy || !openPassword} className="px-5 py-3 min-h-[44px] rounded-xl bg-ink-900 text-white font-black text-xs uppercase tracking-widest disabled:bg-ink-400">
              {busy ? 'Working…' : 'Open File'}
            </button>
          </>
        )}
      </form>
    </section>
  );
};
