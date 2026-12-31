// "Máy chủ" của bản demo, chạy ngay trong trình duyệt. Khi làm thật, thay src/api.js để gọi máy chủ thật.
import { BY, KINDS, SENSORS, STATION } from "./catalog.js";
import { DAY, isoDay, now, planAlert, reset, save, state } from "./store.js";
import { equipment, levels, value } from "./simulator.js";

const USERS = { admin: { username: "admin", name: "Quản trị trạm", role: "admin" }, user: { username: "user", name: "Người xem", role: "user" } };
const RANGES = { "1h": [3600, 60], "24h": [DAY, 600], "7d": [7 * DAY, 3600], "30d": [30 * DAY, 10800] };
const xl = () => import("./excel.js");
const fail = (m) => { throw new Error(m); };
const over = (s, v) => v != null && ((s.high != null && v > s.high) || (s.low != null && v < s.low));
let pending = null;

export async function login({ username, password }) {
  const u = username.trim().toLowerCase(), h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(u + ":" + password)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (!Object.hasOwn(USERS, u) || __PW__[u] !== h) fail("Sai tên đăng nhập hoặc mật khẩu.");
  planAlert();
  return { token: u, user: USERS[u] };
}
export const userOf = (token) => (Object.hasOwn(USERS, token || "") ? USERS[token] : null);

function alerts() {
  const t = now(), out = [];
  for (const s of SENSORS) {
    if (s.group !== "quan_trac" || s.high == null) continue;
    const times = []; for (let x = Math.ceil((t - 7 * DAY) / 600) * 600; x < t - DAY; x += 600) times.push(x);
    for (let x = Math.ceil((t - DAY) / 60) * 60; x < t; x += 60) times.push(x);
    times.push(t);
    let cur = null;
    for (const x of times) {
      const v = value(s.code, x); if (!over(s, v)) continue;
      const hi = v > s.high;
      if (cur && x - cur.end <= 660) { cur.end = x; cur.peak = hi ? Math.max(cur.peak, v) : Math.min(cur.peak, v); }
      else out.push((cur = { code: s.code, name: s.name, unit: s.unit, limit: hi ? s.high : s.low, start: x, end: x, peak: v, active: false }));
      if (x === t) cur.active = true;
    }
  }
  return out.sort((a, b) => b.start - a.start);
}

export const view = {
  meta: () => ({ station: STATION, sensors: SENSORS, kinds: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, { unit: v.unit, items: Object.keys(v.items) }])) }),
  live() { const t = now(); return { ts: t, equipment: equipment(t), levels: levels(t), values: Object.fromEntries(SENSORS.map((s) => { const v = value(s.code, t); return [s.code, { value: v, state: v == null ? "mat_tin_hieu" : over(s, v) ? "vuot" : "binh_thuong" }]; })) }; },
  series(q) {
    const code = q.get("code"), [span, step] = RANGES[q.get("range")] || fail("Không có khoảng thời gian này."), to = now(), from = to - span, points = [];
    if (!Object.hasOwn(BY, code)) fail("Không có chỉ số này.");
    for (let t = Math.ceil(from / step) * step; t <= to; t += step) { const v = value(code, t); if (v != null) points.push([t, v]); }
    return { from, to, step, points, manual: state().points.filter((p) => p.code === code && p.ts >= from).sort((a, b) => a.ts - b.ts).map((p) => [p.ts, p.value, p.note]) };
  },
  alerts,
  daily(q) { const d0 = isoDay(now() - q.get("days") * DAY); return state().daily.filter((r) => r.kind === q.get("kind") && r.day >= d0).sort((a, b) => a.day.localeCompare(b.day)); },
};

export const admin = {
  imports: () => [...state().batches].reverse().slice(0, 50),
  async check(file) {
    if (!/\.xlsx$/i.test(file.name)) fail("Chỉ nhận file .xlsx. Hãy dùng template của hệ thống.");
    if (file.size > 5 * 1024 * 1024) fail("File lớn hơn 5 MB. Hãy tách thành nhiều file.");
    const { rows, errors } = await (await xl()).check(await file.arrayBuffer()), id = Date.now();
    pending = errors.length ? null : { id, rows, filename: file.name };
    return { id, filename: file.name, rows: rows.slice(0, 200), total: rows.length, errors: errors.slice(0, 200), error_total: errors.length };
  },
  async confirm(id, user) {
    if (pending?.id !== id) fail("Lần tải này đã được xử lý. Hãy tải lại file.");
    const { conflict } = await xl(), { rows, filename } = pending, db = state();
    const c = rows.map(conflict).find(Boolean); if (c) fail(c);
    const batch = db.nextId++;
    for (const r of rows) r.kind === "nhap_bu" ? db.points.push({ batch, code: r.item, ts: r.ts, value: r.value, note: r.note }) : db.daily.push({ batch, kind: r.kind, day: r.day, item: r.item, value: r.value, note: r.note });
    db.batches.push({ id: batch, filename, username: user.username, created: now(), status: "da_ghi", n_rows: rows.length });
    pending = null; save();
    return { ok: true, rows: rows.length };
  },
  /** Gỡ số nhập tay của một lần tải. Không đụng tới số thiết bị. */
  cancel(id) {
    if (pending?.id === id) { pending = null; return { ok: true }; }
    const db = state(), b = db.batches.find((x) => x.id === id && x.status === "da_ghi") || fail("Lần tải này đã được hủy.");
    b.status = "da_huy"; db.daily = db.daily.filter((r) => r.batch !== id); db.points = db.points.filter((r) => r.batch !== id); save();
    return { ok: true };
  },
  reset() { pending = null; reset(); return { ok: true }; },
  template: async () => [await (await xl()).template(), "Template_nhap_du_lieu.xlsx"],
  sample: async (bad) => [await (await xl()).sample(bad), `File_mau_${bad ? "loi" : "dung"}.xlsx`],
  async export(q) {
    const s = q.get("start"), e = q.get("end"), g = (q.get("groups") || "").split(",").filter(Boolean), step = +q.get("step"), days = (Date.parse(e) - Date.parse(s)) / 864e5;
    if (!g.length) fail("Hãy chọn ít nhất một nhóm dữ liệu.");
    if (!(days >= 0)) fail("Ngày kết thúc phải sau ngày bắt đầu.");
    if (days > 92) fail("Mỗi lần xuất tối đa 3 tháng.");
    return [await (await xl()).exportFile(s, e, g, step), `So_lieu_tram_3_${s.replaceAll("-", "")}_${e.replaceAll("-", "")}.xlsx`];
  },
};
