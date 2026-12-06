// Service worker: permite instalar como app e abrir a tela mesmo com internet instável.
// Estratégia "rede primeiro". As chamadas à planilha vão para outro domínio e não são interceptadas.
const CACHE = "controle-financeiro-v22";
const ARQUIVOS = ["./", "./index.html", "./css/style.css", "./css/financas.css", "./js/store.js", "./js/planilha-xlsx.js", "./js/app/00-base.js", "./js/app/01-login.js", "./js/app/02-rotas.js", "./js/app/10-fechamento.js", "./js/app/11-inicio.js", "./js/app/12-ano.js", "./js/app/13-meses.js", "./js/app/14-ajustes.js", "./js/app/20-formularios.js", "./js/app/21-importar-fatura.js", "./js/app/22-importar-planilha.js", "./js/app/30-aparencia.js", "./js/app/31-link-consulta.js", "./js/app/32-limites-dividas.js", "./js/app/33-metas.js", "./js/app/34-relatorio-ir.js", "./js/app/35-apresentacao.js", "./js/app/40-dados.js", "./js/app/36-emprestimos.js", "./js/app/37-investimentos.js", "./js/app/38-acompanhar.js", "./js/app/39-painel.js", "./js/app/41-receita-busca-grupo.js", "./js/app/42-rapido-agenda.js", "./js/app/90-eventos.js", "./icones/perfil.png", "./manifest.webmanifest", "./icones/icone.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request.url.split("?")[0], copia)); }
        return resp;
      })
      .catch(() => caches.match(e.request.url.split("?")[0]).then((r) => r || caches.match("./index.html")))
  );
});
