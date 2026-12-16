import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// One HTML file with the JS and CSS inside: scripts/sync.mjs copies it into the worker
// (telegram-bot/src/site-html.js), served at GET /. Images stay outside, at /site/*.webp.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: { copyPublicDir: false, assetsInlineLimit: 0 },
});
