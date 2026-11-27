import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the web app runs on its own port and passes /api calls to the API on 8080.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8080" } },
});
