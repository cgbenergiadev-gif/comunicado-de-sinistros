import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 5174, proxy: { "/api": "http://localhost:3001" } },
  // celulares mais antigos (iOS 14+, Android com Chrome atualizado)
  build: { target: ["es2020", "chrome87", "safari14", "firefox78", "edge88"] },
});
