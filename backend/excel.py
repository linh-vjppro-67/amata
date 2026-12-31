"""Template, file mẫu, kiểm tra file tải lên và xuất Excel."""
import io, math, random, re, time
from datetime import date, datetime, timedelta
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
from catalog import BY_CODE, CHEMICAL, ELECTRIC, KINDS, SENSORS, STATION
from simulator import DAY, TZ, gap, midnight, value

BF_SHEET = "Nhập bù"
BF_HEAD = ["Thời điểm", "Mã chỉ số", "Giá trị", "Ghi chú"]
MAX_ROWS = 5000

def head(kind):
    k = KINDS[kind]
    return ["Ngày", k["col"], k["val"], "Ghi chú"]

def _style(ws, widths):
    for c, w in zip("ABCDEFGH", widths): ws.column_dimensions[c].width = w
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="0F5C6E")
        c.alignment = Alignment(vertical="center")
    ws.freeze_panes = "A2"

def _book(daily=(), points=()):
    wb = Workbook(); g = wb.active; g.title = "Hướng dẫn"
    for line in ["TEMPLATE NHẬP DỮ LIỆU – " + STATION["name"].upper(),
                 "1. Điền vào các sheet Điện, Hóa chất, Nhập bù. Giữ nguyên tên sheet và dòng tiêu đề.",
                 "2. Ngày ghi dạng dd/mm/yyyy. Thời điểm ghi dạng dd/mm/yyyy hh:mm.",
                 "3. Sheet Nhập bù chỉ dùng cho lúc thiết bị mất kết nối. Hệ thống không ghi đè số thiết bị đã đo.",
                 "4. Không nhập bù cho số quan trắc tự động. Số này chỉ lấy từ phần mềm quan trắc.",
                 "", "Mã chỉ số dùng cho sheet Nhập bù:"]: g.append([line])
    codes = [s for s in SENSORS if s["group"] == "van_hanh"]
    for s in codes: g.append([f'{s["code"]}: {s["name"]} ({s["unit"]})'])
    g.column_dimensions["A"].width = 100; g["A1"].font = Font(bold=True, size=14)
    for kind, k in KINDS.items():
        ws = wb.create_sheet(k["sheet"]); ws.append(head(kind))
        for r in daily:
            if r[0] == kind: ws.append(list(r[1:]))
        _style(ws, [14, 24, 22, 36])
        dv = DataValidation(type="list", formula1='"' + ",".join(k["items"]) + '"', allow_blank=True)
        ws.add_data_validation(dv); dv.add("B2:B1000")
        for i in range(2, 201): ws.cell(i, 1).number_format = "dd/mm/yyyy"
    ws = wb.create_sheet(BF_SHEET); ws.append(BF_HEAD)
    for r in points: ws.append(list(r))
    _style(ws, [20, 16, 14, 36])
    dv = DataValidation(type="list", formula1='"' + ",".join(s["code"] for s in codes) + '"', allow_blank=True)
    ws.add_data_validation(dv); dv.add("B2:B1000")
    for i in range(2, 201): ws.cell(i, 1).number_format = "dd/mm/yyyy hh:mm"
    return wb

def to_bytes(wb):
    b = io.BytesIO(); wb.save(b); return b.getvalue()

def template():
    return to_bytes(_book())

def sample(bad=False):
    """File điền sẵn: điện, hóa chất ngày hôm qua (theo ngày tạo dữ liệu) và số nhập bù FM03."""
    a, b = gap(); rnd = random.Random(7)
    d = datetime.fromtimestamp(midnight(a), TZ).replace(tzinfo=None)
    daily = [(kind, d, k, round(v * rnd.uniform(.95, 1.05), 1), "") for kind, it in (("dien", ELECTRIC), ("hoa_chat", CHEMICAL)) for k, v in it.items()]
    pts = [(datetime.fromtimestamp(t, TZ).replace(tzinfo=None), "FM03", round(198 + rnd.uniform(-9, 9), 1), "Ghi tay trong sổ ca") for t in range(a + 1800, b, 1800)]
    if bad:
        daily[1] = ("dien", d, "Máy thổi khí", "một nghìn", "")
        daily[4] = ("hoa_chat", d, "Xút vảy", 60, "")
        daily[6] = ("hoa_chat", d + timedelta(days=400), "Polymer anion", 6, "")
        pts[0] = (datetime.fromtimestamp(b + 7200, TZ).replace(tzinfo=None), "FM03", 200, "")
        pts[1] = (pts[1][0], "QT_COD", 45, "")
    return to_bytes(_book(daily, pts))

