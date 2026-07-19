import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  server: {
    // Pin IPv4 so the wry chrome WebView (http://127.0.0.1:5174) can connect.
    // Default Vite bind is [::1] only on this machine, which 127.0.0.1 cannot reach.
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
  },
});
