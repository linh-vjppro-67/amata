import { useEffect, useState } from "react";
import { get, num } from "../api.js";

const dm = (d) => d.slice(8) + "/" + d.slice(5, 7);
function Bars({ name, unit, rows }) {
  const [h, setH] = useState(null), max = Math.max(...rows.map((r) => r.value)), last = rows[rows.length - 1], s = h ?? last;
  return (
    <figure className="bars"><figcaption><span>{name}</span><b className="n">{num(s.value, 1)} <small>{unit}</small></b><small>ngày {dm(s.day)}</small></figcaption>
      <div className="plot" onPointerLeave={() => setH(null)}>{rows.map((r) => <button key={r.day} type="button" aria-label={`Ngày ${dm(r.day)}: ${num(r.value, 1)} ${unit}`} className={s.day === r.day ? "sel" : ""} onPointerEnter={() => setH(r)} onFocus={() => setH(r)} onBlur={() => setH(null)}><i style={{ height: (max ? r.value / max : 0) * 100 + "%" }} /></button>)}</div>
      <div className="xa"><span>{dm(rows[0].day)}</span><span>{dm(last.day)}</span></div></figure>);
}
export default function Usage({ meta, admin }) {
  const [d, setD] = useState(null), [err, setErr] = useState("");
  useEffect(() => { Promise.all([get("/daily?kind=dien&days=16"), get("/daily?kind=hoa_chat&days=16")]).then(([dien, hoa_chat]) => setD({ dien, hoa_chat })).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="msg bad">{err}</p>;
  if (!d) return <p className="empty">Đang tải số liệu…</p>;
  return <>
    <div className="head"><h1>Điện và hóa chất</h1><p>Số nhập từ file Excel hằng ngày{admin && <>. <a href="#/nhap">Nhập thêm số liệu</a></>}</p></div>
    {[["dien", "Điện tiêu thụ"], ["hoa_chat", "Hóa chất sử dụng"]].map(([k, n]) => <section key={k}><h2>{n}</h2>
      {!d[k].length ? <p className="empty">Chưa có số liệu trong 16 ngày qua.{admin && " Tải file Excel ở trang Nhập dữ liệu."}</p> :
        <div className={"multi " + k}>{meta.kinds[k].items.map((it) => { const r = d[k].filter((x) => x.item === it); return r.length > 0 && <Bars key={it} name={it} unit={meta.kinds[k].unit} rows={r} />; })}</div>}</section>)}
  </>;
}