def _dt(v, with_time):
    if isinstance(v, datetime): return v
    if isinstance(v, date): return datetime(v.year, v.month, v.day)
    for f in (["%d/%m/%Y %H:%M", "%d/%m/%Y %H:%M:%S"] if with_time else []) + ["%d/%m/%Y", "%Y-%m-%d"]:
        try: return datetime.strptime(str(v).strip(), f)
        except ValueError: pass
    return None

def _num(v):
    if isinstance(v, bool): return None
    if isinstance(v, str):
        v = v.strip()
        if re.fullmatch(r"\d{1,3}([.,]\d{3})+", v): return None   # "3.180" dạng chữ: không rõ là 3180 hay 3,18
        v = v.replace(",", ".")
    try: x = float(v)
    except (TypeError, ValueError): return None
    return x if math.isfinite(x) else None

def check(raw, c):
    """Trả về (các dòng hợp lệ, danh sách lỗi)."""
    try: wb = load_workbook(io.BytesIO(raw), data_only=True, read_only=True)
    except Exception: return [], [dict(sheet="", row=None, msg="Không đọc được file. Hãy lưu lại dưới dạng .xlsx rồi tải lên.")]
    rows, errs, seen, total = [], [], set(), 0
    now = time.time()
    def err(sheet, i, m): errs.append(dict(sheet=sheet, row=i, msg=m))
    jobs = [(KINDS[k]["sheet"], k, head(k)) for k in KINDS] + [(BF_SHEET, "nhap_bu", BF_HEAD)]
    if not any(s in wb.sheetnames for s, _, _ in jobs):
        return [], [dict(sheet="", row=None, msg="File không đúng template: thiếu các sheet Điện, Hóa chất, Nhập bù.")]
    for sheet, kind, header in jobs:
        if sheet not in wb.sheetnames: continue
        for i, r in enumerate(wb[sheet].iter_rows(values_only=True, max_col=4), 1):
            r = (list(r) + [None] * 4)[:4]
            if i == 1:
                if [str(x or "").strip() for x in r] != header:
                    err(sheet, 1, "Dòng tiêu đề đã bị đổi. Hãy dùng lại template."); break
                continue
            if all(x is None or str(x).strip() == "" for x in r): continue
            total += 1
            if total > MAX_ROWS: err(sheet, i, f"File vượt quá {MAX_ROWS} dòng. Hãy tách thành nhiều file."); return rows, errs
            when, item, val, note = _dt(r[0], kind == "nhap_bu"), str(r[1] or "").strip(), _num(r[2]), str(r[3] or "").strip()[:200]
            if not when: err(sheet, i, "Ngày để trống hoặc sai định dạng."); continue
            ts = int(when.replace(tzinfo=TZ).timestamp())
            if ts > now: err(sheet, i, "Ngày ở tương lai."); continue
            if val is None: err(sheet, i, f"Giá trị “{r[2] if r[2] is not None else ''}” không phải là số. Ghi dạng số, không gõ dấu phân cách nghìn."); continue
            if val < 0: err(sheet, i, "Giá trị không được âm."); continue
            if kind == "nhap_bu":
                s = BY_CODE.get(item)
                if not s: err(sheet, i, f"Không có mã chỉ số “{item}”."); continue
                if s["group"] == "quan_trac": err(sheet, i, "Số quan trắc chỉ lấy từ phần mềm quan trắc, không nhập tay."); continue
                ts = ts // 60 * 60; key = (item, ts)
                if c.execute("SELECT 1 FROM readings WHERE code=? AND ts BETWEEN ? AND ?", (item, ts - 599, ts + 599)).fetchone():
                    err(sheet, i, f"Thiết bị {item} đã có số đo lúc này, không được ghi đè."); continue
                if c.execute("SELECT 1 FROM manual_points WHERE code=? AND ts=?", key).fetchone():
                    err(sheet, i, "Thời điểm này đã nhập bù trước đó."); continue
                row = dict(kind=kind, item=item, ts=ts, when=when.strftime("%d/%m/%Y %H:%M"), value=val, unit=s["unit"], note=note, sheet=sheet)
            else:
                k = KINDS[kind]
                if item not in k["items"]: err(sheet, i, f"Không có “{item}” trong danh mục {sheet.lower()}."); continue
                if val > k["max"]: err(sheet, i, "Giá trị quá lớn, hãy kiểm tra lại đơn vị."); continue
                day = when.strftime("%Y-%m-%d"); key = (kind, day, item)
                if c.execute("SELECT 1 FROM manual_daily WHERE kind=? AND day=? AND item=?", key).fetchone():
                    err(sheet, i, f"{item} ngày {when:%d/%m/%Y} đã có số liệu. Muốn thay, hãy hủy lần tải cũ trước."); continue
                row = dict(kind=kind, item=item, day=day, when=when.strftime("%d/%m/%Y"), value=val, unit=k["unit"], note=note, sheet=sheet)
            if key in seen: err(sheet, i, "Trùng với một dòng khác trong file."); continue
            seen.add(key); rows.append(row)
    if not rows and not errs: errs.append(dict(sheet="", row=None, msg="File chưa có dòng dữ liệu nào."))
    return rows, errs

