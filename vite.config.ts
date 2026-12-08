import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // Dev only: lets a temporary Cloudflare tunnel (npx cloudflared tunnel --url http://localhost:5173)
  // reach the dev server, to try the site on a phone over https.
  server: { allowedHosts: [".trycloudflare.com"] },
});
