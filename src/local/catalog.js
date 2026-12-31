// Danh mục chỉ số, thiết bị và quy định của bản demo.
// Mã thiết bị theo màn hình WinCC trạm 3. Ngưỡng (low, high) là số MINH HỌA.
export const STATION = {"name": "Trạm xử lý nước thải số 3", "site": "AMATA Biên Hòa", "capacity": 5000};
// van_hanh = đo trong trạm 3; quan_trac = đo ở cuối kênh hở chung, là nước của cả trạm 3, 4 và 5
export const SENSORS = [
  {"code": "FM01", "name": "Lưu lượng vào trạm", "unit": "m³/h", "group": "van_hanh", "base": 206, "amp": 34, "dec": 1},
  {"code": "FM03", "name": "Lưu lượng sang bể keo tụ", "unit": "m³/h", "group": "van_hanh", "base": 201, "amp": 20, "dec": 1},
  {"code": "FM01_D", "name": "Lưu lượng vào trạm trong ngày", "unit": "m³/ngày", "group": "van_hanh", "total_of": "FM01", "daily": true, "dec": 0},
  {"code": "FM01_T", "name": "Tổng lưu lượng vào trạm", "unit": "m³", "group": "van_hanh", "total_of": "FM01", "start": 1239500, "dec": 0},
  {"code": "FM03_D", "name": "Lưu lượng sang bể keo tụ trong ngày", "unit": "m³/ngày", "group": "van_hanh", "total_of": "FM03", "daily": true, "dec": 0},
  {"code": "FM03_T", "name": "Tổng lưu lượng sang bể keo tụ", "unit": "m³", "group": "van_hanh", "total_of": "FM03", "start": 1186200, "dec": 0},
  {"code": "WP03_HZ", "name": "Tần số bơm WP03", "unit": "Hz", "group": "van_hanh", "base": 41, "amp": 4, "dec": 1},
  {"code": "PH04", "name": "pH bể keo tụ", "unit": "pH", "group": "van_hanh", "base": 6.6, "amp": 0.22, "dec": 1},
  {"code": "ORP04", "name": "ORP bể keo tụ", "unit": "mV", "group": "van_hanh", "base": null, "amp": 0, "dec": 0},
  {"code": "PH07", "name": "pH bể hiếu khí", "unit": "pH", "group": "van_hanh", "base": 7.3, "amp": 0.18, "dec": 1},
  {"code": "DO07", "name": "Oxy hòa tan bể hiếu khí", "unit": "mg/l", "group": "van_hanh", "base": 1.9, "amp": 0.35, "dec": 2},
  {"code": "AB07_HZ", "name": "Tần số máy thổi khí", "unit": "Hz", "group": "van_hanh", "base": 46, "amp": 3, "dec": 1},
  {"code": "QT_PH", "name": "pH", "unit": "pH", "group": "quan_trac", "base": 7.2, "amp": 0.2, "dec": 2, "low": 6, "high": 9, "scale": [4, 11]},
  {"code": "QT_TEMP", "name": "Nhiệt độ", "unit": "°C", "group": "quan_trac", "base": 30.5, "amp": 1.3, "dec": 1, "high": 40, "scale": [0, 50]},
  {"code": "QT_COD", "name": "COD", "unit": "mg/l", "group": "quan_trac", "base": 47, "amp": 7, "dec": 1, "high": 75, "scale": [0, 100]},
  {"code": "QT_TSS", "name": "TSS", "unit": "mg/l", "group": "quan_trac", "base": 24, "amp": 5, "dec": 1, "high": 50, "scale": [0, 70]},
  {"code": "QT_NH4", "name": "Amoni", "unit": "mg/l", "group": "quan_trac", "base": 2.4, "amp": 0.6, "dec": 2, "high": 5, "scale": [0, 7]},
  {"code": "QT_CLO", "name": "Clo dư", "unit": "mg/l", "group": "quan_trac", "base": 0.45, "amp": 0.12, "dec": 2, "high": 1, "scale": [0, 1.4]},
  {"code": "QT_QIN", "name": "Lưu lượng vào (3 trạm)", "unit": "m³/h", "group": "quan_trac", "base": 478, "amp": 62, "dec": 1},
  {"code": "QT_QOUT", "name": "Lưu lượng ra (3 trạm)", "unit": "m³/h", "group": "quan_trac", "base": 461, "amp": 56, "dec": 1}
];
export const BY = Object.fromEntries(SENSORS.map((s) => [s.code, s]));
export const KINDS = {
  "dien": {
    "items": {
      "Toàn trạm": 3180,
      "Máy thổi khí": 1740,
      "Bơm và máy khuấy": 960
    },
    "unit": "kWh",
    "sheet": "Điện",
    "col": "Khu vực",
    "val": "Điện tiêu thụ (kWh)",
    "max": 100000
  },
  "hoa_chat": {
    "items": {
      "Phèn nhôm": 420,
      "NaOH": 64,
      "H2SO4": 31,
      "Polymer anion": 6.2,
      "Chlorine": 44,
      "Mật rỉ": 175,
      "FeCl3": 88
    },
    "unit": "kg",
    "sheet": "Hóa chất",
    "col": "Hóa chất",
    "val": "Khối lượng (kg)",
    "max": 50000
  }
};
// Phao báo mức, đúng các mức có trên WinCC trạm 3
export const LEVELS = [
  {"code": "T01-A", "name": "Thu gom T01-A", "marks": ["L", "H", "HH"]},
  {"code": "T01-B", "name": "Thu gom T01-B", "marks": ["L", "H", "HH"]},
  {"code": "T03", "name": "Điều hòa T03", "marks": ["LL", "L", "H", "HH"]},
  {"code": "T10-A", "name": "Bể T10-A", "marks": ["L", "H", "HH"]},
  {"code": "T10-B", "name": "Bể T10-B", "marks": ["L", "H"]},
  {"code": "T11-B", "name": "Bể T11-B", "marks": ["L", "H"]},
  {"code": "T12", "name": "Bể T12", "marks": ["L", "H"]}
];
// bể: [cụm máy, số máy, số máy chạy cùng lúc]
export const EQUIPMENT = {"T01": [["WP01", 4, 2]], "T02": [["SP02", 1, 1]], "T03": [["SM03", 4, 2], ["WP03", 3, 1]], "T04": [["M04", 3, 3]], "T05": [["M05", 1, 1], ["SP05", 3, 1]], "T06": [["SM06", 4, 3]], "T07": [["AB07", 3, 1], ["RP07", 3, 2]], "T08": [["M08", 1, 1], ["SP08", 4, 2]], "T09": [["DP05", 2, 1]]};
