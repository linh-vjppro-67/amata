import { createHash } from "node:crypto";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Mật khẩu lấy từ biến môi trường, chỉ đưa mã băm vào bản build.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const hash = (u, pw) => createHash("sha256").update(u + ":" + pw).digest("hex");
  return {
    plugins: [react()],
    define: { __PW__: JSON.stringify({ admin: hash("admin", env.ADMIN_PASSWORD || "Admin@2026"), user: hash("user", env.USER_PASSWORD || "User@2026") }) },
    build: { chunkSizeWarningLimit: 1200 },
  };
});
