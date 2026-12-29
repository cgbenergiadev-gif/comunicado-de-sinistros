// Servidor local em Bun: as mesmas funções da API e, se existir, o site já compilado (dist).
import { buscar, comunicar, entrar, verAcesso } from "./core.js";

const s = Bun.serve({
  port: Number(process.env.PORT ?? 3001),
  hostname: "127.0.0.1",
  routes: {
    "/api/acesso": { GET: verAcesso, POST: entrar },
    "/api/busca": { POST: buscar },
    "/api/comunicados": { POST: comunicar },
  },
  async fetch(req) {
    const p = new URL(req.url).pathname;
    const arq = Bun.file(`dist${p === "/" ? "/index.html" : p}`);
    return (await arq.exists()) ? new Response(arq) : new Response("Não encontrado", { status: 404 });
  },
});
console.log(`http://localhost:${s.port}`);
