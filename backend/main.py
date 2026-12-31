import hmac, json, time
from contextlib import asynccontextmanager
from datetime import date, datetime
from pathlib import Path
import jwt
from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Response, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
import excel, simulator
from catalog import BY_CODE, KINDS, SENSORS, STATION
from db import connect, hash_pw, init, setting
from simulator import DAY, TZ, value

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MAX_FILE = 5 * 1024 * 1024
SECRET = ""

@asynccontextmanager
async def life(app):
    global SECRET
    init(); simulator.seed(); simulator.run()
    with connect() as c: SECRET = setting(c, "secret")
    yield

app = FastAPI(title="Demo giám sát trạm XLNT", lifespan=life)

# ---------- Đăng nhập và phân quyền ----------
class Login(BaseModel):
    username: str
    password: str

@app.post("/api/login")
def login(b: Login):
    with connect() as c: u = c.execute("SELECT * FROM users WHERE username=?", (b.username.strip().lower(),)).fetchone()
    if not u or not hmac.compare_digest(hash_pw(b.password, u["salt"]), u["pw"]):
        raise HTTPException(401, "Sai tên đăng nhập hoặc mật khẩu.")
    token = jwt.encode({"sub": u["username"], "exp": int(time.time()) + 8 * 3600}, SECRET, "HS256")
    return {"token": token, "user": {"username": u["username"], "name": u["name"], "role": u["role"]}}

def current(authorization: str = Header("")):
    try: name = jwt.decode(authorization.removeprefix("Bearer "), SECRET, ["HS256"])["sub"]
    except jwt.PyJWTError: raise HTTPException(401, "Phiên đăng nhập đã hết. Hãy đăng nhập lại.")
    with connect() as c: u = c.execute("SELECT username,name,role FROM users WHERE username=?", (name,)).fetchone()
    if not u: raise HTTPException(401, "Tài khoản không còn tồn tại.")
    return dict(u)

def admin(u=Depends(current)):
    if u["role"] != "admin": raise HTTPException(403, "Chỉ tài khoản quản trị được làm việc này.")
    return u

# ---------- Xem số liệu (cả hai tài khoản) ----------
@app.get("/api/me")
def me(u=Depends(current)): return u

@app.get("/api/meta")
def meta(u=Depends(current)):
    keep = ("code", "name", "unit", "group", "dec", "low", "high", "scale")
    return {"station": STATION, "sensors": [{k: s.get(k) for k in keep} for s in SENSORS],
            "kinds": {k: {"unit": v["unit"], "items": list(v["items"])} for k, v in KINDS.items()}}

def over(s, v):
    return v is not None and ((s.get("high") is not None and v > s["high"]) or (s.get("low") is not None and v < s["low"]))

@app.get("/api/live")
def live(u=Depends(current)):
    t = int(time.time())
    out = {s["code"]: {"value": (v := value(s["code"], t)), "state": "mat_tin_hieu" if v is None else "vuot" if over(s, v) else "binh_thuong"} for s in SENSORS}
    return {"ts": t, "values": out, "equipment": simulator.equipment(t), "levels": simulator.levels(t)}

RANGES = {"1h": (3600, 60), "24h": (DAY, 600), "7d": (7 * DAY, 3600), "30d": (30 * DAY, 3 * 3600)}

@app.get("/api/series")
def series(code: str, range: str = "24h", u=Depends(current)):
    if code not in BY_CODE or range not in RANGES: raise HTTPException(404, "Không có chỉ số hoặc khoảng thời gian này.")
    span, step = RANGES[range]; now = int(time.time())
    with connect() as c:
        r = c.execute("SELECT ts,value FROM readings WHERE code=? AND ts>=? AND ts%?=0 ORDER BY ts", (code, now - span, step)).fetchall()
        m = c.execute("SELECT ts,value,note FROM manual_points WHERE code=? AND ts>=? ORDER BY ts", (code, now - span)).fetchall()
    return {"from": now - span, "to": now, "step": step, "points": [[x["ts"], x["value"]] for x in r], "manual": [[x["ts"], x["value"], x["note"]] for x in m]}

@app.get("/api/alerts")
def alerts(u=Depends(current)):
    now = int(time.time()); out = []
    with connect() as c:
        for s in SENSORS:
            if s["group"] != "quan_trac" or s.get("high") is None: continue
            rows = [(r["ts"], r["value"]) for r in c.execute("SELECT ts,value FROM readings WHERE code=? AND ts>=? AND (value>? OR value<?) ORDER BY ts",
                    (s["code"], now - 7 * DAY, s["high"], s.get("low") if s.get("low") is not None else -1e9))]
            v = value(s["code"], now); active = over(s, v)
            if active: rows.append((now, v))
            for ts, x in rows:
                last = out[-1] if out and out[-1]["code"] == s["code"] else None
                if last and ts - last["end"] <= 660:
                    last["end"] = ts; last["peak"] = max(last["peak"], x) if x > s["high"] else min(last["peak"], x)
                else: out.append(dict(code=s["code"], name=s["name"], unit=s["unit"], limit=s["high"] if x > s["high"] else s["low"], start=ts, end=ts, peak=x, active=False))
            if active: out[-1]["active"] = True
    return sorted(out, key=lambda a: -a["start"])

@app.get("/api/daily")
def daily(kind: str, days: int = Query(14, ge=1, le=90), u=Depends(current)):
    if kind not in KINDS: raise HTTPException(404, "Không có nhóm dữ liệu này.")
    d0 = datetime.fromtimestamp(time.time() - days * DAY, TZ).strftime("%Y-%m-%d")
    with connect() as c: return [dict(r) for r in c.execute("SELECT day,item,value,note FROM manual_daily WHERE kind=? AND day>=? ORDER BY day", (kind, d0))]

