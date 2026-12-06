// Utilidades, categorias, ciclos (meses de fatura), cartões, pessoas, cálculo do fechamento, avisos e confirmação.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const D = () => Store.dados;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const r2 = (v) => Math.round((v || 0) * 100) / 100;
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl = (v) => BRL.format(r2(v) || 0);
const soma = (arr, f = (x) => x) => arr.reduce((s, x) => s + (f(x) || 0), 0);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const iniciais = (nome) => String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function parseValor(s) {
  s = String(s ?? "").trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return isNaN(n) ? null : n;
}
const valorInput = (v) => (v === null || v === undefined || v === "" ? "" : Number(v).toFixed(2).replace(".", ","));
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const dataCurta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ---------- categorias e cores ----------
const CATEGORIAS = [
  ["casa", "Casa e contas", "🏠"], ["mercado", "Mercado", "🛒"], ["alimentacao", "Alimentação e lanches", "🍔"],
  ["transporte", "Transporte e veículo", "🚗"], ["saude", "Saúde e farmácia", "💊"], ["educacao", "Educação", "🎓"],
  ["assinaturas", "Assinaturas e streaming", "📺"], ["lazer", "Lazer", "🎉"], ["vestuario", "Roupas e beleza", "👕"],
  ["filhos", "Filhos", "🧸"], ["pets", "Pets", "🐾"], ["terceiros", "Compras para outras pessoas", "🤝"], ["outros", "Outros", "📦"],
];
const nomeCat = (id) => (CATEGORIAS.find((c) => c[0] === id) || [id, "Outros"])[1];
const iconeCat = (id) => (CATEGORIAS.find((c) => c[0] === id) || [0, 0, "📦"])[2];
// Palavras que indicam a categoria (quando a descrição ainda não foi usada antes)
const PALAVRAS_CAT = [
  ["mercado", /mercad|sodexo|supermerc|atacad|assa[ií]|carrefour|hortifr|padaria|a[çc]ougue/],
  ["assinaturas", /netflix|disney|hbo|\bmax\b|prime|youtube|spotify|deezer|claro|vivo|tim\b|starlink|game ?pass|paramount|globoplay|icloud|google one|claude|chatgpt/],
  ["transporte", /uber|\b99\b|[oô]nibus|gasolina|combust|posto|shell|ipiranga|pneu|moto|seguro|multa|estacion|ped[aá]gio|oficina|ipva|detran/],
  ["saude", /farm[aá]c|drogaria|droga|rem[eé]dio|m[eé]dic|consulta|exame|dentist|academia|creatina|pneumolog|hospital|laborat|raia|pacheco/],
  ["alimentacao", /lanche|a[çc]a[ií]|pastel|sorvete|ifood|restaur|pizza|salgad|chocolate|refrigerante|caf[eé]|burger|mcdonald|bk\b|padaria|bar\b|chimarr/],
  ["casa", /aluguel|\bluz\b|energia|[aá]gua\b|\bg[aá]s\b|internet|condom[ií]nio|enel|light|cedae|port[aã]o|material de constru|leroy/],
  ["pets", /ra[çc][aã]o|pet|veterin/],
  ["educacao", /faculdade|curso|escola|livro|udemy|mensalidade/],
  ["vestuario", /roupa|short|blusa|cal[çc]a|t[eê]nis|sapato|cabelo|sal[aã]o|shampo|desodorante|perfum|renner|riachuelo|c&a|shein|zara/],
  ["filhos", /fralda|carrinho|brinquedo|ber[çc]o|infantil|beb[eê]/],
];
function adivinharCategoria(desc) {
  const d = String(desc || "").toLowerCase().trim();
  if (!d) return "outros";
  const ult = [...D().lancamentos].reverse().find((l) => l.descricao.toLowerCase() === d);
  if (ult) return ult.categoria;
  const achou = PALAVRAS_CAT.find(([, re]) => re.test(d));
  if (achou) return achou[0];
  return categoriaAprendida(d) || "outros";
}
// Aprende com o histórico: palavras de gastos anteriores votam na categoria (ex.: "remédio" → Saúde)
const palavrasDe = (t) => String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
function categoriaAprendida(desc) {
  const ws = new Set(palavrasDe(desc));
  if (!ws.size) return null;
  const nomes = new Set(listaAcompanhar().flatMap(palavrasDe)); // "thomas" não diz a categoria
  const votos = new Map();
  for (const l of D().lancamentos) {
    if (!l.categoria || l.categoria === "outros") continue;
    for (const w of palavrasDe(l.descricao)) if (ws.has(w) && !nomes.has(w)) votos.set(l.categoria, (votos.get(l.categoria) || 0) + 1);
  }
  const melhor = [...votos.entries()].sort((a, b) => b[1] - a[1])[0];
  return melhor ? melhor[0] : null;
}
/** Nome acompanhado (ex.: Thomas Issac) citado na descrição — pelo primeiro nome. */
function paraPelaDescricao(desc) {
  const ws = new Set(palavrasDe(desc));
  return listaAcompanhar().find((n) => palavrasDe(n.split(" ")[0]).some((w) => ws.has(w))) || "";
}
const CORES = [["verde", "Verde"], ["azul", "Azul"], ["laranja", "Laranja"], ["amarelo", "Amarelo"], ["roxo", "Roxo"], ["rosa", "Rosa"], ["cinza", "Cinza"]];

