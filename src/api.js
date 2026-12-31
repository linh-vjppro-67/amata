import { admin, login, userOf, view } from "./local/server.js";

const KEY = "tram3_user";
let token = null;
try { token = sessionStorage.getItem(KEY); } catch {}
let onExpire = () => {};
export const hasToken = () => !!token;
export const setExpire = (f) => { onExpire = f; };
export function setToken(t) {
  token = t;
  try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch {}
}
function me() { const u = userOf(token); if (!u) { onExpire(); throw new Error("Hãy đăng nhập lại."); } return u; }
function boss() { const u = me(); if (u.role !== "admin") throw new Error("Chỉ tài khoản quản trị được làm việc này."); return u; }

export async function get(path) {
  const u = me(), [p, q] = path.split("?"), name = p.slice(1);
  if (name === "me") return u;
  if (name === "imports") { boss(); return admin.imports(); }
  return view[name](new URLSearchParams(q));
}
export async function post(path, body) {
  if (path === "/login") return login(body);
  const u = boss();
  if (path === "/reset") return admin.reset();
  if (path === "/imports/check") return admin.check(body.get("file"));
  const [, , id, act] = path.split("/");
  return admin[act](+id, u);
}
export async function download(path) {
  boss();
  const [p, q] = path.split("?");
  const [data, name] = p === "/template" ? await admin.template() : p.startsWith("/sample/") ? await admin.sample(p.endsWith("loi")) : await admin.export(new URLSearchParams(q));
  const url = URL.createObjectURL(new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  return name;
}
const vn = (o) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, ...o });
const F = { time: vn({ hour: "2-digit", minute: "2-digit" }), sec: vn({ hour: "2-digit", minute: "2-digit", second: "2-digit" }), day: vn({ day: "2-digit", month: "2-digit" }), full: vn({ day: "2-digit", month: "2-digit", year: "numeric" }) };
export const fmt = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, (ts) => f.format(ts * 1000).replaceAll("-", "/")]));
export const num = (v, dec = 1) => v == null ? "–" : v.toLocaleString("vi-VN", { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const isoDay = (offset = 0) => new Date(Date.now() + 7 * 3600e3 + offset * 864e5).toISOString().slice(0, 10);
