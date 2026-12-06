// Nova receita (vai direto para o Ano), busca em todos os gastos e mensagem para o grupo do WhatsApp.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Nova receita
// ==========================================================
const linhasReceitaManuais = () => linhasAtivas("receita").filter((l) => !l.origem);

function abrirReceita() {
  const f = $("#formReceita");
  f.reset();
  const ls = linhasReceitaManuais();
  $("#receitaLinha").innerHTML = ls.map((l) => `<option value="${l.id}">${esc(l.nome)}</option>`).join("") + `<option value="novo">+ Nova receita…</option>`;
  f.linhaId.value = ls.length ? ls[0].id : "novo";
  opcoesCiclo(f.mes, cicloHoje());
  resumoReceita();
  $("#dlgReceita").showModal();
  setTimeout(() => (f.linhaId.value === "novo" ? f.nome : f.valor).focus(), 50);
}

function resumoReceita() {
  const f = $("#formReceita");
  const novo = f.linhaId.value === "novo";
  $("#receitaNomeCampo").hidden = !novo;
  const l = novo ? null : Store.get("linhas", f.linhaId.value);
  const atual = l ? Store.get("valores", `${l.id}_${f.mes.value}`) : null;
  const fixo = l ? valorFixoEm(l, f.mes.value) : null;
  const ja = atual ? atual.valor : fixo;
  $("#receitaSomarCampo").hidden = !ja;
  $("#receitaSomarTxt").innerHTML = ja ? `Somar aos <b>${brl(ja)}</b> que já estão em ${MESES[+f.mes.value.slice(5) - 1]} (desmarque para substituir)` : "";
  const v = parseValor(f.valor.value) || 0;
  const el = $("#receitaResumo");
  el.hidden = !v;
  const final = ja && f.somar.checked ? ja + v : v;
  el.innerHTML = v ? `${esc(l ? l.nome : f.nome.value || "Nova receita")} de <b>${nomeCiclo(f.mes.value)}</b> fica <b>${brl(final)}</b> na planilha do Ano.` : "";
}

async function salvarReceita(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  if (!v || v <= 0) return toast("Informe o valor.", true);
  const mes = f.mes.value;
  await tarefa(async () => {
    let l;
    if (f.linhaId.value === "novo") {
      const nome = f.nome.value.trim();
      if (!nome) throw new Error("Dê um nome para a receita.");
      l = D().linhas.find((x) => x.tipo === "receita" && chaveNome(x.nome) === chaveNome(nome));
      if (!l) l = await Store.salvar("linhas", { tipo: "receita", nome, origem: "", ativo: true, ordem: Math.max(0, ...D().linhas.filter((x) => x.tipo === "receita").map((x) => x.ordem)) + 1 });
      else if (!l.ativo) l = await Store.salvar("linhas", { ...l, ativo: true });
    } else l = Store.get("linhas", f.linhaId.value);
    const atual = Store.get("valores", `${l.id}_${mes}`);
    const ja = atual ? atual.valor : valorFixoEm(l, mes);
    const final = r2(ja && f.somar.checked && !$("#receitaSomarCampo").hidden ? ja + v : v);
    await Store.salvar("valores", { id: `${l.id}_${mes}`, linhaId: l.id, mes, valor: final });
  }, `Receita lançada em ${curtoCiclo(mes)} (já está no Ano).`);
  $("#dlgReceita").close();
  render();
}

// ==========================================================
// Busca em tudo (nome do produto ou valor)
// ==========================================================
function abrirBusca() {
  $("#buscaTexto").value = "";
  desenharBusca();
  $("#dlgBusca").showModal();
  setTimeout(() => $("#buscaTexto").focus(), 50);
}

