# Demo giám sát trạm xử lý nước thải số 3

React (Vite) + Python (FastAPI) + SQLite. **Toàn bộ số liệu là giả lập**, chưa kết nối thiết bị thật.

## Chạy nhanh
Cần Python 3.10 trở lên. Giao diện đã build sẵn nên chưa cần Node.

- Windows: bấm đúp `run.bat`
- macOS/Linux: `sh run.sh`

Mở http://localhost:8000

## Tài khoản demo
| Tài khoản | Mật khẩu | Quyền |
|---|---|---|
| `user` | `User@2026` | Chỉ xem số liệu, biểu đồ, cảnh báo |
| `admin` | `Admin@2026` | Xem, tải template, nhập Excel, hủy lần nhập, xuất Excel |

Đổi mật khẩu trước khi đưa lên mạng: đặt biến môi trường `ADMIN_PASSWORD`, `USER_PASSWORD`, xóa thư mục `backend/data` rồi chạy lại. Khi đưa lên mạng phải chạy sau HTTPS.

## Kịch bản trình bày (khoảng 5 phút)
1. Đăng nhập `user`: xem dòng nước qua trạm, 8 chỉ số quan trắc chung của cả 3 trạm (đo ở cuối kênh hở). Tài khoản này không có mục Nhập và Xuất.
2. Khoảng 3 phút sau khi bật máy chủ, COD vượt ngưỡng trong vài phút để thấy cảnh báo.
3. Đăng nhập `admin`, vào **Biểu đồ > Lưu lượng sang bể keo tụ > 7 ngày**: có đoạn trống do mất kết nối (ngày hôm trước, 08:00 đến 11:00).
4. Vào **Nhập dữ liệu**, tải "file mẫu có lỗi" rồi nhập: hệ thống chỉ ra từng dòng sai và không ghi gì.
5. Nhập "file mẫu đúng", bấm Ghi, quay lại biểu đồ: số nhập tay hiện dấu hình thoi trong đoạn trống.
6. Vào **Xuất dữ liệu**, xuất Excel: cột Nguồn phân biệt số thiết bị và số nhập tay.

Muốn làm lại từ đầu, hoặc trước mỗi buổi demo: tắt máy chủ, xóa `backend/data`, chạy lại.

## Quy định đã cài trong hệ thống
- Số từ thiết bị không ai sửa hoặc xóa được, kể cả admin. Cơ sở dữ liệu chặn bằng trigger.
- Chỉ nhập bù được lúc thiết bị không có số.
- Số quan trắc tự động không nhập tay.
- File còn lỗi thì cả file không được ghi.
- Quyền được kiểm tra ở máy chủ, không chỉ ẩn nút trên giao diện.

## Đưa lên mạng (Render)
Vercel không hợp vì máy chủ demo cần chạy liên tục và ghi file SQLite.

1. Để repo GitHub ở chế độ **Private**. File `render.yaml` và `Dockerfile` phải nằm ngay ngoài cùng của repo.
2. Trên render.com chọn **New > Blueprint**, chọn repo, nhập `ADMIN_PASSWORD` và `USER_PASSWORD` **mới**, rồi bấm Apply.
3. Mở link có đuôi `.onrender.com` mà Render cấp.

Gói miễn phí tự ngủ sau 15 phút không ai dùng và mất khoảng 1 phút để thức dậy. Khi ngủ, số đã nhập sẽ mất và demo trở về số liệu ban đầu. Mở link trước giờ demo vài phút.

## Sửa giao diện
Cần Node 20.19 trở lên.

    cd backend && python -m uvicorn main:app --port 8000
    cd frontend && npm install && npm run dev      # http://localhost:5173
    npm run build                                  # cập nhật bản ở cổng 8000

## Thay khi làm thật
| File | Nội dung |
|---|---|
| `backend/catalog.py` | Danh mục chỉ số, thiết bị, ngưỡng, hóa chất |
| `backend/simulator.py` | Thay bằng bộ kết nối đọc một chiều tới WinCC và phần mềm quan trắc |
| `backend/excel.py` | Template và quy định kiểm tra file |
| `backend/db.py` | Tài khoản, bảng dữ liệu |

`DEMO_ALERT_AFTER=180`: số giây sau khi bật máy chủ thì COD vượt ngưỡng, đặt `-1` để tắt.
Chỉ chạy một tiến trình máy chủ (không dùng `--workers`).
