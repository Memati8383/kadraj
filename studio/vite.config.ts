import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import pkg from "../package.json" with { type: "json" };

export default defineConfig({
  root: path.resolve(__dirname),
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react()],
  clearScreen: false,
  publicDir: path.resolve(__dirname, "..", "public"),
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
    fs: {
      allow: [path.resolve(__dirname, ".."), path.resolve(__dirname, "..", "..")],
    },
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    target: "chrome110",
  },
});
