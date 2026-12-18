import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// File do `uv run python -m cinezo_ai.report_html` ghi ra; đổi bằng biến môi trường nếu để chỗ khác.
const dataFile = resolve(__dirname, process.env.CINEZO_DASHBOARD_JSON ?? "../reports/html/dashboard.json");

/** Khi chạy `npm run dev`, phục vụ dashboard.json mới nhất tại /dashboard.json. */
function dashboardData(): Plugin {
  return {
    name: "cinezo-dashboard-data",
    configureServer(server) {
      server.middlewares.use("/dashboard.json", (_req, res) => {
        if (!existsSync(dataFile)) {
          res.statusCode = 404;
          res.end(`Chưa có ${dataFile}. Chạy: uv run python -m cinezo_ai.report_html`);
          return;
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(readFileSync(dataFile));
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), dashboardData()],
  build: {
    // Build nằm cạnh dashboard.json để server của report_html phục vụ cả hai (reports/ không vào Git).
    outDir: resolve(__dirname, "../reports/html/app"),
    emptyOutDir: true,
    rollupOptions: {
      output: { manualChunks: { charts: ["recharts"] } },
    },
  },
  server: { port: 5174 },
});
