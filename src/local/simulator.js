// Nguồn dữ liệu GIẢ LẬP. Khi làm thật, phần này thay bằng máy chủ đọc một chiều từ WinCC và phần mềm quan trắc.
import { BY, EQUIPMENT, LEVELS } from "./catalog.js";
import { ALERT_LAST, DAY, midnight, state } from "./store.js";

const { sin, cos, PI, floor } = Math, W = (2 * PI) / 24, REF = 1798099200;
const cache = {};
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967295; };
const phase = (c) => (cache[c] ??= hash(c) * 6.28);
const bump = (t, a, b) => (a < t && t < b ? Math.sqrt(sin((PI * (t - a)) / (b - a))) : 0);
export const gap = () => { const d = state().seedDay; return [d - DAY + 8 * 3600, d - DAY + 11 * 3600]; };   // FM03 mất kết nối
const lost = (t) => { const [a, b] = gap(); return a <= t && t < b; };

/** m³ cộng dồn: tích phân của công thức lưu lượng trong value(). */
function volume(c, t) {
  const s = BY[c], p = phase(c), h = (t + 25200) / 3600;
  return s.base * h - s.amp * ((0.55 * cos(W * (h - 9))) / W + (0.22 * cos(h * 1.7 + p)) / 1.7 + (0.13 * cos(h * 6.1 + 2 * p)) / 6.1);
}
export function value(code, t) {
  const s = BY[code], f = s.total_of;
  if ((f || code) === "FM03" && lost(t)) return null;
  if (f) return Math.round(s.daily ? volume(f, t) - volume(f, midnight(t)) : s.start + volume(f, t) - volume(f, REF));
  if (s.base == null) return null;
  const p = phase(code), h = (t + 25200) / 3600;
  let x = s.base + s.amp * (0.55 * sin(W * (h - 9)) + 0.22 * sin(h * 1.7 + p) + 0.13 * sin(h * 6.1 + 2 * p) + 0.1 * (2 * hash(code + floor(t / 5)) - 1));
  if (code === "QT_COD") { const e = state().seedDay - 2 * DAY + 14 * 3600; x += 37 * bump(t, e, e + 3600); for (const a of state().events) x += 40 * bump(t, a, a + ALERT_LAST); }
  return +x.toFixed(s.dec);
}
export function equipment(t) {
  const turn = floor(t / 7200);
  return Object.fromEntries(Object.entries(EQUIPMENT).map(([k, g]) => [k, g.map(([name, n, run]) => ({ name, units: Array.from({ length: n }, (_, i) => (((i - turn) % n) + n) % n < run) }))]));
}
export const levels = (t) => LEVELS.map((l) => {
  const x = 0.5 + 0.44 * sin((t / 3600) * (0.35 + 0.3 * hash(l.code)) + 6.28 * hash(l.code + "p"));
  let s = "binh_thuong";
  for (const [m, hit] of [["H", x > 0.78], ["HH", x > 0.92], ["L", x < 0.2], ["LL", x < 0.08]]) if (hit && l.marks.includes(m)) s = m;
  return { ...l, state: s };
});