function desenharBusca() {
  const q = $("#buscaTexto").value.trim();
  const out = $("#buscaResultados");
  if (q.length < 2) { out.innerHTML = `<p class="hint">Digite parte do nome (ex.: "tênis", "mercado") ou um valor (ex.: "89,90" ou "150"). Toque no resultado para corrigir quem paga, o cartão ou o valor.</p>`; return; }
  const txt = chaveNome(q);
  const num = /^[\d.,\sR$]+$/.test(q) ? parseValor(q) : null;
  const bateValor = (v) => num !== null && (Math.abs(Math.abs(v) - num) < 0.005 || brl(Math.abs(v)).replace(/\s/g, " ").includes(q.replace(/^R\$\s*/, "")));
  const res = [];
  for (const l of D().lancamentos) {
    const total = l.valor * l.parcelas;
    const ok = (num === null && (chaveNome(l.descricao).includes(txt) || chaveNome(l.obs).includes(txt) || ids(l.participantes).some((id) => chaveNome(nomePessoa(id)).includes(txt))))
      || bateValor(l.valor) || (l.parcelas > 1 && bateValor(total));
    if (ok) res.push({ tipo: "lanc", o: l, data: l.data || l.ciclo, total });
  }
  for (const fx of D().fixas) {
    if ((num === null && chaveNome(fx.descricao).includes(txt)) || bateValor(fx.valor)) res.push({ tipo: "fixa", o: fx, data: fx.inicio });
  }
  for (const em of D().emprestimos) {
    if ((num === null && chaveNome(em.nome + " " + em.obs).includes(txt)) || bateValor(em.valor)) res.push({ tipo: "emp", o: em, data: em.data });
  }
  res.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  out.innerHTML = res.length ? `<p class="muted">${res.length} ${res.length === 1 ? "resultado" : "resultados"}${res.length > 60 ? " (mostrando 60)" : ""}</p>
    <div class="list busca-lista">${res.slice(0, 60).map((x) => {
      if (x.tipo === "emp") return `<button type="button" class="list__item list__item--btn" data-busca="emp" data-id="${x.o.id}"><span class="desc__ic">🤝</span>
        <span class="grow"><b>Empréstimo para ${esc(x.o.nome)}</b><small>${dataBr(x.o.data)}</small></span><b class="num">${brl(x.o.valor)}</b></button>`;
      const l = x.o, k = cartao(l.cartaoId);
      const quem = (ids(l.participantes).length ? ids(l.participantes) : eu() ? [eu().id] : []).map(nomePessoa).join(", ");
      return `<button type="button" class="list__item list__item--btn" data-busca="${x.tipo}" data-id="${l.id}"><span class="desc__ic">${iconeCat(l.categoria)}</span>
        <span class="grow"><b>${esc(l.descricao)}${x.tipo === "fixa" ? ` <span class="tag tag--fixa">fixa</span>` : l.parcelas > 1 ? ` <span class="tag">${l.parcelas}×</span>` : ""}</b>
        <small>${x.tipo === "fixa" ? `desde ${curtoCiclo(l.inicio)}` : `${l.data ? dataBr(l.data) + " · " : ""}fechamento ${curtoCiclo(l.ciclo)}`}${k ? ` · ${esc(k.nome)}` : ""} · <b>quem paga:</b> ${esc(quem)}${l.para ? ` · 👶 ${esc(l.para)}` : ""}</small></span>
        <span class="r"><b class="num ${l.valor < 0 ? "loss" : ""}">${brl(l.valor)}</b>${x.tipo === "lanc" && l.parcelas > 1 ? `<small class="muted">total ${brl(x.total)}</small>` : ""}</span></button>`;
    }).join("")}</div>`
    : `<div class="empty"><div class="empty__icon">🔎</div><h3>Nada encontrado</h3><p>Tente outra palavra ou o valor de uma parcela.</p></div>`;
}

