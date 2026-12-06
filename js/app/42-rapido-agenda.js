// Lançamento rápido (escrever "mercado 271,11 nubank" ou colar a notificação do banco),
// "Lançar de novo" um gasto e a Agenda de vencimentos.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Lançamento rápido
// ==========================================================
const PARADAS = new Set(["no", "na", "em", "de", "do", "da", "com", "pelo", "pela", "o", "a", "e", "r$", "rs", "reais", "real", "cartao", "credito", "compra", "aprovada", "aprovado", "valor", "parcelado", "parcelada", "vista", "por"]);
const SEM_CARTAO = /^(pix|dinheiro|debito|especie)$/;

const isoDe = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const somarDias = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return isoDe(d); };

/** Lê um texto livre e devolve { descricao, valor (por parcela), total, parcelas, data, cartaoId (null = não disse), para } */
function interpretarRapido(texto) {
  const orig = String(texto || "").replace(/\s+/g, " ").trim();
  const out = { descricao: "", valor: null, total: null, parcelas: 1, data: null, cartaoId: null, para: "" };
  if (!orig) return out;
  let porParcela = false;

  // Notificação de banco: "Compra aprovada ... R$ 45,90 em PADARIA X ..."
  const notif = orig.match(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\s+(?:em|no|na|para)\s+(.+?)(?=\s+(?:em|no dia|dia|às|as|com o|no cart[aã]o)\b|\s+\d{1,2}\/\d{1,2}|[.;!]|$)/i);

  const tokens = orig.split(" ");
  const chaves = tokens.map((t) => chaveNome(t).replace(/[^\p{L}\p{N},./$]/gu, ""));
  const usado = tokens.map(() => false);

  // Parcelas: "3x", "3 x", "em 3 vezes", "10x de 45,90"
  for (let i = 0; i < chaves.length; i++) {
    let m = chaves[i].match(/^(\d{1,2})x$/);
    let fim = i;
    if (!m && /^\d{1,2}$/.test(chaves[i]) && /^(x|vezes|parcelas)$/.test(chaves[i + 1] || "")) { m = [0, chaves[i]]; fim = i + 1; }
    if (m && +m[1] >= 2 && +m[1] <= 48) {
      out.parcelas = +m[1];
      for (let j = i; j <= fim; j++) usado[j] = true;
      if (chaves[i - 1] === "em") usado[i - 1] = true;
      if (chaves[fim + 1] === "de") { usado[fim + 1] = true; porParcela = true; }
      break;
    }
  }
  // Data: 12/01, 12/01/2027, hoje, ontem, anteontem
  const hoje = hojeIso();
  for (let i = 0; i < chaves.length; i++) {
    const k = chaves[i];
    const m = k.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
      let a = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +hoje.slice(0, 4);
      // Sem ano e mais de 6 meses atrás (ex.: "12/01" digitado em dezembro) = ano que vem
      if (!m[3] && diasAte(`${a}-${pad(+m[2])}-${pad(+m[1])}`) < -180) a++;
      out.data = `${a}-${pad(+m[2])}-${pad(+m[1])}`; usado[i] = true; break;
    }
    if (k === "hoje") { out.data = hoje; usado[i] = true; break; }
    if (k === "ontem") { out.data = somarDias(hoje, -1); usado[i] = true; break; }
    if (k === "anteontem") { out.data = somarDias(hoje, -2); usado[i] = true; break; }
  }
  // Cartão pelo nome (o nome mais longo que aparecer) ou "pix/dinheiro/débito"
  const cartoes = cartoesAtivos().map((k) => ({ k, ws: chaveNome(k.nome).split(/\s+/).filter(Boolean) })).sort((a, b) => b.ws.join(" ").length - a.ws.join(" ").length);
  achouCartao: for (const { k, ws } of cartoes) {
    for (let i = 0; i < chaves.length; i++) {
      if (ws.every((w, j) => (chaves[i + j] || "").replace(/[.,]/g, "") === w)) { out.cartaoId = k.id; ws.forEach((_, j) => { usado[i + j] = true; }); break achouCartao; }
    }
  }
  if (!out.cartaoId) chaves.forEach((k, i) => { if (SEM_CARTAO.test(k.replace(/[.,]/g, ""))) { out.cartaoId = ""; usado[i] = true; } });
  // Valor: "271,11", "R$ 45,90", "1.234,56", "300", "45.90"
  if (notif) out.valor = parseValor(notif[1]);
  for (let i = 0; i < chaves.length; i++) {
    if (usado[i]) continue;
    let k = chaves[i].replace(/^r\$/, "").replace(/[.,]$/, "");
    if (!k || /\//.test(k)) continue;
    if (/^\d+\.\d{2}$/.test(k)) k = k.replace(".", ",");
    if (/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(k)) {
      if (out.valor === null) out.valor = parseValor(k);
      usado[i] = true;
      if (chaves[i - 1] === "r$") usado[i - 1] = true;
      if (out.valor !== null) break;
    }
  }
  // Descrição: o lugar da notificação ou o que sobrou do texto
  let desc = notif ? notif[2] : tokens.filter((_, i) => !usado[i]).join(" ");
  let ws = desc.split(" ").filter(Boolean);
  while (ws.length && PARADAS.has(chaveNome(ws[0]).replace(/[.,:]/g, ""))) ws.shift();
  while (ws.length && PARADAS.has(chaveNome(ws[ws.length - 1]).replace(/[.,:]/g, ""))) ws.pop();
  desc = ws.join(" ").replace(/[.,;:]+$/, "").trim();
  if (desc === desc.toUpperCase()) desc = desc.toLowerCase(); // notificação vem em MAIÚSCULAS
  out.descricao = desc ? desc[0].toUpperCase() + desc.slice(1) : "";
  out.para = paraPelaDescricao(orig);
  // "300 3x" = total de 300 em 3 parcelas; "3x de 100" = cada parcela é 100
  if (out.valor !== null) {
    out.total = porParcela ? r2(out.valor * out.parcelas) : out.valor;
    out.valor = porParcela ? out.valor : r2(out.valor / out.parcelas);
  }
  return out;
}

