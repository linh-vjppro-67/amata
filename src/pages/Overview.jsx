import { useEffect, useState } from "react";
import { fmt, get, num } from "../api.js";
import Process from "../Process.jsx";

const Gauge = ({ s, v }) => {
  if (!s.scale) return <span className="nolimit">Không đặt ngưỡng</span>;
  const [a, b] = s.scale, p = (x) => Math.min(100, Math.max(0, ((x - a) / (b - a)) * 100));
  return <span className="gauge" aria-hidden="true"><i className="ok" style={{ left: p(s.low ?? a) + "%", right: 100 - p(s.high) + "%" }} />{v != null && <i className="pin" style={{ left: p(v) + "%" }} />}</span>;
};
const LV = { HH: "Rất cao", H: "Cao", binh_thuong: "Bình thường", L: "Thấp", LL: "Rất thấp" };
const Level = ({ l }) => <span className="lv" aria-hidden="true">{["LL", "L", "binh_thuong", "H", "HH"].map((m) => { const has = m === "binh_thuong" || l.marks.includes(m); return <i key={m} className={(has ? "" : "no ") + (l.state === m ? "is " + m : "")}>{m === "binh_thuong" ? "" : has ? m : ""}</i>; })}</span>;
const limit = (s) => s.high == null ? "" : s.low != null ? `${s.low} đến ${s.high}` : `tối đa ${s.high}`;

export default function Overview({ meta, live }) {
  const [alerts, setAlerts] = useState(null), [err, setErr] = useState("");
  const qt = meta.sensors.filter((s) => s.group === "quan_trac");
  const states = qt.map((s) => live.values[s.code].state).join();
  useEffect(() => { let on = true; const f = () => get("/alerts").then((a) => on && (setAlerts(a), setErr(""))).catch((e) => on && setErr(e.message)); f(); const t = setInterval(f, 30000); return () => { on = false; clearInterval(t); }; }, [states]);
  const bad = qt.filter((s) => live.values[s.code].state === "vuot");
  const val = (c) => { const s = meta.sensors.find((x) => x.code === c), v = live.values[c].value; return <a href={"#/bieu-do/" + c}><b className="n">{num(v, s.dec)}</b></a>; };
  return (
    <>
      {bad.length > 0 && <div className="alarm" role="alert"><b>{bad.map((s) => `${s.name} ${num(live.values[s.code].value, s.dec)} ${s.unit}`).join(", ")}</b><span>đang vượt ngưỡng ({bad.map(limit).join(", ")})</span><a href={"#/bieu-do/" + bad[0].code}>Xem biểu đồ</a></div>}
      <section>
        <div className="head"><h1>Dòng nước qua trạm 3</h1><p className="legend"><i className="on" />Máy đang chạy <i className="off" />Máy đang dừng </p></div>
        <Process live={live} sensors={meta.sensors} />
      </section>
      <div className="cols">
        <section>
          <div className="head"><h2>Lưu lượng trạm 3</h2></div>
          <table className="flowt"><thead><tr><th>Đồng hồ</th><th className="r">Hiện tại (m³/h)</th><th className="r">Trong ngày (m³)</th><th className="r">Tổng (m³)</th></tr></thead>
            <tbody>{[["FM01", "Vào trạm 3"], ["FM03", "Sang bể keo tụ"]].map(([c, n]) => <tr key={c}><td>{n} <small>{c}</small></td><td className="r">{val(c)}</td><td className="r">{val(c + "_D")}</td><td className="r">{val(c + "_T")}</td></tr>)}</tbody></table>
          <div className="head sub"><h2>Tần số biến tần</h2></div>
          <table className="flowt"><thead><tr><th>Máy</th><th className="r">Hiện tại (Hz)</th></tr></thead>
            <tbody>{[["AB07_HZ", "Máy thổi khí", "AB07"], ["WP03_HZ", "Bơm bể điều hòa", "WP03"]].map(([c, n, k]) => <tr key={c}><td>{n} <small>{k}</small></td><td className="r">{val(c)}</td></tr>)}</tbody></table>
        </section>
        <section>
          <div className="head"><h2>Mức nước các bể trạm 3</h2></div>
          <table className="lvt"><thead><tr><th>Bể</th><th>Phao báo mức</th><th>Trạng thái</th></tr></thead>
            <tbody>{live.levels.map((l) => <tr key={l.code}><td>{l.name}</td><td><Level l={l} /></td><td className={"st s-" + l.state}>{LV[l.state]}</td></tr>)}</tbody></table>
        </section>
      </div>
      <div className="cols">
        <section>
          <div className="head"><h2>Quan trắc chung 3 trạm</h2><p>Nguồn: phần mềm quan trắc tự động</p></div>
          <table className="qt"><thead><tr><th>Chỉ số</th><th className="r">Hiện tại</th><th>So với ngưỡng</th><th>Trạng thái</th></tr></thead>
            <tbody>{qt.map((s) => { const v = live.values[s.code], b = v.state === "vuot"; return (
              <tr key={s.code} className={b ? "bad" : ""}><td><a href={"#/bieu-do/" + s.code}>{s.name}</a></td><td className="r"><b className="n">{num(v.value, s.dec)}</b> <small>{s.unit !== "pH" && s.unit}</small></td>
                <td><Gauge s={s} v={v.value} /><small className="lim-t">{limit(s)}</small></td><td className="st">{s.high == null ? "Đang đo" : b ? <span className="tagbad">▲ Vượt ngưỡng</span> : <span className="tagok">✓ Trong ngưỡng</span>}</td></tr>); })}</tbody></table>
          <p className="fine">Đo ở cuối kênh hở, nơi nước của trạm 3, 4 và 5 đã trộn chung. Khi vượt ngưỡng cần kiểm tra cả ba trạm.</p>
          <p className="fine">Ngưỡng là số minh họa, sẽ thay bằng giới hạn trong giấy phép môi trường.</p>
        </section>
        <section>
          <div className="head"><h2>Cảnh báo 7 ngày qua</h2></div>
          {err ? <p className="msg bad">{err}</p> : !alerts ? <p className="empty">Đang tải…</p> : !alerts.length ? <p className="empty">Không có lần nào vượt ngưỡng.</p> :
            <ul className="alerts">{alerts.slice(0, 8).map((a) => <li key={a.code + a.start} className={a.active ? "now" : ""}><a href={"#/bieu-do/" + a.code}><b>{a.name} lên {num(a.peak, 1)} {a.unit}</b><span>Ngưỡng {a.limit}. {fmt.day(a.start)}, {fmt.time(a.start)}{a.active ? " tới nay" : ` đến ${fmt.time(a.end)}`}</span></a><em>{a.active ? "Đang vượt" : "Đã hết"}</em></li>)}</ul>}
        </section>
      </div>
    </>
  );
}