// ==========================================================
// Mensagem para o grupo do WhatsApp: as dívidas de todos num lugar só
// ==========================================================
let grupoModo = "resumo";
/** Números da mensagem do grupo (usados no texto e na imagem) */
function dadosGrupo() {
  const c = ciclo;
  const R = resumo(c);
  const lista = R.lista.filter((r) => !r.pessoa.voce && (r.total > 0.009 || atrasoDe(r.id) > 0.009)).sort((a, b) => b.total - a.total)
    .map((r) => { const atraso = atrasoDe(r.id); const falta = Math.max(r.falta, 0); return { r, atraso, falta, pago: falta <= 0.009 && atraso <= 0.009 }; });
  return { c, mes: `${MESES[+c.slice(5) - 1]}/${c.slice(0, 4)}`, pix: Store.ajustes.pix, lista, geral: r2(soma(lista, (x) => x.falta + x.atraso)) };
}
function textoGrupo(modo) {
  const G = dadosGrupo();
  const { mes, pix } = G;
  const linhas = [`📋 *Fechamento de ${mes}*`, `Resumo do que cada um tem para acertar:`, ""];
  const geral = G.geral;
  const lista = G.lista;
  for (const { r, atraso, falta } of lista) {
    const st = falta <= 0.009 && atraso <= 0.009 ? "✅ pago" : "";
    linhas.push(`👤 *${r.pessoa.nome}* — ${brl(r.total)}${st ? ` ${st}` : falta < r.total - 0.009 ? ` (já pagou ${brl(r.pago)}, falta *${brl(falta)}*)` : ""}`);
    if (atraso > 0.009) linhas.push(`   ⚠️ + ${brl(atraso)} de meses anteriores`);
    if (modo === "detalhado" && r.itens.length) {
      for (const gr of gruposWhats(r.itens)) {
        linhas.push(`   ${gr.titulo.replace(/\*/g, "")}`);
        gr.lista.forEach((i) => linhas.push(`   ${linhaWhats(i)}`));
      }
    }
    linhas.push("");
  }
  if (!lista.length) linhas.push("Ninguém tem nada em aberto neste mês. 🎉", "");
  linhas.push("━━━━━━━━━━━━━━", `💰 *Total a receber: ${brl(geral)}*`);
  if (pix) linhas.push(`🔑 Pix: ${pix}`);
  linhas.push("", "Qualquer dúvida, me chama no privado que eu mando o detalhe. 😉");
  return linhas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

// ---------- Imagem (PNG) do resumo, para mandar no grupo ----------
const COR_PESSOA = { verde: "#0a8a3a", azul: "#2563eb", laranja: "#e8641e", amarelo: "#c88a00", roxo: "#7c4ddb", rosa: "#d6457f", cinza: "#6b7280" };
let imagemGrupo = null; // { blob, url, nome }

function desenharImagemGrupo() {
  const G = dadosGrupo();
  const W = 1080, P = 64, FONTE = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  const alturaLinha = (x) => (x.atraso > 0.009 ? 150 : 116);
  const H = 250 + 40 + (G.lista.length ? soma(G.lista, alturaLinha) : 120) + 40 + (G.pix ? 250 : 190) + 70;
  const cv = document.createElement("canvas");
  const esc2 = 1; cv.width = W * esc2; cv.height = H * esc2;
  const g = cv.getContext("2d");
  g.scale(esc2, esc2);
  const f = (peso, tam) => { g.font = `${peso} ${tam}px ${FONTE}`; };
  const ret = (x, y, w, h, r, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  // Fundo e cabeçalho
  g.fillStyle = "#eef2f7"; g.fillRect(0, 0, W, H);
  const grad = g.createLinearGradient(0, 0, W, 250);
  grad.addColorStop(0, "#0f1d45"); grad.addColorStop(1, "#1d4ed8");
  g.fillStyle = grad; g.fillRect(0, 0, W, 250);
  g.fillStyle = "rgba(255,255,255,.7)"; f(600, 28); g.fillText("FECHAMENTO DO MÊS", P, 92);
  g.fillStyle = "#fff"; f(800, 60); g.fillText(cap(G.mes.replace("/", " de ")), P, 162);
  g.fillStyle = "rgba(255,255,255,.8)"; f(400, 28); g.fillText("O que cada um tem para acertar", P, 210);
  // Cartão com as pessoas
  let y = 290;
  const hLista = G.lista.length ? soma(G.lista, alturaLinha) : 120;
  ret(P - 24, y - 10, W - 2 * (P - 24), hLista + 20, 28, "#fff");
  if (!G.lista.length) { g.fillStyle = "#334155"; f(600, 34); g.fillText("Ninguém tem nada em aberto neste mês 🎉", P, y + 70); }
  G.lista.forEach((x, i) => {
    const h = alturaLinha(x);
    const meio = y + 58;
    if (i) { g.fillStyle = "#e5e9f0"; g.fillRect(P, y, W - 2 * P, 2); }
    // Avatar
    const cor = COR_PESSOA[x.r.pessoa.cor] || "#475569";
    g.fillStyle = cor; g.beginPath(); g.arc(P + 34, meio, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; f(700, 28); g.textAlign = "center"; g.fillText(iniciais(x.r.pessoa.nome), P + 34, meio + 10); g.textAlign = "left";
    // Nome e situação
    let nome = x.r.pessoa.nome;
    f(700, 36);
    while (g.measureText(nome).width > 520 && nome.length > 4) nome = nome.slice(0, -2) + "…";
    g.fillStyle = "#0f172a"; g.fillText(nome, P + 96, meio - 4);
    const st = x.pago ? ["✓ Pago", "#0a7a30"] : x.r.pago > 0.009 && x.falta > 0.009 ? [`Pagou ${brl(x.r.pago)} · falta ${brl(x.falta)}`, "#a16207"] : x.falta > 0.009 ? ["Em aberto", "#a16207"] : ["Mês pago", "#0a7a30"];
    f(600, 26); g.fillStyle = st[1]; g.fillText(st[0], P + 96, meio + 34);
    // Valor do mês
    g.textAlign = "right"; f(800, 40); g.fillStyle = x.pago ? "#64748b" : "#0f172a";
    g.fillText(brl(x.r.total), W - P, meio + 12);
    if (x.pago) { g.fillStyle = "#64748b"; g.fillRect(W - P - g.measureText(brl(x.r.total)).width, meio - 1, g.measureText(brl(x.r.total)).width, 3); }
    g.textAlign = "left";
    // Atraso
    if (x.atraso > 0.009) {
      ret(P + 96, meio + 52, W - 2 * P - 96, 40, 10, "#fdecec");
      g.fillStyle = "#b42318"; f(600, 24); g.fillText(`⚠ + ${brl(x.atraso)} de meses anteriores`, P + 112, meio + 80);
    }
    y += h;
  });
  // Total e Pix
  y = 290 + hLista + 50;
  const hTot = G.pix ? 210 : 150;
  ret(P - 24, y, W - 2 * (P - 24), hTot, 28, "#0f1d45");
  g.fillStyle = "rgba(255,255,255,.75)"; f(600, 28); g.fillText("Total a receber", P, y + 56);
  g.fillStyle = "#fff"; f(800, 62); g.fillText(brl(G.geral), P, y + 124);
  if (G.pix) {
    ret(P, y + 146, W - 2 * P, 46, 12, "rgba(255,255,255,.12)");
    g.fillStyle = "#c7d7fe"; f(600, 26); g.fillText("Pix:", P + 18, y + 178);
    g.fillStyle = "#fff"; f(700, 28); g.fillText(G.pix, P + 80, y + 178);
  }
  g.fillStyle = "#64748b"; f(400, 22); g.textAlign = "center";
  g.fillText(`Gerado em ${dataBr(hojeIso())} · Qualquer dúvida, me chama no privado`, W / 2, H - 36);
  g.textAlign = "left";
  return { cv, nome: `fechamento-${G.c}.png` };
}

async function gerarImagemGrupo() {
  const { cv, nome } = desenharImagemGrupo();
  const blob = await new Promise((ok) => cv.toBlob(ok, "image/png"));
  if (imagemGrupo) URL.revokeObjectURL(imagemGrupo.url);
  imagemGrupo = { blob, nome, url: URL.createObjectURL(blob) };
  $("#grupoImagem").innerHTML = `<img src="${imagemGrupo.url}" alt="Imagem do fechamento de ${esc(nomeCiclo(ciclo))}" />`;
  $("#grupoImagemBox").hidden = false;
  $("#grupoTexto").hidden = true;
  const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [new File([blob], nome, { type: "image/png" })] }));
  $("[data-grupo='compartilhar']").hidden = !podeCompartilhar;
  $("[data-grupo='copiar-imagem']").hidden = !(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);
  return imagemGrupo;
}
async function compartilharImagemGrupo() {
  const im = imagemGrupo || (await gerarImagemGrupo());
  try { await navigator.share({ files: [new File([im.blob], im.nome, { type: "image/png" })], title: `Fechamento de ${nomeCiclo(ciclo)}` }); }
  catch (e) { if (e && e.name !== "AbortError") toast("Não deu para compartilhar. Use Baixar.", true); }
}
function baixarImagemGrupo() {
  if (!imagemGrupo) return;
  const a = document.createElement("a"); a.href = imagemGrupo.url; a.download = imagemGrupo.nome; a.click();
  toast("Imagem baixada. No WhatsApp, anexe a imagem no grupo.");
}
async function copiarImagemGrupo() {
  const im = imagemGrupo || (await gerarImagemGrupo());
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": im.blob })]); toast("Imagem copiada. No grupo do WhatsApp, aperte Ctrl+V."); }
  catch { toast("Não deu para copiar a imagem. Use Baixar.", true); }
}
function voltarTextoGrupo() {
  $("#grupoImagemBox").hidden = true;
  $("#grupoTexto").hidden = false;
}

function abrirGrupo() {
  voltarTextoGrupo();
  grupoModo = "resumo";
  $$("[data-grupo-modo]").forEach((b) => b.classList.toggle("is-active", b.dataset.grupoModo === grupoModo));
  $("#grupoTexto").value = textoGrupo(grupoModo);
  $("#dlgGrupoTitle").textContent = `Enviar no grupo — ${nomeCiclo(ciclo)}`;
  $("#dlgGrupo").showModal();
}