function abrirRapido() {
  $("#formRapido").reset();
  desenharRapido();
  $("#dlgRapido").showModal();
  setTimeout(() => $("#rapidoTexto").focus(), 50);
}

function desenharRapido() {
  const r = interpretarRapido($("#rapidoTexto").value);
  const k = r.cartaoId ? cartao(r.cartaoId) : null;
  const chips = [];
  if (r.descricao) chips.push(`📝 <b>${esc(r.descricao)}</b>`);
  if (r.valor !== null) chips.push(r.parcelas > 1 ? `💰 <b>${r.parcelas}× de ${brl(r.valor)}</b> (${brl(r.total)})` : `💰 <b>${brl(r.valor)}</b>`);
  chips.push(r.cartaoId === null ? `💳 <span class="muted">último cartão usado</span>` : k ? `💳 <b>${esc(k.nome)}</b>` : "💵 <b>sem cartão</b>");
  chips.push(`📅 <b>${r.data ? dataBr(r.data) : "hoje"}</b>`);
  if (r.para) chips.push(`👶 <b>${esc(r.para)}</b>`);
  $("#rapidoPrevia").innerHTML = $("#rapidoTexto").value.trim() ? chips.map((c) => `<span class="rapido-chip">${c}</span>`).join("") : "";
}

function continuarRapido(e) {
  e.preventDefault();
  const r = interpretarRapido($("#rapidoTexto").value);
  if (!r.descricao && r.valor === null) return toast("Escreva o gasto. Ex.: mercado 271,11 nubank", true);
  $("#dlgRapido").close();
  const extra = { descricao: r.descricao, parcelas: r.parcelas, data: r.data || hojeIso() };
  if (r.valor !== null) extra.valor = r.valor;
  if (r.cartaoId !== null) extra.cartaoId = r.cartaoId;
  if (r.para) extra.para = r.para;
  abrirLanc(null, extra);
  const f = $("#formLanc");
  f.categoria.value = adivinharCategoria(r.descricao);
  if (r.para && f.categoria.value === "outros") f.categoria.value = "filhos";
  resumoLanc();
  setTimeout(() => (r.valor === null ? f.valor : f.descricao).focus(), 60);
}

async function colarRapido() {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { $("#rapidoTexto").value = t; desenharRapido(); }
  } catch { toast("Não deu para ler a área de transferência. Segure no campo e escolha Colar.", true); }
}

