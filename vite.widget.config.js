import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  publicDir: false,
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: "src/widget.jsx",
      name: "SonnysChatBundle",
      formats: ["iife"],
      fileName: () => "sonnys-chat.js",
    },
  },
});
