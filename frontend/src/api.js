const KEY = "tram3_token";
let token = null;
try { token = sessionStorage.getItem(KEY); } catch {}
let onExpire = () => {};
export const hasToken = () => !!token;
export const setExpire = (f) => { onExpire = f; };
export function setToken(t) {
  token = t;
  try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch {}
}
async function call(path, opt = {}) {
  let r;
  try { r = await fetch("/api" + path, { ...opt, headers: { ...(token && { Authorization: "Bearer " + token }), ...opt.headers } }); }
  catch { throw new Error("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại."); }
  if (r.ok) return r;
  if (r.status === 401 && token) onExpire();
  const b = await r.json().catch(() => ({}));
  throw new Error(typeof b.detail === "string" ? b.detail : "Máy chủ báo lỗi " + r.status + ". Thử lại sau ít phút.");
}
export const get = (p) => call(p).then((r) => r.json());
export const post = (p, body) => call(p, { method: "POST", ...(body instanceof FormData ? { body } : body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) }).then((r) => r.json());
export async function download(p) {
  const r = await call(p);
  const name = /filename="(.+?)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || "so_lieu.xlsx";
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  return name;
}
const vn = (o) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, ...o });
const F = { time: vn({ hour: "2-digit", minute: "2-digit" }), sec: vn({ hour: "2-digit", minute: "2-digit", second: "2-digit" }), day: vn({ day: "2-digit", month: "2-digit" }), full: vn({ day: "2-digit", month: "2-digit", year: "numeric" }) };
export const fmt = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, (ts) => f.format(ts * 1000).replaceAll("-", "/")]));
export const num = (v, dec = 1) => v == null ? "–" : v.toLocaleString("vi-VN", { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const isoDay = (offset = 0) => new Date(Date.now() + 7 * 3600e3 + offset * 864e5).toISOString().slice(0, 10);
