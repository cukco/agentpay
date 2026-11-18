import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";

export default defineConfig({ plugins: [react(), {
  name: "local-deployment",
  configureServer(server) {
    server.middlewares.use("/deployments/local.json", async (_req, res) => {
      try { const data = await readFile(new URL("../../deployments/local.json", import.meta.url));
        res.setHeader("Content-Type", "application/json"); res.end(data); }
      catch { res.statusCode = 404; res.end("Local deployment not found"); }
    });
  },
}], server: { host: "127.0.0.1", port: 5173, proxy: {
  "/api/verifier": { target: "http://127.0.0.1:8787", rewrite: p => p.replace(/^\/api\/verifier/, "") },
  "/api/scorer": { target: "http://127.0.0.1:8788", rewrite: p => p.replace(/^\/api\/scorer/, "") },
} } });
