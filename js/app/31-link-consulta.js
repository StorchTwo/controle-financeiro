// Link de consulta (extrato só leitura) de cada pessoa.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Link de consulta (extrato só leitura para cada pessoa)
// ==========================================================
const novoToken = () => { const b = crypto.getRandomValues(new Uint8Array(18)); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const baseSite = () => location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
const siteLocal = () => location.protocol === "file:" || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);

/** Extrato de uma pessoa: meses atrasados, o mês atual e o próximo. */
function extratoPessoa(pid, res = resumo) {
  const p = pessoa(pid);
  const hoje = cicloHoje();
  const meses = [];
  for (let k = 11; k >= -1; k--) {
    const c = addCiclo(hoje, -k);
    const r = res(c).pp.get(pid);
    if (!r || (r.total === 0 && r.pago === 0)) continue;
    if (k > 0 && r.falta <= 0.009) continue; // mês antigo já quitado não precisa aparecer
    meses.push({ c, total: r.total, pago: r.pago, falta: r.falta, atrasado: k > 0 && r.falta > 0.009, futuro: k < 0,
      itens: r.itens.map((i) => ({ d: i.descricao, p: i.parcela, v: r2(i.valor), x: r2(i.parte), n: i.ids.length })) });
  }
  return { nome: p.nome, dono: eu() ? eu().nome : "", pix: Store.ajustes.pix, geradoEm: new Date().toISOString(), meses };
}

async function compactar(obj) {
  const fluxo = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const buf = new Uint8Array(await new Response(fluxo).arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const linkNuvem = (p) => `${baseSite()}consulta.html?api=${encodeURIComponent(Store.urlApi)}&t=${p.linkToken}`;

// Publica os extratos (modo planilha) pouco depois de cada mudança — só os que mudaram.
let timerExtratos = null;
const ultimoPublicado = new Map();
function agendarExtratos(jaAgora = false) {
  if (!Store.nuvem || !D().pessoas.some((p) => p.linkToken)) return;
  clearTimeout(timerExtratos);
  timerExtratos = setTimeout(publicarExtratosAgora, jaAgora ? 0 : 4000);
}
async function publicarExtratosAgora() {
  const cache = new Map();
  const res = (c) => { if (!cache.has(c)) cache.set(c, resumo(c)); return cache.get(c); };
  const lista = [];
  for (const p of D().pessoas.filter((x) => x.linkToken)) {
    const d = extratoPessoa(p.id, res);
    const chave = JSON.stringify({ ...d, geradoEm: "" });
    if (ultimoPublicado.get(p.linkToken) === chave) continue;
    lista.push({ id: p.linkToken, pessoaId: p.id, dados: JSON.stringify(d), chave });
  }
  if (!lista.length) return;
  try {
    await Store.publicarExtratos(lista.map(({ chave, ...x }) => x));
    lista.forEach((x) => ultimoPublicado.set(x.id, x.chave));
  } catch (e) { /* tenta de novo na próxima mudança */ }
}

async function abrirLinkPessoa(pid) {
  const p = pessoa(pid);
  const corpo = $("#linkPessoaCorpo");
  $("#dlgLinkPessoaTitle").textContent = `Link de ${p.nome}`;
  corpo.innerHTML = `<div class="envio__centro"><span class="spinner"></span></div>`;
  $("#dlgLinkPessoa").showModal();
  let url, aoVivo = Store.nuvem;
  try {
    if (aoVivo) {
      let atual = p;
      if (!p.linkToken) atual = await Store.salvar("pessoas", { ...p, linkToken: novoToken() });
      await publicarExtratosAgora();
      url = linkNuvem(atual);
    } else {
      url = `${baseSite()}consulta.html#d=${await compactar(extratoPessoa(pid))}`;
    }
  } catch (e) {
    corpo.innerHTML = `<p class="note note--warn">${esc(e.message || "Não foi possível gerar o link.")}</p>`;
    return;
  }
  const msg = `Oi, ${p.nome.split(" ")[0]}! Aqui você vê ${aoVivo ? "sempre" : ""} o que está em aberto comigo, item por item: ${url}`;
  corpo.innerHTML = `
    <p>${aoVivo ? `<b>${esc(p.nome)}</b> abre este link e vê o extrato dela, <b>sempre atualizado</b>: o que deve neste mês, o que está atrasado e o Pix. Ela não vê nada de mais ninguém.`
      : `Este link é uma <b>foto do extrato de agora</b>. Se você mudar algum gasto, gere e envie um link novo. Para um link que se atualiza sozinho, conecte a Planilha Google.`}</p>
    ${siteLocal() ? `<p class="note note--warn">⚠️ O sistema está aberto só neste computador (${esc(location.host || "arquivo local")}). Para ${esc(p.nome)} conseguir abrir o link, publique o site na internet — veja "Publicar online" no LEIA-ME.</p>` : ""}
    <label class="f"><span>Link</span><input class="input" value="${esc(url)}" readonly id="linkPessoaUrl" /></label>
    <div class="row-btns">
      <button type="button" class="btn btn--primary" data-link="copiar">Copiar link</button>
      <a class="btn btn--ghost btn--whats" target="_blank" rel="noopener" href="${esc(linkWhats(p.telefone, msg))}">${ICON_WHATS}<span>Enviar no WhatsApp</span></a>
      <a class="btn btn--ghost" target="_blank" rel="noopener" href="${esc(url)}">Abrir</a>
    </div>
    ${aoVivo ? `<div class="row-btns"><button type="button" class="btn btn--ghost btn--sm" data-link="trocar">Trocar link (o antigo para de funcionar)</button>
      <button type="button" class="btn btn--ghost btn--sm" data-link="desativar">Desativar link</button></div>` : ""}`;
  corpo.onclick = async (e) => {
    const b = e.target.closest("[data-link]");
    if (!b) return;
    if (b.dataset.link === "copiar") {
      try { await navigator.clipboard.writeText(url); toast("Link copiado."); } catch { $("#linkPessoaUrl").select(); }
      return;
    }
    const antigo = pessoa(pid).linkToken;
    const trocar = b.dataset.link === "trocar";
    await tarefa(async () => {
      if (antigo) await Store.publicarExtratos([], [antigo]);
      ultimoPublicado.delete(antigo);
      await Store.salvar("pessoas", { ...pessoa(pid), linkToken: trocar ? novoToken() : "" });
    }, trocar ? "Link trocado. O antigo não funciona mais." : "Link desativado.");
    if (trocar) abrirLinkPessoa(pid); else $("#dlgLinkPessoa").close();
  };
}

const telWhats = (tel) => { let n = String(tel || "").replace(/\D/g, ""); if (n && n.length <= 11) n = "55" + n; return n; };
// Link do WhatsApp. Usa api.whatsapp.com (o wa.me troca os emojis por "�" no WhatsApp do computador).
const linkWhats = (tel, texto) => `https://api.whatsapp.com/send?${tel ? `phone=${telWhats(tel)}&` : ""}text=${encodeURIComponent(texto)}`;
