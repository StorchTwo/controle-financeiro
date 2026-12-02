// ==========================================================
// Ferramentas dos testes: servidor local, Chrome sem janela (headless)
// controlado pelo protocolo de depuração, e conferências ✓ / ✗.
// Não precisa instalar nada além do Node (18+) e do Google Chrome ou Edge.
// ==========================================================
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

export const PASTA_TESTES = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(PASTA_TESTES, "..");
export const DADOS = path.join(PASTA_TESTES, "dados");
export const PRINTS = path.join(PASTA_TESTES, "prints");
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/json", ".json": "application/json" };

function acharNavegador() {
  const opcoes = [
    process.env.CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const achou = opcoes.find((p) => fs.existsSync(p));
  if (!achou) throw new Error("Chrome/Edge não encontrado. Informe o caminho na variável de ambiente CHROME.");
  return achou;
}

let porta = 5600;

/** Abre servidor + navegador. Devolve { ev, abrir, clicar, shot, arquivo, tela, fechar, erros } */
export async function iniciar() {
  const minhaPorta = porta++;
  const portaDepuracao = 9400 + (minhaPorta % 100);
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split("?")[0]);
    if (p === "/") p = "/index.html";
    const f = path.join(RAIZ, p);
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(r);
  }).listen(minhaPorta);
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "cf-teste-"));
  const chrome = spawn(acharNavegador(), ["--headless=new", `--remote-debugging-port=${portaDepuracao}`, `--user-data-dir=${perfil}`, "--window-size=1440,1000", "--no-first-run", "about:blank"]);
  let alvo;
  for (let i = 0; i < 50 && !alvo; i++) {
    await espera(300);
    try { alvo = (await (await fetch(`http://127.0.0.1:${portaDepuracao}/json`)).json()).find((t) => t.type === "page"); } catch { /* ainda abrindo */ }
  }
  if (!alvo) throw new Error("Não consegui abrir o navegador.");
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const pend = {};
  const erros = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method === "Runtime.exceptionThrown") erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") erros.push(d.params.args.map((a) => a.value || a.description).join(" "));
  };
  const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await cmd("Runtime.enable"); await cmd("Page.enable"); await cmd("DOM.enable");

  const base = `http://127.0.0.1:${minhaPorta}/`;
  const ev = async (expr) => {
    const r = await cmd("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error("Erro ao avaliar: " + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result.value;
  };
  const t = {
    base, ev, cmd, erros,
    abrir: async (url, ms = 1500) => { await cmd("Page.navigate", { url: url.startsWith("http") || url.startsWith("about") ? url : base + url }); await espera(ms); },
    ir: async (hash, ms = 600) => { await ev(`location.hash=${JSON.stringify(hash)}`); await espera(ms); },
    clicar: async (sel, ms = 400) => { await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error("não achei ${sel.replace(/"/g, "'")}"); e.click();})()`); await espera(ms); },
    texto: (sel) => ev(`(document.querySelector(${JSON.stringify(sel)})||{}).innerText||""`),
    /** Coloca um arquivo de testes/dados num <input type=file> e dispara "change" */
    arquivo: async (sel, nomeArquivo, ms = 1200) => {
      const doc = await cmd("DOM.getDocument", {});
      const q = await cmd("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector: sel });
      await cmd("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: [path.join(DADOS, nomeArquivo)] });
      await ev(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new Event('change'))`);
      await espera(ms);
    },
    tela: async (largura, altura, celular = false) => cmd("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: 1, mobile: celular }),
    shot: async (nome) => {
      fs.mkdirSync(PRINTS, { recursive: true });
      await espera(300);
      const r = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
      fs.writeFileSync(path.join(PRINTS, nome + ".png"), Buffer.from(r.result.data, "base64"));
    },
    /** Começa do zero: apaga os dados do navegador e cria a senha 1234 */
    entrarDoZero: async () => {
      await t.abrir("");
      await ev(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('cf_config_v1', JSON.stringify({ modo: 'local', url: '' })); localStorage.setItem('cf_apresentacao_v1', '1'); location.reload()`);
      await espera(1500);
      await ev(`(()=>{ const f=document.querySelector('#authForm'); f.senha.value='1234'; f.confirma.value='1234'; f.requestSubmit(); })()`);
      await espera(2200);
    },
    /** Carrega o exemplo fictício do fechamento (e do ano, se pedir) */
    exemplos: async ({ fechamento = true, ano = false, mes = "2026-12" } = {}) => {
      if (fechamento) { await t.ir(`#/inicio?c=${mes}`, 400); await t.clicar("[data-action=exemplo]", 300); await t.clicar("#confirmOk", 1200); }
      if (ano) { await t.ir(`#/ano?a=${mes.slice(0, 4)}`, 500); await t.clicar("[data-action=exemplo-ano][data-valores]", 300); await t.clicar("#confirmOk", 1200); }
    },
    fechar: async () => {
      try { ws.close(); } catch { /* já fechado */ }
      chrome.kill();
      srv.close();
      await espera(500);
      try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* o Windows às vezes segura o arquivo */ }
    },
  };
  return t;
}

// ---------- conferências ----------
export const resultado = { ok: 0, falhas: [] };
// O formato de moeda usa espaço "não separável" (R$ 1,00): trata como espaço comum
const norm = (v) => (typeof v === "string" ? v.replace(/[  ]/g, " ") : v);
export function confere(descricao, real, esperado) {
  real = norm(real);
  const passou = typeof esperado === "function" ? esperado(real) : real === norm(esperado);
  if (passou) { resultado.ok++; console.log(`  ✓ ${descricao}`); }
  else { resultado.falhas.push(descricao); console.log(`  ✗ ${descricao}\n      esperado: ${typeof esperado === "function" ? "(regra)" : JSON.stringify(esperado)}\n      veio:     ${JSON.stringify(real)}`); }
}
export const contem = (trecho) => (v) => String(v).includes(trecho);
