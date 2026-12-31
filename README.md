# Demo giám sát trạm xử lý nước thải số 3 (bản Vite)

React + Vite, chạy hoàn toàn trong trình duyệt, **không cần máy chủ Python**. Toàn bộ số liệu là giả lập.

## Đưa lên Vercel
1. Đưa các file trong thư mục này lên repo GitHub (**Private**). `package.json` phải nằm ngay ngoài cùng. Xóa code cũ trong repo trước (`backend`, `frontend`, `Dockerfile`, `render.yaml`).
2. Import repo. Application Preset: **Vite**. Phần Build and Output Settings để nguyên.
3. Environment Variables: thêm `ADMIN_PASSWORD` và `USER_PASSWORD` (mật khẩu mới). Đổi mật khẩu sau này thì phải Redeploy.
4. Bấm Deploy.

## Chạy trên máy (cần Node 20.19 trở lên)

    npm install
    npm run dev

## Tài khoản mặc định (khi không đặt biến môi trường)
| Tài khoản | Mật khẩu | Quyền |
|---|---|---|
| `user` | `User@2026` | Chỉ xem |
| `admin` | `Admin@2026` | Xem, nhập Excel, hủy lần nhập, xuất Excel |

## Kịch bản trình bày (khoảng 5 phút)
1. `user`: xem Tổng quan. Không có mục Nhập và Xuất.
2. Khoảng 3 phút sau khi đăng nhập, COD vượt ngưỡng trong vài phút.
3. `admin`: Biểu đồ > Lưu lượng sang bể keo tụ > 7 ngày, có đoạn trống do mất kết nối.
4. Nhập dữ liệu: thử "file mẫu có lỗi", rồi "file mẫu đúng". Số nhập tay hiện hình thoi trong đoạn trống.
5. Xuất dữ liệu ra Excel.

Làm lại từ đầu: Nhập dữ liệu > **Đưa demo về ban đầu**.

## Giới hạn, chỉ dùng để demo
- Số đã nhập lưu trong trình duyệt của từng máy, máy khác không thấy.
- Đăng nhập và phân quyền kiểm tra ở trình duyệt, người rành kỹ thuật có thể vượt qua. **Không đưa số liệu thật của khách vào bản này.** Bản thật cần máy chủ.

## Code
| File | Nội dung |
|---|---|
| `src/local/catalog.js` | Chỉ số, thiết bị, ngưỡng, hóa chất |
| `src/local/simulator.js` | Số giả lập |
| `src/local/excel.js` | Template, kiểm tra file, xuất Excel |
| `src/local/server.js` | Đăng nhập, phân quyền, nhập và hủy dữ liệu |
| `src/pages/`, `src/Process.jsx`, `src/Chart.jsx` | Giao diện |