// ==========================================================
// Lançar de novo (copia um gasto, com a data de hoje)
// ==========================================================
function repetirLanc() {
  const f = $("#formLanc");
  const l = Store.get("lancamentos", f.id.value);
  if (!l) return;
  $("#dlgLanc").close();
  abrirLanc(null, { descricao: l.descricao, valor: Math.abs(l.valor), categoria: l.categoria, participantes: l.participantes, casa: l.casa, parcelas: l.parcelas, cartaoId: l.cartaoId, para: l.para, obs: l.obs, data: hojeIso() });
  toast("Copiado. Confira o valor e salve.");
}

// ==========================================================
// Agenda: o que vence nos próximos dias
// ==========================================================
function eventosAgenda(dias = 60) {
  const hoje = hojeIso(), lim = somarDias(hoje, dias), antes = somarDias(hoje, -31);
  const ev = [];
  const base = cicloHoje();
  // Aviso de "fecha a fatura" só para os cartões que você usou nos últimos 3 meses (e no próximo mês e meio)
  const usados = new Set(D().lancamentos.filter((l) => l.cartaoId && l.ciclo >= addCiclo(base, -3)).map((l) => l.cartaoId));
  const limDica = somarDias(hoje, 45);
  for (let n = -1; n <= 3; n++) {
    const c = addCiclo(base, n);
    const R = resumo(c);
    for (const k of cartoesCredito()) {
      const v = R.faturas.get(k.id) || 0;
      const venc = vencimentoFatura(k, c);
      const paga = faturaPaga(k, c);
      if (v > 0 && venc <= lim && (venc >= hoje || (!paga && venc >= antes))) ev.push({ data: venc, ic: "💳", txt: `Fatura do <b>${esc(nomeCartao(k))}</b> vence`, v, paga, atrasado: !paga && venc < hoje, acao: { k, c }, cor: k.cor });
      const fecha = fechamentoFatura(k, c);
      if (usados.has(k.id) && fecha >= hoje && fecha <= limDica) ev.push({ data: fecha, ic: "✂️", txt: `<b>${esc(k.nome)}</b> fecha a fatura de ${MESES[+c.slice(5) - 1]}. Compras a partir deste dia só vencem em ${curtoCiclo(addCiclo(c, 1))}`, dica: true, cor: k.cor });
    }
    // Dia de cobrar o fechamento do mês
    const dia = Store.ajustes.diaFechamento || 0;
    if (dia && R.aReceber > 0.009) {
      const d = `${c}-${pad(Math.min(dia, diasNoMes(c)))}`;
      if (d <= lim && d >= antes) ev.push({ data: d, ic: "📥", txt: `Cobrar o fechamento de <a class="inline-link" href="#/fechamento?c=${c}">${MESES[+c.slice(5) - 1]}</a> (falta receber)`, v: R.aReceber, atrasado: d < hoje });
    }
  }
  for (const x of D().emprestimos.map(infoEmprestimo)) {
    if (x.quitado || !x.e.prevista || x.e.prevista > lim) continue;
    ev.push({ data: x.e.prevista, ic: "🤝", txt: `<b>${esc(x.e.nome)}</b> combinou devolver o empréstimo`, v: x.falta, atrasado: x.atrasado, link: "#/emprestimos" });
  }
  return ev.sort((a, b) => a.data.localeCompare(b.data) || (a.dica ? 1 : 0) - (b.dica ? 1 : 0));
}

