"""Nguồn dữ liệu GIẢ LẬP. Khi triển khai thật, thay file này bằng bộ kết nối
đọc-một-chiều tới WinCC và phần mềm quan trắc; phần còn lại giữ nguyên."""
import hashlib, math, os, random, threading, time
from datetime import datetime, timedelta, timezone
from catalog import BY_CODE, CHEMICAL, ELECTRIC, EQUIPMENT, LEVELS, SENSORS
from db import connect, setting

TZ = timezone(timedelta(hours=7))
START = time.time()
ALERT_AFTER = int(os.getenv("DEMO_ALERT_AFTER", "180"))   # giây sau khi bật máy chủ; -1 để tắt
ALERT_LAST = 300
DAY = 86400
_gap = (0, 0)
_past_event = (0, 0)

def midnight(ts):
    return int(datetime.fromtimestamp(ts, TZ).replace(hour=0, minute=0, second=0, microsecond=0).timestamp())

def _h(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF

def _bump(ts, a, b):
    return math.sin(math.pi * (ts - a) / (b - a)) ** 0.5 if a < ts < b else 0

REF = 1798099200   # 24/12/2026 15:00, mốc bắt đầu của số tổng giả lập

def _volume(code, ts):
    """Thể tích cộng dồn (m³) của lưu lượng giả lập: tích phân của công thức trong value()."""
    s = BY_CODE[code]; p = _h(code) * 6.28; h = (ts + 7 * 3600) / 3600; w = 2 * math.pi / 24
    return s["base"] * h - s["amp"] * (0.55 * math.cos(w * (h - 9)) / w + 0.22 * math.cos(h * 1.7 + p) / 1.7 + 0.13 * math.cos(h * 6.1 + 2 * p) / 6.1)

def levels(ts):
    out = []
    for l in LEVELS:
        x = 0.5 + 0.44 * math.sin(ts / 3600 * (0.35 + 0.3 * _h(l["code"])) + 6.28 * _h(l["code"] + "p"))
        st = "binh_thuong"
        for m, hit in (("H", x > 0.78), ("HH", x > 0.92), ("L", x < 0.2), ("LL", x < 0.08)):
            if hit and m in l["marks"]: st = m
        out.append(dict(l, state=st))
    return out

def value(code, ts):
    s = BY_CODE[code]
    if "total_of" in s:
        f = s["total_of"]
        if f == "FM03" and _gap[0] <= ts < _gap[1]: return None
        return round(_volume(f, ts) - _volume(f, midnight(ts)) if s.get("daily") else s["start"] + _volume(f, ts) - _volume(f, REF))
    if s["base"] is None or (code == "FM03" and _gap[0] <= ts < _gap[1]):
        return None
    p = _h(code) * 6.28
    hour = (ts + 7 * 3600) / 3600
    v = (0.55 * math.sin(2 * math.pi * (hour - 9) / 24) + 0.22 * math.sin(hour * 1.7 + p)
         + 0.13 * math.sin(hour * 6.1 + 2 * p) + 0.10 * (2 * _h(f"{code}{int(ts // 5)}") - 1))
    x = s["base"] + s["amp"] * v
    if code == "QT_COD":
        x += 37 * _bump(ts, *_past_event)
        if ALERT_AFTER >= 0: x += 40 * _bump(ts, START + ALERT_AFTER, START + ALERT_AFTER + ALERT_LAST)
    return round(x, s["dec"])

def equipment(ts):
    turn = int(ts // 7200)
    return {t: [dict(name=n, units=[(i - turn) % k < r for i in range(k)]) for n, k, r in g] for t, g in EQUIPMENT.items()}

def gap():
    return _gap

def _write(c, times, sensors=SENSORS):
    c.executemany("INSERT OR IGNORE INTO readings VALUES(?,?,?)",
                  ((s["code"], t, v) for t in times for s in sensors if (v := value(s["code"], t)) is not None))

def _fill(c, a, now, sensors):
    """10 phút/điểm cho số cũ, 1 phút/điểm cho 24 giờ gần nhất."""
    cut = now - DAY
    _write(c, range(int(a // 600 + 1) * 600, int(cut), 600), sensors)
    _write(c, range(int(max(a, cut) // 60 + 1) * 60, int(now) + 1, 60), sensors)

def seed():
    global _gap, _past_event
    now = time.time()
    with connect() as c:
        d0 = int(setting(c, "seed_day", midnight(now)))
        _gap = (d0 - DAY + 8 * 3600, d0 - DAY + 11 * 3600)           # hôm qua 08:00-11:00: FM03 mất kết nối
        _past_event = (d0 - 2 * DAY + 14 * 3600, d0 - 2 * DAY + 15 * 3600)
        last = c.execute("SELECT MAX(ts) m FROM readings").fetchone()["m"]
        for s in SENSORS:   # theo từng chỉ số, để chỉ số mới thêm cũng có đủ 30 ngày
            m = c.execute("SELECT MAX(ts) m FROM readings WHERE code=?", (s["code"],)).fetchone()["m"]
            _fill(c, m or now - 30 * DAY, now, [s])
        if not last:
            rnd = random.Random(3)
            cur = c.execute("INSERT INTO batches(filename,username,created,confirmed,status,n_rows) VALUES(?,?,?,?,?,?)",
                            ("Du lieu mau 14 ngay.xlsx", "admin", d0 - DAY, d0 - DAY, "da_ghi", 14 * (len(ELECTRIC) + len(CHEMICAL))))
            for i in range(2, 16):
                day = datetime.fromtimestamp(d0 - i * DAY, TZ).strftime("%Y-%m-%d")
                f = 0.82 if datetime.fromtimestamp(d0 - i * DAY, TZ).weekday() == 6 else 1
                for kind, items in (("dien", ELECTRIC), ("hoa_chat", CHEMICAL)):
                    for k, b in items.items():
                        c.execute("INSERT INTO manual_daily VALUES(?,?,?,?,?,?)",
                                  (cur.lastrowid, kind, day, k, round(b * f * rnd.uniform(.92, 1.08), 1), ""))

def run():
    def loop():
        while True:
            time.sleep(60 - time.time() % 60)
            try:
                with connect() as c: _write(c, [int(time.time() // 60) * 60])
            except Exception as e: print("simulator:", e)
    threading.Thread(target=loop, daemon=True).start()
