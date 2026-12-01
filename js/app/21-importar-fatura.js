// Importação da fatura do banco (CSV) com conferência do total.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Importar fatura (CSV exportado pelo app do banco)
// Reconhece Nubank (date,title,amount), Inter (Data;Lançamento;…;Valor)
// e a maioria dos formatos com colunas de data, descrição e valor.
// ==========================================================
let importacao = { linhas: [] };

/** Valor em qualquer formato: "1.234,56", "1,234.56", "R$ -12,30", "(45,00)" */
function valorFlex(s) {
  s = String(s ?? "").trim().replace(/R\$|\s/g, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith("-")) { neg = true; s = s.slice(1); }
  if (s.endsWith("-")) { neg = true; s = s.slice(0, -1); }
  const iv = s.lastIndexOf(","), ip = s.lastIndexOf(".");
  if (iv >= 0 && ip >= 0) s = iv > ip ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (iv >= 0) s = s.replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return isNaN(n) ? null : neg ? -n : n;
}

function dataFlex(s, anoRef) {
  s = String(s || "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/);
  if (!m) return "";
  let y = m[3] ? +m[3] : anoRef;
  if (y < 100) y += 2000;
  return `${y}-${pad(+m[2])}-${pad(+m[1])}`;
}

function dividirCsv(linha, sep) {
  const out = [];
  let cur = "", aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') { if (aspas && linha[i + 1] === '"') { cur += '"'; i++; } else aspas = !aspas; }
    else if (ch === sep && !aspas) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** Lê o CSV e devolve [{data, descricao, valor, k, n}] */
function lerFatura(txt) {
  const linhas = txt.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return [];
  const conta = (c) => (linhas[0].split(c).length - 1);
  const sep = [";", ",", "\t"].sort((a, b) => conta(b) - conta(a))[0];
  const rows = linhas.map((l) => dividirCsv(l, sep));
  // Cabeçalho: primeira linha com palavras de coluna conhecidas
  let hi = rows.findIndex((r) => r.some((c) => /^(data|date)/i.test(c)) && r.some((c) => /valor|amount|value/i.test(c)));
  let col = { d: -1, t: -1, v: -1, p: -1 };
  if (hi >= 0) {
    const h = rows[hi].map((c) => c.toLowerCase());
    col.d = h.findIndex((c) => /^(data|date)/.test(c));
    col.t = h.findIndex((c) => /descri|title|t[ií]tulo|estabelec|lan[çc]amento|hist[oó]rico|item|nome/.test(c));
    col.v = h.findIndex((c) => /^valor|amount|value/.test(c));
    if (col.v < 0) col.v = h.findIndex((c) => /valor/.test(c));
    col.p = h.findIndex((c) => /parcela/.test(c));
  } else {
    // Sem cabeçalho: descobre pelas colunas da primeira linha
    const r = rows[0];
    col.d = r.findIndex((c) => /^\d{1,4}[/.-]\d{1,2}/.test(c));
    col.v = r.map((c, i) => [i, c]).reverse().find(([i, c]) => i !== col.d && valorFlex(c) !== null && /\d/.test(c))?.[0] ?? -1;
    col.t = r.findIndex((c, i) => i !== col.d && i !== col.v && /[a-z]/i.test(c));
    hi = -1;
  }
  if (col.d < 0 || col.t < 0 || col.v < 0) throw new Error("Não reconheci as colunas do arquivo. Ele precisa ter data, descrição e valor.");
  const anoRef = +ciclo.slice(0, 4);
  let itens = rows.slice(hi + 1).map((r) => {
    let desc = (r[col.t] || "").replace(/\s+/g, " ").trim();
    const valor = valorFlex(r[col.v]);
    const data = dataFlex(r[col.d], anoRef);
    let k = 1, n = 1;
    const fonte = col.p >= 0 ? r[col.p] || "" : desc;
    const mp = fonte.match(/(?:parc(?:ela)?\.?\s*)?(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})(?!\d)/i);
    if (mp && +mp[2] >= 2 && +mp[2] <= 48 && +mp[1] >= 1 && +mp[1] <= +mp[2]) {
      k = +mp[1]; n = +mp[2];
      if (col.p < 0) desc = desc.replace(mp[0], "").replace(/\s*[-–]\s*$/, "").replace(/\s+/g, " ").trim();
    }
    return { data, descricao: desc, valor, k, n };
  }).filter((x) => x.descricao && x.valor !== null && x.valor !== 0 && x.data);
  // Pagamentos da fatura e saldos não são gastos
  itens = itens.filter((x) => !/pagamento (recebido|efetuado|de fatura)|pagto|saldo anterior|total da fatura|cr[eé]dito de pagamento/i.test(x.descricao));
  // Alguns bancos mostram compras como negativas: se a maioria é negativa, inverte
  if (itens.filter((x) => x.valor < 0).length > itens.length / 2) itens.forEach((x) => { x.valor = -x.valor; });
  return itens;
}

function abrirImportacao() {
  if (!D().pessoas.length) return toast("Primeiro informe seu nome ou carregue o exemplo.", true);
  const f = $("#formImportar");
  f.reset();
  importacao = { linhas: [] };
  opcoesCartao(f.cartaoId, filtros.cartao && filtros.cartao !== "sem" ? filtros.cartao : localStorage.getItem("cf_ultimo_cartao"), "Sem cartão");
  opcoesCiclo(f.ciclo, ciclo);
  $("#importarPrevia").innerHTML = "";
  $("#importarTotal").textContent = "";
  $("#btnImportar").disabled = true;
  $("#dlgImportar").showModal();
}

const chaveDesc = (d) => String(d).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 10);

