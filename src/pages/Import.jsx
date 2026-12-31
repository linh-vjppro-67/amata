import { useEffect, useRef, useState } from "react";
import { download, fmt, get, num, post } from "../api.js";

const ST = { da_ghi: "Đã ghi", da_huy: "Đã hủy" };
export default function ImportPage() {
  const [res, setRes] = useState(null), [done, setDone] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(""), [list, setList] = useState([]), [ask, setAsk] = useState(null), [drag, setDrag] = useState(false);
  const inp = useRef();
  const load = () => get("/imports").then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const run = async (name, f) => { setBusy(name); setErr(""); try { await f(); } catch (e) { setErr(e.message); } setBusy(""); };
  const pick = (file) => file && run("check", async () => { setDone(null); setRes(null); const b = new FormData(); b.append("file", file); try { setRes(await post("/imports/check", b)); } finally { inp.current.value = ""; } });
  const reset = () => { setRes(null); setDone(null); setErr(""); };
  const discard = () => run("cancel", async () => { await post(`/imports/${res.id}/cancel`); reset(); });
  const ok = res && !res.errors.length, step = done ? 3 : ok ? 2 : 1;
  return <>
    <div className="head"><h1>Nhập dữ liệu từ Excel</h1><button className="btn ghost" onClick={() => run("tpl", () => download("/template"))}>Tải template</button></div>
    <ol className="steps">{["Chọn file", "Kiểm tra và xác nhận", "Đã ghi"].map((n, i) => <li key={n} className={i + 1 < step || done ? "past" : i + 1 === step ? "cur" : ""} aria-current={i + 1 === step ? "step" : undefined}>{n}</li>)}</ol>
    {err && <p className="msg bad" role="alert">{err}</p>}
    {!res && !done && <>
      <label className={"drop" + (drag ? " over" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}>
        <input ref={inp} type="file" accept=".xlsx" onChange={(e) => pick(e.target.files[0])} disabled={!!busy} />
        <b>{busy === "check" ? "Đang kiểm tra file…" : "Kéo file Excel vào đây hoặc bấm để chọn"}</b><span>File .xlsx theo template, tối đa 5 MB. Hệ thống kiểm tra trước, chưa ghi ngay.</span></label>
      <div className="rules"><div><h2>Quy định khi nhập</h2><ul><li>Không ghi đè số thiết bị đã đo. Nhập bù chỉ dùng cho lúc mất kết nối.</li><li>Không nhập tay số quan trắc tự động.</li><li>File còn một lỗi thì cả file chưa được ghi.</li><li>Số nhập tay luôn được đánh dấu riêng trên biểu đồ và file xuất.</li></ul></div>
        <div><h2>File dùng thử</h2><p>Dùng khi trình bày demo.</p><button className="link" onClick={() => run("s", () => download("/sample/dung"))}>Tải file mẫu đúng</button><button className="link" onClick={() => run("s", () => download("/sample/loi"))}>Tải file mẫu có lỗi</button>
          {ask === "reset" ? <span className="ask">Xóa số đã nhập? <button className="link bad" onClick={() => run("reset", async () => { await post("/reset"); setAsk(null); await load(); })}>Xóa</button><button className="link" onClick={() => setAsk(null)}>Giữ lại</button></span> : <button className="link" onClick={() => setAsk("reset")}>Đưa demo về ban đầu</button>}</div></div></>}
    {res && !done && <section>
      <div className="head"><div><h2>{res.filename}</h2><p>{ok ? `${res.total} dòng hợp lệ, chưa ghi vào hệ thống.` : `${res.error_total} lỗi cần sửa. Chưa có dòng nào được ghi.`}</p></div>
        <div className="acts">{ok ? <><button className="btn ghost" disabled={!!busy} onClick={discard}>Bỏ file này</button><button className="btn" disabled={!!busy} onClick={() => run("save", async () => { const r = await post(`/imports/${res.id}/confirm`); setDone(r); load(); })}>{busy === "save" ? "Đang ghi…" : `Ghi ${res.total} dòng`}</button></> : <button className="btn" onClick={reset}>Chọn file khác</button>}</div></div>
      <div className="scroll">{ok ? <table><thead><tr><th>Nhóm</th><th>Thời gian</th><th>Mục</th><th className="r">Giá trị</th><th>Ghi chú</th></tr></thead><tbody>{res.rows.map((r, i) => <tr key={i}><td>{r.sheet}</td><td>{r.when}</td><td>{r.item}</td><td className="r"><span className="n">{num(r.value, 1)}</span> <small>{r.unit}</small></td><td>{r.note}</td></tr>)}</tbody></table>
        : <table><thead><tr><th>Sheet</th><th>Dòng</th><th>Cần sửa</th></tr></thead><tbody>{res.errors.map((e, i) => <tr key={i}><td>{e.sheet || "Cả file"}</td><td>{e.row ?? ""}</td><td>{e.msg}</td></tr>)}</tbody></table>}</div></section>}
    {done && <section className="ok-box" role="status"><h2>Đã ghi {done.rows} dòng</h2><p>Số liệu đã có trên trang Điện và hóa chất và trên biểu đồ.</p><div className="acts"><a className="btn" href="#/dien-hoa-chat">Xem số liệu</a><button className="btn ghost" onClick={reset}>Nhập file khác</button></div></section>}
    <section><h2>Các lần đã nhập</h2>{!list.length ? <p className="empty">Chưa có lần nhập nào.</p> : <div className="scroll"><table><thead><tr><th>File</th><th>Thời điểm</th><th>Người nhập</th><th className="r">Số dòng</th><th>Trạng thái</th><th /></tr></thead><tbody>{list.map((b) => <tr key={b.id} className={b.status}><td>{b.filename}</td><td>{fmt.time(b.created)} ngày {fmt.full(b.created)}</td><td>{b.username}</td><td className="r n">{b.n_rows}</td><td>{ST[b.status]}</td>
      <td className="r">{b.status === "da_ghi" && (ask === b.id ? <span className="ask">Gỡ {b.n_rows} dòng? <button className="link bad" disabled={!!busy} onClick={() => run("c", async () => { await post(`/imports/${b.id}/cancel`); setAsk(null); await load(); })}>Gỡ</button><button className="link" onClick={() => setAsk(null)}>Giữ lại</button></span> : <button className="link" onClick={() => setAsk(b.id)}>Hủy lần nhập</button>)}</td></tr>)}</tbody></table></div>}</section>
  </>;
}
