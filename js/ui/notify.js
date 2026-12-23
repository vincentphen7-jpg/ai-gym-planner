// Optional message on the phone when the rest is over and the app is not on screen.
// A web app gets little or no time in the background, so this can come late or not at all. The app says so in Profile.
import { S } from './common.js';
import { T } from '../i18n.js';

const TAG = 'gym-rest';
export const canNotify = () => typeof Notification !== 'undefined' && 'serviceWorker' in navigator;
export const notifyOn = () => canNotify() && S().settings.restNotify && Notification.permission === 'granted';
/** Asks the browser once. Returns 'granted', 'denied', 'default' or 'unsupported'. */
export async function askNotify() { if (!canNotify()) return 'unsupported'; try { return await Notification.requestPermission(); } catch { return 'denied'; } }
const reg = () => navigator.serviceWorker.getRegistration().catch(() => null);
export async function noteRestOver(text) {
  if (!document.hidden || !notifyOn()) return;
  try { await (await reg())?.showNotification(T('Rest is over'), { body: text, tag: TAG, icon: 'icons/icon-192.png', renotify: true }); } catch {}
}
export async function clearRestNote() { if (!notifyOn()) return; try { (await (await reg())?.getNotifications({ tag: TAG }))?.forEach(n => n.close()); } catch {} }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) clearRestNote(); });
