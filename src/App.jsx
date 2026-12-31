import { useCallback, useEffect, useState } from "react";
import { fmt, get, hasToken, setExpire, setToken } from "./api.js";
import Login from "./pages/Login.jsx";
import Overview from "./pages/Overview.jsx";
import Trends from "./pages/Trends.jsx";
import Usage from "./pages/Usage.jsx";
import ImportPage from "./pages/Import.jsx";
import ExportPage from "./pages/Export.jsx";

const TABS = [["tong-quan", "Tổng quan"], ["bieu-do", "Biểu đồ"], ["dien-hoa-chat", "Điện và hóa chất"], ["nhap", "Nhập dữ liệu", 1], ["xuat", "Xuất dữ liệu", 1]];
const readHash = () => { const [tab, code] = location.hash.slice(2).split("/"); return { tab, code }; };

export default function App() {
  const [user, setUser] = useState(null), [meta, setMeta] = useState(null), [boot, setBoot] = useState(hasToken());
  const [live, setLive] = useState(null), [lost, setLost] = useState(false), [route, setRoute] = useState(readHash), [note, setNote] = useState("");
  const logout = useCallback((msg = "") => { setToken(null); setUser(null); setMeta(null); setLive(null); setNote(msg); }, []);

  useEffect(() => { setExpire(() => logout("Phiên đăng nhập đã hết. Hãy đăng nhập lại.")); }, [logout]);
  useEffect(() => { const f = () => setRoute(readHash()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { if (hasToken()) get("/me").then(setUser).catch(() => setToken(null)).finally(() => setBoot(false)); }, []);
  useEffect(() => {
    if (!user) return;
    let stop = false, timer;
    const tick = async () => {
      try {
        const [m, l] = await Promise.all([meta ? meta : get("/meta"), get("/live")]);
        if (stop) return;
        if (!meta) setMeta(m); setLive(l); setLost(false);
      } catch { if (!stop) setLost(true); }
      if (!stop) timer = setTimeout(tick, 5000);
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [user, !meta]);

  if (boot) return null;
  if (!user) return <Login note={note} onDone={(u) => { setNote(""); location.hash = "/tong-quan"; setUser(u); }} />;
  const tabs = TABS.filter((t) => !t[2] || user.role === "admin");
  const tab = tabs.some((t) => t[0] === route.tab) ? route.tab : "tong-quan";
  const p = { meta, live };
  return (
    <>
      <header className="top">
        <div className="brand"><b>Trạm xử lý nước thải số 3</b><span>AMATA Biên Hòa</span></div>
        <nav aria-label="Trang">{tabs.map(([id, name]) => <a key={id} href={"#/" + id} aria-current={tab === id ? "page" : undefined}>{name}</a>)}</nav>
        <div className="who"><span>{user.name}</span><button className="link" onClick={() => logout()}>Đăng xuất</button></div>
      </header>
      <div className={"strip" + (lost ? " lost" : "")} role="status">
        <span>{lost ? "Không cập nhật được số liệu, đang thử lại. Số trên màn hình có thể đã cũ." : live ? <>Cập nhật lúc <b>{fmt.sec(live.ts)}</b> ngày {fmt.full(live.ts)}</> : "Đang tải số liệu"}</span>
        <span className="demo">Bản demo, dữ liệu minh họa</span>
      </div>
      <main>{!meta || !live ? <p className="empty">Đang tải số liệu…</p>
        : tab === "bieu-do" ? <Trends {...p} code={route.code} /> : tab === "dien-hoa-chat" ? <Usage {...p} admin={user.role === "admin"} />
        : tab === "nhap" ? <ImportPage /> : tab === "xuat" ? <ExportPage /> : <Overview {...p} />}</main>
    </>
  );
}