function marcarDuplicados() {
  const f = $("#formImportar");
  const existentes = itensDoCiclo(f.ciclo.value).filter((i) => (i.cartaoId || "") === f.cartaoId.value);
  importacao.linhas.forEach((x) => {
    x.dup = existentes.some((i) => Math.abs(Math.abs(i.valor) - Math.abs(x.valor)) < 0.01 && chaveDesc(i.descricao) === chaveDesc(x.descricao));
    if (x.dup) x.ok = false;
  });
}

function opcoesQuem(selecionado) {
  const me = eu();
  const ops = [];
  if (me) ops.push([me.id, `Eu (${me.nome})`]);
  pessoasAtivas().filter((p) => !p.voce).forEach((p) => ops.push([p.id, p.nome]));
  if (moradores().length > 1) ops.push([moradores().map((p) => p.id).join(","), "Moradores da casa (÷" + moradores().length + ")"]);
  if (selecionado && !ops.some(([v]) => v === selecionado)) ops.push([selecionado, ids(selecionado).map(nomePessoa).join(" + ") + ` (÷${ids(selecionado).length})`]);
  return ops.map(([v, n]) => `<option value="${esc(v)}" ${v === selecionado ? "selected" : ""}>${esc(n)}</option>`).join("");
}

function desenharPrevia() {
  const L = importacao.linhas;
  const ok = L.filter((x) => x.ok);
  $("#btnImportar").disabled = !ok.length;
  $("#btnImportar").textContent = ok.length ? `Importar ${ok.length} ${ok.length === 1 ? "gasto" : "gastos"}` : "Importar";
  $("#importarTotal").innerHTML = ok.length ? `Total: <b class="num">${brl(soma(ok, (x) => x.valor))}</b>` : "";
  conferirComBanco();
  const dups = L.filter((x) => x.dup).length;
  $("#importarPrevia").innerHTML = !L.length ? "" : `
    <p class="note">${L.length} linhas lidas${dups ? ` · <b>${dups}</b> já estavam lançadas e foram desmarcadas` : ""}. Confira a categoria e quem paga; dá para mudar depois.</p>
    <div class="table-wrap importar-tabela"><table class="tabela-compacta">
      <thead><tr><th><input type="checkbox" id="impTodos" ${ok.length === L.length ? "checked" : ""} aria-label="Marcar todos" /></th><th>Data</th><th>Descrição</th><th>Categoria</th><th>Quem paga</th><th class="r">Valor</th></tr></thead>
      <tbody>${L.map((x, i) => `
        <tr class="${x.ok ? "" : "is-off"}" data-i="${i}">
          <td><input type="checkbox" data-imp="ok" ${x.ok ? "checked" : ""} aria-label="Importar ${esc(x.descricao)}" /></td>
          <td class="num">${dataCurta(x.data)}</td>
          <td>${esc(x.descricao)} ${x.n > 1 ? `<span class="tag">${x.k}/${x.n}</span>` : ""}${x.valor < 0 ? ` <span class="tag tag--credito">crédito</span>` : ""}${x.dup ? ` <span class="tag tag--casa">já lançado</span>` : ""}</td>
          <td><select data-imp="cat">${CATEGORIAS.map(([id, n, ic]) => `<option value="${id}" ${x.cat === id ? "selected" : ""}>${ic} ${n}</option>`).join("")}</select></td>
          <td><select data-imp="quem">${opcoesQuem(x.quem)}</select></td>
          <td class="r num ${x.valor < 0 ? "loss" : ""}">${brl(x.valor)}</td>
        </tr>`).join("")}</tbody>
    </table></div>`;
}

