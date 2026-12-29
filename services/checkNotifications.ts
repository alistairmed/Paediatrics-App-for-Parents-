import { isNativeApp } from '../config/platform';
import { PlannedReminder } from '../clinical/vaccineReminders';

/**
 * Opt-in red book health check reminders, scheduled as local notifications on
 * the phone, like the vaccine ones. Nothing is sent anywhere. Web browsers don't
 * offer this.
 */
export const CHECK_REMINDERS_KEY = 'pedipulse_check_reminders';

export const checkRemindersSupported = (): boolean => isNativeApp();
export const checkRemindersEnabled = (): boolean => {
  try { return localStorage.getItem(CHECK_REMINDERS_KEY) === 'on'; } catch { return false; }
};

const plugin = async () => (await import('@capacitor/local-notifications')).LocalNotifications;

/** Replaces this child's scheduled check reminders with the given plan. */
export async function syncCheckReminders(childId: string, plan: PlannedReminder[]): Promise<void> {
  if (!checkRemindersSupported() || !checkRemindersEnabled()) return;
  const LocalNotifications = await plugin();
  const { notifications } = await LocalNotifications.getPending();
  const old = notifications.filter(n => n.extra?.kind === 'check' && n.extra?.childId === childId);
  if (old.length) await LocalNotifications.cancel({ notifications: old.map(n => ({ id: n.id })) });
  if (!plan.length) return;
  await LocalNotifications.schedule({
    notifications: plan.map(r => ({
      id: r.id,
      title: r.title,
      body: r.body,
      schedule: { at: r.at },
      extra: { kind: 'check', childId },
    })),
  });
}

/** Asks for permission and turns check reminders on. Resolves false if the parent declines. */
export async function enableCheckReminders(): Promise<boolean> {
  if (!checkRemindersSupported()) return false;
  const LocalNotifications = await plugin();
  const status = await LocalNotifications.requestPermissions();
  if (status.display !== 'granted') return false;
  localStorage.setItem(CHECK_REMINDERS_KEY, 'on');
  return true;
}

/** Turns check reminders off and cancels every scheduled one. */
export async function disableCheckReminders(): Promise<void> {
  localStorage.removeItem(CHECK_REMINDERS_KEY);
  if (!checkRemindersSupported()) return;
  const LocalNotifications = await plugin();
  const { notifications } = await LocalNotifications.getPending();
  const checks = notifications.filter(n => n.extra?.kind === 'check');
  if (checks.length) await LocalNotifications.cancel({ notifications: checks.map(n => ({ id: n.id })) });
}
