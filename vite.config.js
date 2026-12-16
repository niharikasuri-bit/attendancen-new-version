import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The base lives here, not as a CLI flag: Git Bash rewrites "--base=/x/" into a Windows path.
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/attendancen-new-version/" : "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
}));
