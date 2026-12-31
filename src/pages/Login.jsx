import { useState } from "react";
import { post, setToken } from "../api.js";

export default function Login({ onDone, note }) {
  const [f, setF] = useState({ username: "", password: "" }), [err, setErr] = useState(note), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { const r = await post("/login", f); setToken(r.token); onDone(r.user); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="login">
      <div className="login-art" aria-hidden="true">
        <svg viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice">
          {["#7A6242", "#8C7B4F", "#7F8E5C", "#5E9A78", "#3B9F95", "#1F93AE"].map((c, i) =>
            <path key={c} fill={c} d={`M0 ${120 + i * 135} q75 -26 150 0 t150 0 t150 0 t150 0 V900 H0Z`} />)}
        </svg>
        <p>Nước thải vào.<br />Nước sạch ra.</p>
      </div>
      <form onSubmit={submit}>
        <h1>Giám sát trạm xử lý nước thải số 3</h1>
        <p className="sub">AMATA Biên Hòa. Bản demo, dữ liệu minh họa.</p>
        <label>Tên đăng nhập<input autoFocus required autoComplete="username" value={f.username} onChange={set("username")} /></label>
        <label>Mật khẩu<input type="password" required autoComplete="current-password" value={f.password} onChange={set("password")} /></label>
        {err && <p className="msg bad" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>
    </div>
  );
}