/** Compara a fatura (o que já está lançado + o que vai importar) com o total do app do banco */
function conferirComBanco() {
  const f = $("#formImportar");
  const el = $("#importarConferir");
  const banco = parseValor(f.totalBanco.value);
  if (!banco) { el.hidden = true; return; }
  const ja = soma(itensDoCiclo(f.ciclo.value).filter((i) => (i.cartaoId || "") === f.cartaoId.value), (i) => i.valor);
  const novos = soma(importacao.linhas.filter((x) => x.ok), (x) => x.valor);
  const sistema = r2(ja + novos);
  const dif = r2(banco - sistema);
  el.hidden = false;
  el.className = "note f--full " + (Math.abs(dif) < 0.01 ? "note--ok" : "note--warn");
  el.innerHTML = Math.abs(dif) < 0.01 ? `✅ Bate com o banco: ${brl(banco)}`
    : `O sistema soma <b>${brl(sistema)}</b> nesta fatura (${brl(ja)} já lançados + ${brl(novos)} desta importação) e o banco diz <b>${brl(banco)}</b>. ${dif > 0 ? `Faltam <b>${brl(dif)}</b> — pode ser IOF, anuidade, juros ou algum gasto não lançado.` : `Sobram <b>${brl(-dif)}</b> — veja se algo foi lançado duas vezes ou no cartão errado.`}`;
}

function ligarImportacao() {
  const f = $("#formImportar");
  f.totalBanco.addEventListener("input", conferirComBanco);
  f.arquivo.addEventListener("change", async () => {
    const arq = f.arquivo.files[0];
    if (!arq) return;
    let txt = await arq.text();
    if (txt.includes("�")) txt = new TextDecoder("iso-8859-1").decode(await arq.arrayBuffer()); // CSV antigo em Latin-1
    try {
      const itens = lerFatura(txt);
      if (!itens.length) throw new Error("Nenhum gasto encontrado no arquivo.");
      const me = eu();
      importacao.linhas = itens.map((x) => {
        const ult = [...D().lancamentos].reverse().find((l) => chaveDesc(l.descricao) === chaveDesc(x.descricao));
        return { ...x, ok: true, cat: ult ? ult.categoria : adivinharCategoria(x.descricao), quem: ult ? ult.participantes : me ? me.id : "" };
      });
      // Fatura: a do gasto à vista mais recente
      const avista = importacao.linhas.filter((x) => x.n === 1).map((x) => x.data).sort();
      const ultima = avista.length ? avista[avista.length - 1] : importacao.linhas.map((x) => x.data).sort().pop();
      if (ultima && f.cartaoId.value) opcoesCiclo(f.ciclo, cicloDaData(ultima, f.cartaoId.value));
      marcarDuplicados();
      desenharPrevia();
    } catch (e) {
      importacao.linhas = [];
      desenharPrevia();
      $("#importarPrevia").innerHTML = `<p class="note note--warn">${esc(e.message)}</p>`;
    }
  });
  f.cartaoId.addEventListener("change", () => { importacao.linhas.forEach((x) => { if (x.dup) x.ok = true; }); marcarDuplicados(); desenharPrevia(); });
  f.ciclo.addEventListener("change", () => { importacao.linhas.forEach((x) => { if (x.dup) x.ok = true; }); marcarDuplicados(); desenharPrevia(); });
  $("#importarPrevia").addEventListener("change", (e) => {
    if (e.target.id === "impTodos") { importacao.linhas.forEach((x) => { x.ok = e.target.checked; }); return desenharPrevia(); }
    const tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    const x = importacao.linhas[+tr.dataset.i];
    const campo = e.target.dataset.imp;
    if (campo === "ok") { x.ok = e.target.checked; desenharPrevia(); }
    if (campo === "cat") x.cat = e.target.value;
    if (campo === "quem") x.quem = e.target.value;
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = importacao.linhas.filter((x) => x.ok);
    if (!ok.length) return;
    const c = f.ciclo.value, kid = f.cartaoId.value;
    const novos = ok.map((x) => ({
      id: Store.uid(), ciclo: c, data: x.data, descricao: x.descricao, valor: x.valor, categoria: x.cat,
      participantes: x.quem, casa: false, parcelas: x.n, parcelaInicial: x.k, cartaoId: kid, forma: "", obs: "importado",
    }));
    if (kid) localStorage.setItem("cf_ultimo_cartao", kid);
    await tarefa(() => Store.anexar({ lancamentos: novos }), `${novos.length} gastos importados.`);
    $("#dlgImportar").close();
    ciclo = c;
    filtros.cartao = kid || "sem";
    location.hash = `#/lancamentos?c=${c}`;
    render();
  });
}
