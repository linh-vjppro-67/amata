import { useState } from "react";
import { download, isoDay } from "../api.js";

const G = [["quan_trac", "Quan trắc chung 3 trạm", "8 chỉ số từ phần mềm quan trắc"], ["van_hanh", "Vận hành trạm 3", "Lưu lượng tức thời, trong ngày, tổng, pH, oxy hòa tan, tần số"], ["dien", "Điện tiêu thụ", "Số nhập theo ngày"], ["hoa_chat", "Hóa chất sử dụng", "Số nhập theo ngày"]];
export default function ExportPage() {
  const [f, setF] = useState({ start: isoDay(-6), end: isoDay(), step: "3600", groups: G.map((g) => g[0]) }), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  const up = (o) => { setF({ ...f, ...o }); setMsg(null); };
  const go = async (e) => { e.preventDefault(); setBusy(true); setMsg(null);
    try { setMsg({ ok: `Đã xuất ${await download(`/export?start=${f.start}&end=${f.end}&step=${f.step}&groups=${f.groups}`)}` }); } catch (x) { setMsg({ bad: x.message }); } setBusy(false); };
  return <><div className="head"><h1>Xuất dữ liệu ra Excel</h1></div>
    <form className="export" onSubmit={go}>
      <fieldset><legend>Khoảng thời gian</legend><div className="row"><label>Từ ngày<input type="date" required max={f.end} value={f.start} onChange={(e) => up({ start: e.target.value })} /></label><label>Đến ngày<input type="date" required min={f.start} max={isoDay()} value={f.end} onChange={(e) => up({ end: e.target.value })} /></label>
        <label>Số từ thiết bị<select value={f.step} onChange={(e) => up({ step: e.target.value })}><option value="3600">Mỗi giờ một số</option><option value="600">Mỗi 10 phút một số</option></select></label></div></fieldset>
      <fieldset><legend>Nhóm dữ liệu</legend>{G.map(([id, n, t]) => <label key={id} className="chk"><input type="checkbox" checked={f.groups.includes(id)} onChange={(e) => up({ groups: e.target.checked ? [...f.groups, id] : f.groups.filter((x) => x !== id) })} /><span><b>{n}</b><small>{t}</small></span></label>)}</fieldset>
      <p className="fine">Mỗi nhóm nằm trên một sheet riêng, có cột Nguồn để phân biệt số thiết bị và số nhập tay.</p>
      {msg && <p className={"msg " + (msg.ok ? "good" : "bad")} role="status">{msg.ok || msg.bad}</p>}
      <button className="btn" disabled={busy || !f.groups.length}>{busy ? "Đang xuất…" : "Xuất file Excel"}</button>
    </form></>;
}
