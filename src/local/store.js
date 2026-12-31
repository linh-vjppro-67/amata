// Dữ liệu demo lưu trong trình duyệt của từng người (localStorage).
import { KINDS } from "./catalog.js";
export const DAY = 86400, TZ = 7 * 3600, HISTORY = 30 * DAY, ALERT_AFTER = 180, ALERT_LAST = 300;
const KEY = "amata_demo_v1";
export const now = () => Math.floor(Date.now() / 1000);
export const midnight = (t) => Math.floor((t + TZ) / DAY) * DAY - TZ;
export const isoDay = (t) => new Date((t + TZ) * 1000).toISOString().slice(0, 10);
export const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function fresh() {
  const d0 = midnight(now()), rnd = random(3), daily = [];
  for (let i = 2; i < 16; i++) {
    const t = d0 - i * DAY, f = new Date((t + TZ) * 1000).getUTCDay() === 0 ? 0.82 : 1;
    for (const kind in KINDS) for (const [item, b] of Object.entries(KINDS[kind].items)) daily.push({ batch: 1, kind, day: isoDay(t), item, value: Math.round(b * f * (0.92 + rnd() * 0.16) * 10) / 10, note: "" });
  }
  return { seedDay: d0, events: [], daily, points: [], nextId: 2, batches: [{ id: 1, filename: "Du lieu mau 14 ngay.xlsx", username: "admin", created: d0 - DAY, status: "da_ghi", n_rows: daily.length }] };
}
let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (!db || now() - db.seedDay > 8 * DAY) db = fresh();   // quá cũ thì tạo lại cho khớp ngày hiện tại
export const state = () => db;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
export function reset() { db = fresh(); planAlert(); }
/** Hẹn một lần COD vượt ngưỡng, 3 phút sau khi đăng nhập, để trình bày cảnh báo. */
export function planAlert() {
  const t = now(); db.events = db.events.filter((e) => e > t - 7 * DAY);
  if (!db.events.some((e) => e + ALERT_LAST + 1800 > t)) db.events.push(t + ALERT_AFTER);
  save();
}
save();