/** Máscara de dinheiro: digitar 123456 mostra 1.234,56 (os dois últimos números são os centavos). */
function mascaraValor(inp) {
  const dig = String(inp.value).replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
  if (!dig) { inp.value = ""; return; }
  const c = dig.padStart(3, "0");
  const inteiro = c.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  inp.value = `${inteiro},${c.slice(-2)}`;
}

// ---------- ciclos (fechamentos) ----------
// Ciclo "AAAA-MM" = mês em que a fatura VENCE (é o mês em que você paga e cobra).
// Cada cartão fecha num dia: compras feitas a partir desse dia já vão para a fatura seguinte.
// Gastos sem cartão (Pix, dinheiro) e no cartão-benefício (Sodexo…) entram no próprio mês da compra.
function addCiclo(c, n) {
  let [y, m] = c.split("-").map(Number);
  m += n;
  y += Math.floor((m - 1) / 12);
  m = (((m - 1) % 12) + 12) % 12 + 1;
  return `${y}-${pad(m)}`;
}
function diffCiclos(a, b) {
  const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
const diasNoMes = (c) => { const [y, m] = c.split("-").map(Number); return new Date(y, m, 0).getDate(); };
/** Mês em que a fatura daquela compra fecha. */
function fechaDaData(iso, k) {
  const [y, m, d] = iso.split("-").map(Number);
  const c = `${y}-${pad(m)}`;
  return d >= Math.min(k.fechamento, diasNoMes(c)) ? addCiclo(c, 1) : c;
}
/** Mês (ciclo) em que a compra entra: o mês em que a fatura vence. */
function cicloDaData(iso, cartaoId) {
  const c = iso.slice(0, 7);
  const k = cartaoId ? cartao(cartaoId) : null;
  if (!k || k.tipo === "beneficio") return c;
  const fecha = fechaDaData(iso, k);
  return k.vencimento <= k.fechamento ? addCiclo(fecha, 1) : fecha;
}
/** Regra antiga (mês do fechamento, compra no dia do fechamento ficava na fatura do mês) — só para converter dados antigos. */
function cicloDaDataAntigo(iso, k) {
  const [y, m, d] = iso.split("-").map(Number);
  const c = `${y}-${pad(m)}`;
  return d > Math.min(k.fechamento, diasNoMes(c)) ? addCiclo(c, 1) : c;
}
const cicloHoje = () => hojeIso().slice(0, 7);
const nomeCiclo = (c) => { const [y, m] = c.split("-").map(Number); return `${cap(MESES[m - 1])} de ${y}`; };
const curtoCiclo = (c) => { const [y, m] = c.split("-").map(Number); return `${MESES_C[m - 1]}/${String(y).slice(2)}`; };
const mesNome = (c) => cap(MESES[+c.slice(5) - 1]);

// ---------- cartões ----------
const cartao = (id) => (id ? Store.get("cartoes", id) : null);
const cartoesAtivos = () => D().cartoes.filter((k) => k.ativo).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
const nomeCartao = (k) => (k ? k.nome + (k.titular && !k.nome.toLowerCase().includes(k.titular.toLowerCase()) ? ` (${k.titular})` : "") : "Sem cartão");
const ehBeneficio = (k) => !!k && k.tipo === "beneficio";
const cartoesCredito = () => cartoesAtivos().filter((k) => !ehBeneficio(k));
/** Data de vencimento da fatura do cartão no mês c (o ciclo já é o mês do vencimento). */
function vencimentoFatura(k, c) {
  return `${c}-${pad(Math.min(k.vencimento, diasNoMes(c)))}`;
}
/** Data em que fecha a fatura que vence no mês c. */
function fechamentoFatura(k, c) {
  const mf = k.vencimento <= k.fechamento ? addCiclo(c, -1) : c;
  return `${mf}-${pad(Math.min(k.fechamento, diasNoMes(mf)))}`;
}
const diasAte = (iso) => Math.round((new Date(iso + "T12:00") - new Date(hojeIso() + "T12:00")) / 86400000);
const faturaPaga = (k, c) => ids((Store.get("ciclos", c) || {}).faturasPagas).includes(k.id);

/**
 * Quanto do limite do cartão está usado: parcelas e gastos das faturas de agora em diante
 * que ainda não foram pagas (+ as fixas da fatura deste mês). Benefício: o que foi gasto no mês.
 */
function usoCartao(k) {
  const hoje = cicloHoje();
  if (ehBeneficio(k)) {
    const usado = r2(soma(itensDoCiclo(hoje).filter((i) => i.cartaoId === k.id), (i) => i.valor));
    const lim = k.saldoMensal || 0;
    return { usado, limite: lim, livre: r2(lim - usado), pct: lim > 0 ? Math.round((usado / lim) * 100) : null };
  }
  let usado = 0;
  for (const l of D().lancamentos) {
    if (l.cartaoId !== k.id || !l.ciclo) continue;
    for (let j = l.parcelaInicial; j <= l.parcelas; j++) {
      const c = addCiclo(l.ciclo, j - l.parcelaInicial);
      if (c >= hoje && !faturaPaga(k, c)) usado += l.valor;
    }
  }
  if (!faturaPaga(k, hoje)) usado += soma(itensDoCiclo(hoje).filter((i) => i.tipo === "fixa" && i.cartaoId === k.id), (i) => i.valor);
  usado = r2(usado);
  const lim = k.limite || 0;
  return { usado, limite: lim, livre: r2(lim - usado), pct: lim > 0 ? Math.round((usado / lim) * 100) : null };
}

/** Nomes cujos gastos eu acompanho (ex.: filho). Padrão: Thomas Issac. */
function listaAcompanhar() {
  const s = Store.ajustes.acompanhar;
  if (s === "-") return [];
  return s ? s.split(",").map((x) => x.trim()).filter(Boolean) : ["Thomas Issac"];
}

/**
 * Converte, uma vez, os gastos de cartão para a regra nova (mês do vencimento).
 * Só mexe em gastos com fatura deste mês em diante e que ainda estavam na fatura calculada pela regra antiga
 * (os meses que já passaram e foram cobrados ficam como estão).
 */
async function migrarRegraFatura() {
  if (Store.ajustes.regraFatura === "vencimento" || localStorage.getItem("cf_regra_fatura") === "vencimento") return;
  const hoje = cicloHoje();
  const mudar = [];
  for (const l of D().lancamentos) {
    const k = cartao(l.cartaoId);
    if (!k || ehBeneficio(k) || !l.data || !l.ciclo || l.ciclo < hoje) continue;
    const antigo = addCiclo(cicloDaDataAntigo(l.data, k), l.parcelaInicial - 1);
    if (l.ciclo !== antigo) continue; // escolhido à mão
    const novo = addCiclo(cicloDaData(l.data, k.id), l.parcelaInicial - 1);
    if (novo !== l.ciclo) mudar.push({ ...l, ciclo: novo });
  }
  try {
    const temAjustes = D().ajustes.length > 0;
    if (mudar.length || temAjustes) await Store.anexar({ lancamentos: mudar, ajustes: temAjustes ? [{ ...Store.ajustes, regraFatura: "vencimento" }] : [] });
    localStorage.setItem("cf_regra_fatura", "vencimento");
    if (mudar.length) toast(`${mudar.length} ${mudar.length === 1 ? "gasto de cartão passou" : "gastos de cartão passaram"} para o mês em que a fatura vence.`);
  } catch (e) { /* tenta de novo no próximo login */ }
}

// ---------- pessoas ----------
const pessoa = (id) => Store.get("pessoas", id);
// Ordem escolhida em Fechamento → "⇄ Organizar" (em empate, "você" primeiro)
const pessoasAtivas = () => D().pessoas.filter((p) => p.ativo).sort((a, b) => a.ordem - b.ordem || (b.voce - a.voce) || a.nome.localeCompare(b.nome));
const eu = () => D().pessoas.find((p) => p.voce) || null;
const moradores = () => pessoasAtivas().filter((p) => p.morador);
const ids = (csv) => String(csv || "").split(",").map((s) => s.trim()).filter(Boolean);
const nomePessoa = (id) => (pessoa(id) || { nome: "?" }).nome;

// ---------- cálculo do ciclo ----------
/** Novos valores de uma despesa fixa, em ordem: [{ mes: "AAAA-MM", valor }] */
function reajustesDe(f) {
  return ids(f.reajustes)
    .map((x) => { const [mes, v] = x.split(":"); return { mes, valor: Number(v) }; })
    .filter((x) => /^\d{4}-\d{2}$/.test(x.mes) && x.valor > 0)
    .sort((a, b) => a.mes.localeCompare(b.mes));
}
/** Valor da despesa fixa no mês c: o último reajuste que já valia, ou o valor original */
function valorFixaEm(f, c) {
  let v = f.valor;
  for (const r of reajustesDe(f)) if (r.mes <= c) v = r.valor;
  return v;
}

/** Todos os gastos que caem no ciclo: lançamentos (com parcelas) + despesas fixas. */
function itensDoCiclo(c) {
  const out = [];
  for (const l of D().lancamentos) {
    if (!l.ciclo) continue;
    const off = diffCiclos(l.ciclo, c);
    const k = l.parcelaInicial + off;
    if (off < 0 || k > l.parcelas) continue;
    out.push({
      tipo: "lanc", id: l.id, ref: l, descricao: l.descricao, valor: l.valor, categoria: l.categoria,
      participantes: ids(l.participantes), casa: l.casa, data: off === 0 ? l.data : "", forma: l.forma, cartaoId: l.cartaoId,
      parcela: l.parcelas > 1 ? `${k}/${l.parcelas}` : "", ultima: l.parcelas > 1 && k === l.parcelas,
      faltam: l.parcelas - k, para: l.para,
    });
  }
  for (const f of D().fixas) {
    if (!f.ativo || !f.inicio || f.inicio > c || (f.fim && c > f.fim) || ids(f.pulos).includes(c)) continue;
    out.push({ tipo: "fixa", id: f.id, ref: f, descricao: f.descricao, valor: valorFixaEm(f, c), categoria: f.categoria,
      participantes: ids(f.participantes), casa: f.casa, data: "", forma: "", parcela: "", cartaoId: f.cartaoId, faltam: 0, para: f.para });
  }
  const me = eu();
  out.forEach((it) => {
    it.ids = it.participantes.filter((id) => pessoa(id));
    if (!it.ids.length && me) it.ids = [me.id];
    it.parte = it.valor / (it.ids.length || 1);
  });
  return out.sort((a, b) => (b.casa - a.casa) || (a.tipo === "fixa") - (b.tipo === "fixa") || (a.data || "9").localeCompare(b.data || "9") || a.descricao.localeCompare(b.descricao));
}

function resumo(c) {
  const itens = itensDoCiclo(c);
  const pp = new Map();
  const get = (id) => {
    if (!pp.has(id)) pp.set(id, { id, pessoa: pessoa(id), itens: [], total: 0, pago: 0, pagamentos: [] });
    return pp.get(id);
  };
  pessoasAtivas().forEach((p) => get(p.id));
  for (const it of itens) it.ids.forEach((id) => { const r = get(id); r.itens.push(it); r.total += it.parte; });
  for (const g of D().pagamentos) if (g.ciclo === c) { const r = get(g.pessoaId); r.pago += g.valor; r.pagamentos.push(g); }
  for (const r of pp.values()) { r.total = r2(r.total); r.pago = r2(r.pago); r.falta = r2(r.total - r.pago); }
  const lista = [...pp.values()].filter((r) => r.pessoa);
  const outros = lista.filter((r) => !r.pessoa.voce);
  const me = eu();
  // Total de cada fatura (valor cheio, não a parte de cada um)
  const faturas = new Map();
  for (const it of itens) { const k = it.cartaoId && cartao(it.cartaoId) ? it.cartaoId : ""; faturas.set(k, r2((faturas.get(k) || 0) + it.valor)); }
  return {
    c, itens, lista, pp, faturas,
    total: r2(soma(itens, (i) => i.valor)),
    minha: me && pp.get(me.id) ? pp.get(me.id).total : 0,
    aReceber: r2(soma(outros, (r) => Math.max(r.falta, 0))),
    recebido: r2(soma(outros, (r) => r.pago)),
  };
}

function statusPessoa(r, c) {
  if (r.pessoa && r.pessoa.voce) return { cls: "badge--off", txt: "Você" };
  if (r.total <= 0.004 && r.pago <= 0) return { cls: "badge--off", txt: "Sem gastos" };
  if (r.falta <= 0.009) return { cls: "badge--ok", txt: "Pago" };
  if (r.pago > 0) return { cls: "badge--warn", txt: "Parcial" };
  if (c < cicloHoje()) return { cls: "badge--late", txt: "Atrasado" };
  return { cls: "badge--warn", txt: "Em aberto" };
}

// ---------- estado da interface ----------
let ciclo = null;
const filtros = { busca: "", pessoa: "", categoria: "", tipo: "", cartao: "" };
let privado = localStorage.getItem("cf_privado") === "1";
let histModo = "total";

// ---------- toasts, loading, confirmação ----------
function toast(msg, erro = false) {
  const t = document.createElement("div");
  t.className = "toast" + (erro ? " toast--error" : "");
  t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), erro ? 6000 : 3200);
}
let carregando = 0;
function loading(on) { carregando += on ? 1 : -1; $("#loading").hidden = carregando <= 0; }
async function tarefa(fn, ok) {
  loading(true);
  try { const r = await fn(); if (ok) toast(ok); return r; }
  catch (e) {
    if (e && e.code === "AUTH") { mostrarAuth(e.message); return; }
    toast(e.message || String(e), true);
    throw e;
  } finally { loading(false); }
}
function confirmar(titulo, texto, botao = "Excluir") {
  const dlg = $("#dlgConfirm");
  $("#confirmTitle").textContent = titulo;
  $("#confirmText").textContent = texto;
  $("#confirmOk").textContent = botao;
  dlg.returnValue = "";
  dlg.showModal();
  return new Promise((res) => dlg.addEventListener("close", () => res(dlg.returnValue === "ok"), { once: true }));
}
