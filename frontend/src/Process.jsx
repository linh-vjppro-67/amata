import { num } from "./api.js";

// Mặt cắt dòng nước qua trạm: mỗi bể thấp dần, màu nước trong dần từ đầu vào tới đầu ra.
const TANKS = [
  ["T01", "Thu gom", 128, "#7A6242"], ["T02", "Tách dầu", 100, "#816A46"], ["T03", "Điều hòa", 150, "#86714A"], ["T04", "Keo tụ, tạo bông", 196, "#8B8455"], ["T05", "Lắng sơ cấp", 104, "#7C9063"],
  ["T06", "Thiếu khí", 126, "#5F977A"], ["T07", "Hiếu khí", 210, "#469B8B"], ["T08", "Lắng sinh học", 126, "#2F9AA0"], ["T09", "Khử trùng", 106, "#1F93AE"]];
const PROBES = [["FM01", 65], ["FM03", 322], ["PH04", 430], ["ORP04", 534], ["PH07", 858], ["DO07", 964]];
let x = 0;
const BOX = TANKS.map(([id, name, w, color], i) => { const b = { id, name, w, color, x, top: 118 + i * 7 }; x += w; return b; });
const OUT = x, FLOOR = 262;
const wave = (x, w, y) => { const n = Math.max(2, Math.round(w / 45)), s = w / n; let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += ` q${s / 4} -4 ${s / 2} 0 t${s / 2} 0`; return d + ` V${FLOOR} H${x}Z`; };

export default function Process({ live, sensors }) {
  const by = Object.fromEntries(sensors.map((s) => [s.code, s]));
  const bad = sensors.filter((s) => s.group === "quan_trac" && live.values[s.code].state === "vuot").length;
  const go = (c) => () => { location.hash = "/bieu-do/" + c; };
  const key = (c) => (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(c)(); } };
  return (
    <div className="flow" tabIndex={0} role="region" aria-label="Sơ đồ dòng nước qua trạm">
      <svg viewBox="0 0 1560 344">
        {BOX.map((b) => (
          <g key={b.id}>
            <path d={wave(b.x, b.w, b.top)} fill={b.color} />
            {b.id === "T07" && Array.from({ length: 20 }, (_, i) => <circle key={i} className="bub" style={{ animationDelay: `${-(i * 0.37) % 3}s` }} cx={b.x + 12 + (i * 10)} cy={FLOOR - 8} r={2 + (i % 3)} />)}
            {["T05", "T08"].includes(b.id) && <path d={`M${b.x + 2} ${FLOOR} v-26 l${b.w / 2 - 14} 20 h24 l${b.w / 2 - 14} -20 v26Z`} fill="#4a4030" opacity=".45" />}
            <path className="wall" d={`M${b.x + 1.5} 100 V${FLOOR} H${b.x + b.w}`} />
            <text className="tn" x={b.x + 6} y={FLOOR + 24}>{b.name}</text>
            {(live.equipment[b.id] || []).map((e, r) => (
              <g key={e.name} transform={`translate(${b.x + 6} ${FLOOR + 42 + r * 24})`}>
                <text className="eq" y="8">{e.name}</text>
                {e.units.map((on, i) => <g key={i} transform={`translate(${46 + i * 18} -5)`}><title>{`${e.name}-${"ABCD"[i]}: ${on ? "đang chạy" : "đang dừng"}`}</title>
                  <rect className={on ? "on" : "off"} width="15" height="15" rx="2" /><text className={"ul" + (on ? " w" : "")} x="7.5" y="11.5">{"ABCD"[i]}</text></g>)}
              </g>))}
          </g>))}
        {/* Kênh hở chung: nước của trạm 3, 4 và 5 trộn lại, qua điểm quan trắc rồi ra suối */}
        <path d={`M${OUT} 184 H1462 C1490 184 1500 170 1530 176 S1552 170 1560 172 V238 C1540 232 1520 240 1500 226 S1480 214 1462 214 H${OUT}Z`} fill="#1B8FB5" />
        <path className="wall" d={`M${OUT + 1.5} 100 V${FLOOR} M${OUT} 215.5 H1464`} />
        {[[1284, "Trạm 4"], [1346, "Trạm 5"]].map(([px, n]) => <g key={n}><text className="tn" x={px} y="118" textAnchor="middle">{n}</text><path className="pipe" d={`M${px} 126 V176 m-6 -8 l6 9 l6 -9`} /></g>)}
        <path d="M1405 192 l10 7 l-10 7 M1500 198 l10 7 l-10 7" fill="none" stroke="#fff" strokeWidth="2" />
        <text className="tn" x={OUT + 10} y="240">Kênh hở chung 3 trạm</text><text className="eq" x={OUT + 10} y="258">Dài 80 m, có châm javel</text><text className="tn" x="1462" y="262">Suối Chùa</text>
        <g className={"probe" + (bad ? " vuot" : "")} role="link" tabIndex={0} aria-label="Xem quan trắc chung 3 trạm" onClick={go("QT_COD")} onKeyDown={key("QT_COD")}>
          <path className="stem" d="M1440 74 V198" /><circle className="tip" cx="1440" cy="198" r="4" /><rect className="tag" x="1386" y="26" width="164" height="50" rx="4" />
          <text className="pn" x="1396" y="45">Quan trắc chung 3 trạm</text><text className="pv" x="1396" y="66" style={{ fontSize: 17 }}>{bad ? `${bad} chỉ số vượt` : "Trong ngưỡng"}</text></g>
        {PROBES.map(([c, px]) => { const s = by[c], v = live.values[c]; return (
          <g key={c} className={"probe " + v.state} role="link" tabIndex={0} aria-label={`${s.name}: ${v.value == null ? "mất tín hiệu" : num(v.value, s.dec) + " " + s.unit}. Xem biểu đồ`} onClick={go(c)} onKeyDown={key(c)}>
            <title>{s.name}</title><path className="stem" d={`M${px} 74 V${c.startsWith("FM") ? 150 : 190}`} /><circle className="tip" cx={px} cy={c.startsWith("FM") ? 150 : 190} r="4" />
            <rect className="tag" x={px - 50} y="26" width="100" height="50" rx="4" /><text className="pn" x={px - 41} y="45">{{ FM01: "Vào trạm 3", FM03: "Lưu lượng", PH04: "pH", ORP04: "ORP", PH07: "pH", DO07: "Oxy hòa tan" }[c]}</text>
            {v.value == null ? <text className="pv" x={px - 41} y="66" style={{ fontSize: 14 }}>Mất tín hiệu</text> : <text className="pv" x={px - 41} y="67">{num(v.value, s.dec)}{s.unit !== "pH" && <tspan className="pu" dx="4">{s.unit}</tspan>}</text>}</g>); })}
      </svg>
    </div>
  );
}
