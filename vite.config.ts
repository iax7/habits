import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

function git(command: string): string {
  try {
    return execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const commitSha = process.env.GIT_COMMIT || git("git rev-parse --short=8 HEAD") || "dev";

const buildInfo = {
  version: JSON.parse(readFileSync("package.json", "utf8")).version,
  commit: process.env.GIT_COMMIT || git("git rev-parse --short HEAD") || "dev",
  date: new Date().toISOString(),
};

export default defineConfig({
  define: { __BUILD_INFO__: JSON.stringify(buildInfo) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      // Versioned filenames so a cache never serves a stale worker or manifest.
      filename: `sw-${commitSha}.js`,
      manifestFilename: `manifest-${commitSha}.webmanifest`,
      workbox: {
        importScripts: ["/sw-extra.js"],
        // sw.js is the legacy cleanup worker; registerSW.js must stay fresh so
        // an old cached shell discovers the new sw-<commit>.js on each release.
        globIgnores: ["sw.js", "registerSW.js"],
      },
      includeAssets: ["apple-touch-icon.png"],
      manifest: {
        name: "Hábitos",
        short_name: "Hábitos",
        description: "Rastreador personal de hábitos",
        lang: "es",
        start_url: "/",
        display: "standalone",
        theme_color: "#0a0a0a",
        background_color: "#0a0a0a",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