function telaAgenda() {
  topo(`<a href="#/inicio">‹ Início</a> · Faturas, cobranças e devoluções dos próximos 60 dias`, "📅 Agenda", `
    <button type="button" class="btn btn--ghost" data-action="agenda-ics" title="Baixa um arquivo para colocar os vencimentos na agenda do celular">⬇ Agenda do celular</button>`);
  const ev = eventosAgenda();
  const hoje = hojeIso();
  const atrasados = ev.filter((e) => e.atrasado);
  const proximos7 = ev.filter((e) => !e.atrasado && !e.paga && e.v && diasAte(e.data) <= 7);
  const grupos = new Map();
  ev.forEach((e) => { if (!grupos.has(e.data)) grupos.set(e.data, []); grupos.get(e.data).push(e); });
  const quando = (d) => { const n = diasAte(d); return n === 0 ? "Hoje" : n === 1 ? "Amanhã" : n === -1 ? "Ontem" : n < 0 ? `Há ${-n} dias` : `Em ${n} dias`; };
  const semana = (d) => new Date(d + "T12:00").toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi ${atrasados.length ? "kpi--alerta" : ""}"><span>Atrasados</span><b class="num">${brl(soma(atrasados, (e) => e.v || 0))}</b><small>${atrasados.length ? `${atrasados.length} ${atrasados.length === 1 ? "item" : "itens"}` : "nada atrasado 🎉"}</small></div>
      <div class="card kpi"><span>Próximos 7 dias</span><b class="num">${brl(soma(proximos7, (e) => e.v || 0))}</b><small>${proximos7.length} vencimentos</small></div>
      <div class="card kpi"><span>Faturas em aberto</span><b class="num">${brl(soma(ev.filter((e) => e.acao && !e.paga), (e) => e.v))}</b><small>nos próximos 60 dias</small></div>
    </section>
    <div class="card">
      ${ev.length ? `<ol class="agenda">${[...grupos.entries()].map(([d, itens]) => `
        <li class="agenda__dia ${d === hoje ? "is-hoje" : ""} ${d < hoje ? "is-passado" : ""}">
          <div class="agenda__data"><b>${dataCurta(d)}</b><small>${quando(d)} · ${semana(d)}</small></div>
          <ul class="agenda__itens">${itens.map((e) => `
            <li class="agenda__item ${e.paga ? "is-ok" : ""} ${e.atrasado ? "is-atrasado" : ""} ${e.dica ? "is-dica" : ""}" ${e.cor ? `style="--k:${e.cor}"` : ""}>
              <span class="agenda__ic">${e.ic}</span>
              <span class="grow">${e.link ? `<a href="${e.link}">${e.txt}</a>` : e.txt}${e.paga ? ` <span class="badge badge--ok">paga ✓</span>` : e.atrasado ? ` <span class="badge badge--late">atrasado</span>` : ""}</span>
              ${e.v ? `<b class="num">${brl(e.v)}</b>` : ""}
              ${e.acao ? `<button type="button" class="btn btn--ghost btn--sm" data-action="fatura-paga" data-id="${e.acao.k.id}" data-c="${e.acao.c}">${e.paga ? "Desfazer" : "Paguei"}</button>` : ""}
            </li>`).join("")}</ul>
        </li>`).join("")}</ol>`
      : `<div class="empty"><div class="empty__icon">📅</div><h3>Nada para os próximos 60 dias</h3><p>Cadastre seus cartões em <a class="inline-link" href="#/ajustes">Ajustes</a> e lance os gastos para ver aqui os vencimentos.</p></div>`}
    </div>
    <p class="hint">✂️ = dia em que o cartão fecha a fatura: comprar a partir dele dá quase um mês a mais para pagar.</p>`;
}

/** Arquivo .ics com os vencimentos (abre na agenda do celular/Google Agenda) */
function baixarAgendaIcs() {
  const ev = eventosAgenda(90).filter((e) => !e.paga && e.data >= hojeIso());
  const limpa = (h) => String(h).replace(/<[^>]+>/g, "").replace(/[,;\\]/g, (c) => "\\" + c);
  const dt = (iso) => iso.replace(/-/g, "");
  const agora = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Controle Financeiro//PT-BR", "CALSCALE:GREGORIAN"];
  ev.forEach((e, i) => {
    linhas.push("BEGIN:VEVENT", `UID:cf-${dt(e.data)}-${i}-${chaveNome(limpa(e.txt)).replace(/[^a-z0-9]/g, "").slice(0, 20)}@controle-financeiro`, `DTSTAMP:${agora}`,
      `DTSTART;VALUE=DATE:${dt(e.data)}`, `DTEND;VALUE=DATE:${dt(somarDias(e.data, 1))}`, `SUMMARY:${e.ic} ${limpa(e.txt)}${e.v ? ` — ${limpa(brl(e.v))}` : ""}`);
    if (!e.dica) linhas.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Vence amanhã", "END:VALARM");
    linhas.push("END:VEVENT");
  });
  linhas.push("END:VCALENDAR");
  baixar(`vencimentos-${hojeIso()}.ics`, linhas.join("\r\n"), "text/calendar;charset=utf-8");
  toast(`${ev.length} lembretes no arquivo. Abra no celular para colocar na agenda.`);
}
