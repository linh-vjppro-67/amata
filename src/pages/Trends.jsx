import { useEffect, useState } from "react";
import { fmt, get, num } from "../api.js";
import Chart from "../Chart.jsx";

const R = [["1h", "1 giờ"], ["24h", "24 giờ"], ["7d", "7 ngày"], ["30d", "30 ngày"]];
export default function Trends({ meta, live, code }) {
  const s = meta.sensors.find((x) => x.code === code) || meta.sensors.find((x) => x.code === "QT_COD");
  const [range, setRange] = useState("24h"), [res, setRes] = useState(null), [err, setErr] = useState(""), [table, setTable] = useState(false);
  const k = s.code + range;
  useEffect(() => { let on = true; setErr(""); const f = () => get(`/series?code=${s.code}&range=${range}`).then((d) => on && setRes({ k, d })).catch((e) => on && setErr(e.message)); f(); const t = setInterval(f, 60000); return () => { on = false; clearInterval(t); }; }, [k]);
  const d = res?.k === k ? res.d : null, v = live.values[s.code];
  const rows = d && [...d.points.map((p) => [...p, 0]), ...d.manual.map((p) => [p[0], p[1], 1])].sort((a, b) => b[0] - a[0]);
  return (
    <div className="trend">
      <aside>{[["quan_trac", "Quan trắc chung 3 trạm"], ["van_hanh", "Vận hành trạm 3"]].map(([g, n]) => <div key={g}><h2>{n}</h2>
        {meta.sensors.filter((x) => x.group === g).map((x) => { const l = live.values[x.code]; return <a key={x.code} className={l.state} href={"#/bieu-do/" + x.code} aria-current={x.code === s.code ? "true" : undefined}><span>{x.name}</span><b className="n">{l.value == null ? "Mất tín hiệu" : num(l.value, x.dec)}</b></a>; })}</div>)}</aside>
      <section>
        <div className="head"><div><h1>{s.name}</h1><p className={"big " + v.state}>{v.value == null ? "Mất tín hiệu" : <>{num(v.value, s.dec)} <small>{s.unit !== "pH" && s.unit}</small></>}</p></div>
          <div className="seg" role="group" aria-label="Khoảng thời gian">{R.map(([id, n]) => <button key={id} aria-pressed={range === id} onClick={() => setRange(id)}>{n}</button>)}</div></div>
        {err ? <p className="msg bad">{err}</p> : !d ? <div className="chart-wait">Đang tải biểu đồ…</div> : !d.points.length && !d.manual.length ? <div className="chart-wait">Thiết bị chưa gửi số liệu trong khoảng này. Kiểm tra đầu đo hoặc đường truyền.</div> : <>
          <Chart data={d} sensor={s} live={{ ts: live.ts, value: v.value }} />
          <div className="under"><p className="legend"><i className="ln" />Số thiết bị đo {d.manual.length > 0 && <><i className="dm" />Số nhập tay khi mất kết nối</>}<span>Đoạn trống là lúc mất kết nối</span></p><button className="link" onClick={() => setTable(!table)}>{table ? "Ẩn bảng số" : "Xem bảng số"}</button></div>
          {table && <div className="scroll"><table><thead><tr><th>Thời điểm</th><th className="r">Giá trị</th><th>Nguồn</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0] + "" + r[2]}><td>{fmt.time(r[0])} ngày {fmt.full(r[0])}</td><td className="r n">{num(r[1], s.dec)}</td><td>{r[2] ? "Nhập tay" : "Thiết bị"}</td></tr>)}</tbody></table></div>}</>}
      </section>
    </div>
  );
}
