// Template, file mẫu, kiểm tra file tải lên và xuất Excel.
import { BY, KINDS, SENSORS, STATION } from "./catalog.js";
import { DAY, HISTORY, TZ, isoDay, midnight, now, random, state } from "./store.js";
import { gap, value } from "./simulator.js";

const load = async () => (await import("exceljs")).default;
const BF = "Nhập bù", BF_HEAD = ["Thời điểm", "Mã chỉ số", "Giá trị", "Ghi chú"], MAX = 5000;
const head = (k) => ["Ngày", KINDS[k].col, KINDS[k].val, "Ghi chú"];
const wall = (t) => new Date((t + TZ) * 1000);   // Excel lưu giờ địa phương, không có múi giờ
const p2 = (n) => String(n).padStart(2, "0");
const dmy = (t) => { const d = wall(t); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const full = (t) => { const d = wall(t); return `${dmy(t)} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
const codes = SENSORS.filter((s) => s.group === "van_hanh");
const bytes = async (wb) => new Uint8Array(await wb.xlsx.writeBuffer());

function style(ws, widths, format) {
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  if (format) for (let i = 2; i <= 200; i++) ws.getCell(i, 1).numFmt = format;
  ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F5C6E" } }; });
  ws.views = [{ state: "frozen", ySplit: 1 }];
}
const choices = (ws, list) => { for (let i = 2; i <= 500; i++) ws.getCell(i, 2).dataValidation = { type: "list", allowBlank: true, formulae: ['"' + list.join(",") + '"'] }; };

async function book(daily = [], points = []) {
  const X = await load(), wb = new X.Workbook(), g = wb.addWorksheet("Hướng dẫn");
  ["TEMPLATE NHẬP DỮ LIỆU – " + STATION.name.toUpperCase(), "1. Điền vào các sheet Điện, Hóa chất, Nhập bù. Giữ nguyên tên sheet và dòng tiêu đề.",
    "2. Ngày ghi dạng dd/mm/yyyy. Thời điểm ghi dạng dd/mm/yyyy hh:mm.", "3. Sheet Nhập bù chỉ dùng cho lúc thiết bị mất kết nối. Hệ thống không ghi đè số thiết bị đã đo.",
    "4. Không nhập bù cho số quan trắc tự động. Số này chỉ lấy từ phần mềm quan trắc.", "", "Mã chỉ số dùng cho sheet Nhập bù:", ...codes.map((s) => `${s.code}: ${s.name} (${s.unit})`)].forEach((l) => g.addRow([l]));
  g.getColumn(1).width = 100; g.getCell("A1").font = { bold: true, size: 14 };
  for (const k in KINDS) {
    const ws = wb.addWorksheet(KINDS[k].sheet); ws.addRow(head(k));
    daily.filter((r) => r[0] === k).forEach((r) => ws.addRow(r.slice(1)));
    style(ws, [14, 24, 22, 36], "dd/mm/yyyy"); choices(ws, Object.keys(KINDS[k].items));
  }
  const ws = wb.addWorksheet(BF); ws.addRow(BF_HEAD); points.forEach((r) => ws.addRow(r));
  style(ws, [20, 16, 14, 36], "dd/mm/yyyy hh:mm"); choices(ws, codes.map((s) => s.code));
  return bytes(wb);
}
export const template = () => book();

export function sample(bad) {
  const [a, b] = gap(), rnd = random(7), d = wall(midnight(a)), r1 = (x) => Math.round(x * 10) / 10;
  const daily = Object.entries(KINDS).flatMap(([k, v]) => Object.entries(v.items).map(([it, x]) => [k, d, it, r1(x * (0.95 + rnd() * 0.1)), ""])), pts = [];
  for (let t = a + 1800; t < b; t += 1800) pts.push([wall(t), "FM03", r1(189 + rnd() * 18), "Ghi tay trong sổ ca"]);
  if (bad) {
    daily[1] = ["dien", d, "Máy thổi khí", "một nghìn", ""]; daily[4] = ["hoa_chat", d, "Xút vảy", 60, ""];
    daily[6] = ["hoa_chat", wall(a + 400 * DAY), "Polymer anion", 6, ""]; pts[0] = [wall(b + 7200), "FM03", 200, ""]; pts[1] = [pts[1][0], "QT_COD", 45, ""];
  }
  return book(daily, pts);
}

const plain = (v) => { if (v == null) return ""; if (v instanceof Date || typeof v !== "object") return v; if ("result" in v) return plain(v.result); if (v.richText) return v.richText.map((x) => x.text).join(""); return "text" in v ? plain(v.text) : ""; };
function toTime(v, withTime) {
  if (v instanceof Date) return isNaN(v) ? null : Math.round(v.getTime() / 60000) * 60 - TZ;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(String(v).trim()) || (/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim()) || []).slice(0).reduce((o, x, i, a) => (i ? [a[0], a[3], a[2], a[1]] : o), null);
  if (!m || (m[4] && !withTime)) return null;
  const u = Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)), d = new Date(u);
  return d.getUTCDate() === +m[1] && d.getUTCMonth() === m[2] - 1 && +(m[4] || 0) < 24 && +(m[5] || 0) < 60 ? u / 1000 - TZ : null;
}
function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = typeof v === "string" ? v.trim() : "";
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return null;   // "3.180" dạng chữ: không rõ là 3180 hay 3,18
  return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : null;
}
/** Lỗi khi ghi một dòng so với dữ liệu đang có; null nếu ghi được. */
export function conflict(r) {
  const db = state();
  if (r.kind === "nhap_bu") {
    if (r.ts > now() - HISTORY && [-599, 0, 599].some((d) => value(r.item, r.ts + d) != null)) return `Thiết bị ${r.item} đã có số đo lúc này, không được ghi đè.`;
    return db.points.some((p) => p.code === r.item && p.ts === r.ts) ? "Thời điểm này đã nhập bù trước đó." : null;
  }
  return db.daily.some((d) => d.kind === r.kind && d.day === r.day && d.item === r.item) ? `${r.item} ngày ${r.when} đã có số liệu. Muốn thay, hãy hủy lần tải cũ trước.` : null;
}
export async function check(buffer) {
  const one = (msg) => ({ rows: [], errors: [{ sheet: "", row: null, msg }] });
  const X = await load(), wb = new X.Workbook();
  try { await wb.xlsx.load(buffer); } catch { return one("Không đọc được file. Hãy lưu lại dưới dạng .xlsx rồi tải lên."); }
  const jobs = [...Object.keys(KINDS).map((k) => [KINDS[k].sheet, k, head(k)]), [BF, "nhap_bu", BF_HEAD]].filter((j) => wb.getWorksheet(j[0]));
  if (!jobs.length) return one("File không đúng template: thiếu các sheet Điện, Hóa chất, Nhập bù.");
  const rows = [], errors = [], seen = new Set(), t0 = now(); let total = 0;
  for (const [sheet, kind, header] of jobs) {
    const ws = wb.getWorksheet(sheet), read = (i) => [1, 2, 3, 4].map((c) => plain(ws.getCell(i, c).value)), err = (row, msg) => errors.push({ sheet, row, msg });
    if (read(1).some((x, i) => String(x).trim() !== header[i])) { err(1, "Dòng tiêu đề đã bị đổi. Hãy dùng lại template."); continue; }
    for (let i = 2, last = Math.min(ws.rowCount, 20000); i <= last; i++) {
      const r = read(i); if (r.every((x) => String(x).trim() === "")) continue;
      if (++total > MAX) { err(i, `File vượt quá ${MAX} dòng. Hãy tách thành nhiều file.`); return { rows, errors }; }
      const bf = kind === "nhap_bu", item = String(r[1]).trim(), note = String(r[3]).trim().slice(0, 200), v = toNumber(r[2]);
      let ts = toTime(r[0], bf);
      if (ts == null) { err(i, "Ngày để trống hoặc sai định dạng."); continue; }
      if (ts > t0) { err(i, "Ngày ở tương lai."); continue; }
      if (v == null) { err(i, `Giá trị “${r[2]}” không phải là số. Ghi dạng số, không gõ dấu phân cách nghìn.`); continue; }
      if (v < 0) { err(i, "Giá trị không được âm."); continue; }
      let row;
      if (bf) {
        const s = Object.hasOwn(BY, item) && BY[item];
        if (!s) { err(i, `Không có mã chỉ số “${item}”.`); continue; }
        if (s.group === "quan_trac") { err(i, "Số quan trắc chỉ lấy từ phần mềm quan trắc, không nhập tay."); continue; }
        row = { sheet, kind, item, ts, when: full(ts), value: v, unit: s.unit, note };
      } else {
        const k = KINDS[kind];
        if (!Object.hasOwn(k.items, item)) { err(i, `Không có “${item}” trong danh mục ${sheet.toLowerCase()}.`); continue; }
        if (v > k.max) { err(i, "Giá trị quá lớn, hãy kiểm tra lại đơn vị."); continue; }
        row = { sheet, kind, item, day: isoDay(ts), when: dmy(ts), value: v, unit: k.unit, note };
      }
      const c = conflict(row), key = [kind, item, row.ts ?? row.day].join("|");
      if (c) { err(i, c); continue; }
      if (seen.has(key)) { err(i, "Trùng với một dòng khác trong file."); continue; }
      seen.add(key); rows.push(row);
    }
  }
  if (!rows.length && !errors.length) return one("File chưa có dòng dữ liệu nào.");
  return { rows, errors };
}

const safe = (s) => (/^[=+\-@]/.test(s) ? "'" + s : s);
export async function exportFile(start, end, groups, step) {
  const X = await load(), wb = new X.Workbook(), day = (d) => Date.parse(d + "T00:00:00Z") / 1000 - TZ, a = day(start), b = day(end) + DAY, t0 = now(), db = state();
  const sheet = (name, cols, widths) => { const ws = wb.addWorksheet(name); ws.addRow(cols); style(ws, widths); return ws; };
  for (const [g, name] of [["quan_trac", "Quan trắc"], ["van_hanh", "Vận hành"]]) {
    if (!groups.includes(g)) continue;
    const ws = sheet(name, ["Thời điểm", "Mã", "Chỉ số", "Giá trị", "Đơn vị", "Nguồn", "Ghi chú"], [18, 11, 34, 13, 10, 32, 30]), src = g === "quan_trac" ? "Phần mềm quan trắc (minh họa)" : "Thiết bị (minh họa)";
    for (const s of SENSORS.filter((x) => x.group === g)) {
      const out = db.points.filter((p) => p.code === s.code && p.ts >= a && p.ts < b).map((p) => [p.ts, p.value, "Nhập tay", safe(p.note)]);
      for (let t = Math.ceil(Math.max(a, t0 - HISTORY) / step) * step; t < b && t <= t0; t += step) { const v = value(s.code, t); if (v != null) out.push([t, v, src, ""]); }
      out.sort((x, y) => x[0] - y[0]).forEach(([t, v, n, note]) => ws.addRow([full(t), s.code, s.name, v, s.unit, n, note]));
    }
  }
  for (const k in KINDS) if (groups.includes(k)) {
    const ws = sheet(KINDS[k].sheet, ["Ngày", KINDS[k].col, KINDS[k].val, "Nguồn", "Ghi chú"], [14, 24, 22, 14, 36]);
    db.daily.filter((r) => r.kind === k && r.day >= start && r.day <= end).sort((x, y) => x.day.localeCompare(y.day)).forEach((r) => ws.addRow([r.day.split("-").reverse().join("/"), r.item, r.value, "Nhập tay", safe(r.note)]));
  }
  return bytes(wb);
}