# ---------- Việc của quản trị ----------
def xlsx(data, name):
    return Response(data, media_type=XLSX, headers={"Content-Disposition": f'attachment; filename="{name}"'})

@app.get("/api/template")
def get_template(u=Depends(admin)): return xlsx(excel.template(), "Template_nhap_du_lieu.xlsx")

@app.get("/api/sample/{kind}")
def get_sample(kind: str, u=Depends(admin)):
    if kind not in ("dung", "loi"): raise HTTPException(404, "Không có file mẫu này.")
    return xlsx(excel.sample(kind == "loi"), f"File_mau_{kind}.xlsx")

@app.post("/api/imports/check")
def check_file(file: UploadFile = File(...), u=Depends(admin)):
    name = (file.filename or "file.xlsx")[-120:]
    if not name.lower().endswith(".xlsx"): raise HTTPException(400, "Chỉ nhận file .xlsx. Hãy dùng template của hệ thống.")
    raw = file.file.read(MAX_FILE + 1)
    if len(raw) > MAX_FILE: raise HTTPException(400, "File lớn hơn 5 MB. Hãy tách thành nhiều file.")
    with connect() as c:
        rows, errs = excel.check(raw, c); bid = None
        if not errs:
            bid = c.execute("INSERT INTO batches(filename,username,created,status,n_rows,payload) VALUES(?,?,?,?,?,?)",
                            (name, u["username"], int(time.time()), "cho_xac_nhan", len(rows), json.dumps(rows))).lastrowid
    return {"id": bid, "filename": name, "rows": rows[:200], "total": len(rows), "errors": errs[:200], "error_total": len(errs)}

@app.post("/api/imports/{bid}/confirm")
def confirm(bid: int, u=Depends(admin)):
    with connect() as c:
        c.execute("BEGIN IMMEDIATE")
        b = c.execute("SELECT * FROM batches WHERE id=?", (bid,)).fetchone()
        if not b or b["status"] != "cho_xac_nhan": raise HTTPException(409, "Lần tải này đã được xử lý. Hãy tải lại file.")
        for r in json.loads(b["payload"]):
            if r["kind"] == "nhap_bu":
                if c.execute("SELECT 1 FROM readings WHERE code=? AND ts BETWEEN ? AND ?", (r["item"], r["ts"] - 599, r["ts"] + 599)).fetchone():
                    raise HTTPException(409, f"Thiết bị {r['item']} đã có số đo lúc {r['when']}. Hãy kiểm tra lại file.")
                n = c.execute("INSERT OR IGNORE INTO manual_points VALUES(?,?,?,?,?)", (bid, r["item"], r["ts"], r["value"], r["note"])).rowcount
            else: n = c.execute("INSERT OR IGNORE INTO manual_daily VALUES(?,?,?,?,?,?)", (bid, r["kind"], r["day"], r["item"], r["value"], r["note"])).rowcount
            if not n: raise HTTPException(409, "Số liệu vừa được nhập ở lần tải khác. Hãy kiểm tra lại file.")
        c.execute("UPDATE batches SET status='da_ghi', confirmed=?, payload=NULL WHERE id=?", (int(time.time()), bid))
    return {"ok": True, "rows": b["n_rows"]}

@app.post("/api/imports/{bid}/cancel")
def cancel(bid: int, u=Depends(admin)):
    """Gỡ số nhập tay của một lần tải. Không đụng tới số liệu thiết bị."""
    with connect() as c:
        if not c.execute("UPDATE batches SET status='da_huy', payload=NULL WHERE id=? AND status IN('cho_xac_nhan','da_ghi')", (bid,)).rowcount:
            raise HTTPException(409, "Lần tải này đã được hủy.")
        c.execute("DELETE FROM manual_daily WHERE batch_id=?", (bid,)); c.execute("DELETE FROM manual_points WHERE batch_id=?", (bid,))
    return {"ok": True}

@app.get("/api/imports")
def imports(u=Depends(admin)):
    with connect() as c: return [dict(r) for r in c.execute("SELECT id,filename,username,created,status,n_rows FROM batches WHERE status!='cho_xac_nhan' ORDER BY id DESC LIMIT 50")]

@app.get("/api/export")
def export(start: date, end: date, groups: str, step: int = 3600, u=Depends(admin)):
    g = set(groups.split(",")) & {"quan_trac", "van_hanh", *KINDS}
    if not g: raise HTTPException(400, "Hãy chọn ít nhất một nhóm dữ liệu.")
    if end < start: raise HTTPException(400, "Ngày kết thúc phải sau ngày bắt đầu.")
    if (end - start).days > 92: raise HTTPException(400, "Mỗi lần xuất tối đa 3 tháng.")
    if step not in (600, 3600): raise HTTPException(400, "Chu kỳ không hợp lệ.")
    with connect() as c: return xlsx(excel.export(c, start, end, g, step), f"So_lieu_tram_3_{start:%Y%m%d}_{end:%Y%m%d}.xlsx")

# ---------- Giao diện đã build ----------
DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

@app.get("/{path:path}", include_in_schema=False)
def web(path: str):
    if path.startswith("api/"): raise HTTPException(404, "Không có đường dẫn này.")
    f = (DIST / path).resolve()
    if path and f.is_file() and f.is_relative_to(DIST): return FileResponse(f)
    if (DIST / "index.html").exists(): return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
    raise HTTPException(404, "Chưa build giao diện. Chạy npm run build trong thư mục frontend.")
