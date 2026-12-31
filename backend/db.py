import hashlib, os, secrets, sqlite3
from contextlib import contextmanager
from pathlib import Path

DATA = Path(os.getenv("DATA_DIR", Path(__file__).parent / "data"))
DATA.mkdir(parents=True, exist_ok=True)
DB = DATA / "demo.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, name TEXT, role TEXT CHECK(role IN('admin','user')), salt TEXT, pw TEXT);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
-- Số đo từ thiết bị: chỉ thêm mới, trigger bên dưới chặn sửa và xóa.
CREATE TABLE IF NOT EXISTS readings(code TEXT, ts INTEGER, value REAL NOT NULL, PRIMARY KEY(code, ts)) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS readings_no_update BEFORE UPDATE ON readings BEGIN SELECT RAISE(ABORT,'Không được sửa số liệu thiết bị'); END;
CREATE TRIGGER IF NOT EXISTS readings_no_delete BEFORE DELETE ON readings BEGIN SELECT RAISE(ABORT,'Không được xóa số liệu thiết bị'); END;
CREATE TABLE IF NOT EXISTS batches(id INTEGER PRIMARY KEY, filename TEXT, username TEXT, created INTEGER, confirmed INTEGER,
  status TEXT, n_rows INTEGER, payload TEXT);
CREATE TABLE IF NOT EXISTS manual_daily(batch_id INTEGER, kind TEXT, day TEXT, item TEXT, value REAL, note TEXT, PRIMARY KEY(kind, day, item));
CREATE TABLE IF NOT EXISTS manual_points(batch_id INTEGER, code TEXT, ts INTEGER, value REAL, note TEXT, PRIMARY KEY(code, ts));
"""

def hash_pw(pw, salt):
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex()

@contextmanager
def connect():
    c = sqlite3.connect(DB, timeout=15)
    c.row_factory = sqlite3.Row
    try:
        with c:
            yield c
    finally:
        c.close()

def setting(c, k, default=None):
    r = c.execute("SELECT v FROM settings WHERE k=?", (k,)).fetchone()
    if r: return r["v"]
    if default is not None: c.execute("INSERT INTO settings VALUES(?,?)", (k, str(default)))
    return default

def init():
    with connect() as c:
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript(SCHEMA)
        setting(c, "secret", os.getenv("JWT_SECRET") or secrets.token_hex(32))
        for u, name, role, env, pw in [("admin", "Quản trị trạm", "admin", "ADMIN_PASSWORD", "Admin@2026"),
                                       ("user", "Người xem", "user", "USER_PASSWORD", "User@2026")]:
            if not c.execute("SELECT 1 FROM users WHERE username=?", (u,)).fetchone():
                salt = secrets.token_hex(16)
                c.execute("INSERT INTO users VALUES(?,?,?,?,?)", (u, name, role, salt, hash_pw(os.getenv(env, pw), salt)))