def _safe(v):
    return "'" + v if isinstance(v, str) and v[:1] in "=+-@" and v else v

def export(c, d1, d2, groups, step):
    a = int(datetime(d1.year, d1.month, d1.day, tzinfo=TZ).timestamp()); b = int(datetime(d2.year, d2.month, d2.day, tzinfo=TZ).timestamp()) + DAY
    wb = Workbook(write_only=True); bold = Font(bold=True)
    from openpyxl.cell import WriteOnlyCell
    def sheet(name, header, widths):
        ws = wb.create_sheet(name)
        for col, w in zip("ABCDEFG", widths): ws.column_dimensions[col].width = w
        cells = []
        for h in header:
            x = WriteOnlyCell(ws, h); x.font = bold; cells.append(x)
        ws.append(cells); return ws
    for g, name in (("quan_trac", "Quan trắc"), ("van_hanh", "Vận hành")):
        if g not in groups: continue
        ws = sheet(name, ["Thời điểm", "Mã", "Chỉ số", "Giá trị", "Đơn vị", "Nguồn", "Ghi chú"], [18, 11, 28, 11, 10, 26, 30])
        src = "Phần mềm quan trắc (minh họa)" if g == "quan_trac" else "Thiết bị (minh họa)"
        for s in (x for x in SENSORS if x["group"] == g):
            q = c.execute("""SELECT ts,value,0 m,'' note FROM readings WHERE code=:c AND ts>=:a AND ts<:b AND ts%:s=0
                             UNION ALL SELECT ts,value,1,note FROM manual_points WHERE code=:c AND ts>=:a AND ts<:b ORDER BY ts""",
                          dict(c=s["code"], a=a, b=b, s=step))
            for r in q: ws.append([datetime.fromtimestamp(r["ts"], TZ).strftime("%d/%m/%Y %H:%M"), s["code"], s["name"], r["value"], s["unit"], "Nhập tay" if r["m"] else src, _safe(r["note"])])
    for kind, k in KINDS.items():
        if kind not in groups: continue
        ws = sheet(k["sheet"], ["Ngày", k["col"], k["val"], "Nguồn", "Ghi chú"], [14, 24, 22, 14, 36])
        for r in c.execute("SELECT * FROM manual_daily WHERE kind=? AND day BETWEEN ? AND ? ORDER BY day,rowid", (kind, d1.isoformat(), d2.isoformat())):
            ws.append([datetime.strptime(r["day"], "%Y-%m-%d").strftime("%d/%m/%Y"), r["item"], r["value"], "Nhập tay", _safe(r["note"])])
    return to_bytes(wb)
