import { useEffect, useRef, useState } from "react";
import { fmt, num } from "./api.js";

const nice = (a, b, n = 4) => { const r = (b - a) / n || 1, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].find((k) => k * p >= r) * p; const o = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) o.push(+v.toFixed(6)); return o; };

export default function Chart({ data, sensor: s, live }) {
  const ref = useRef(), [w, setW] = useState(800), [hov, setHov] = useState(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(ref.current); return () => o.disconnect(); }, []);
  const pts = live?.value != null ? [...data.points, [Math.max(live.ts, data.to), live.value]] : data.points;
  const H = 340, L = 52, R = 16, T = 16, B = 30, t0 = data.from, t1 = Math.max(data.to, live?.ts || 0);
  const all = [...pts, ...data.manual].map((p) => p[1]).concat([s.low, s.high].filter((v) => v != null));
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo || 1) * 0.1; lo = lo >= 0 ? Math.max(0, lo - pad) : lo - pad; hi += pad;
  const X = (t) => L + ((t - t0) / (t1 - t0)) * (w - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let d = ""; pts.forEach((p, i) => { d += (i && p[0] - pts[i - 1][0] <= data.step * 2 ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); });
  const span = t1 - t0, step = [600, 1800, 3600, 10800, 21600, 86400, 172800, 432000].find((k) => (span / k) * 74 < w - L - R) || 864000;
  const ticks = []; for (let t = Math.ceil((t0 + 25200) / step) * step - 25200; t < t1; t += step) ticks.push(t);
  const near = (e) => { const t = t0 + ((e.clientX - ref.current.getBoundingClientRect().left - L) / (w - L - R)) * (t1 - t0); let b = null;
    for (const p of [...pts.map((p) => [...p.slice(0, 2), 0]), ...data.manual.map((p) => [p[0], p[1], 1])]) if (!b || Math.abs(p[0] - t) < Math.abs(b[0] - t)) b = p; setHov(b); };
  return (
    <div className="chart" ref={ref} onPointerMove={near} onPointerLeave={() => setHov(null)}>
      <svg width={w} height={H} role="img" aria-label={`Biểu đồ ${s.name}`}>
        {nice(lo, hi).map((v) => <g key={v}><path className="grid" d={`M${L} ${Y(v)}H${w - R}`} /><text className="ax" x={L - 8} y={Y(v) + 4} textAnchor="end">{v.toLocaleString("vi-VN")}</text></g>)}
        {ticks.map((t) => <text key={t} className="ax" x={X(t)} y={H - 8} textAnchor="middle">{step >= 86400 ? fmt.day(t) : fmt.time(t)}</text>)}
        {[["high", "Ngưỡng trên"], ["low", "Ngưỡng dưới"]].map(([k, n]) => s[k] != null && <g key={k}><path className="lim" d={`M${L} ${Y(s[k])}H${w - R}`} /><text className="limt" x={w - R} y={Y(s[k]) + (k === "high" ? -6 : 16)} textAnchor="end">{n} {s[k]}</text></g>)}
        <path className="line" d={d} />
        {data.manual.map((p) => <rect key={p[0]} className="man" x={X(p[0]) - 4} y={Y(p[1]) - 4} width="8" height="8" transform={`rotate(45 ${X(p[0])} ${Y(p[1])})`} />)}
        {hov && <g><path className="cross" d={`M${X(hov[0])} ${T}V${H - B}`} /><circle className="dot" cx={X(hov[0])} cy={Y(hov[1])} r="5" /></g>}
      </svg>
      {hov && <div className="tip-box" style={{ left: Math.min(Math.max(X(hov[0]), 80), w - 80) }}><b>{num(hov[1], s.dec)} {s.unit}</b><span>{fmt.time(hov[0])} ngày {fmt.day(hov[0])}</span>{!!hov[2] && <span>Nhập tay</span>}</div>}
    </div>
  );
}
