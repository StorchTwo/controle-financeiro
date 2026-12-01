// Importação de planilha Excel/CSV para o Ano.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Importar planilha Excel para o Ano
// ==========================================================
let impAno = { abas: [], linhas: [] };
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const MES_RE = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MES_NOMES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "Janeiro", "JAN", "jan/25", "Março" → índice do mês (0–11); outro texto → -1 */
const mesDaCelula = (v) => {
  if (typeof v !== "string") return -1;
  const t = semAcento(v);
  if (t.length < 3) return -1;
  return MES_NOMES.findIndex((n, i) => t === MES_RE[i] || n.startsWith(t) || t.startsWith(n) || new RegExp(`^${MES_RE[i]}[^a-z]`).test(t));
};
const numCelula = (v) => (typeof v === "number" ? v : valorFlex(String(v ?? "").replace(/^-$/, "")));

/** Entende uma planilha "uma linha por item, uma coluna por mês" */
function interpretarAba(linhas) {
  // 1. Cabeçalho: a linha com mais nomes de mês
  let hi = -1, cols = null;
  linhas.forEach((l, r) => {
    const mapa = new Map();
    (l || []).forEach((v, c) => { const i = mesDaCelula(v); if (i >= 0 && !mapa.has(i)) mapa.set(i, c); });
    if (mapa.size >= 6 && (!cols || mapa.size > cols.size)) { hi = r; cols = mapa; }
  });
  if (hi < 0) throw new Error("Não encontrei uma linha com os meses (Janeiro, Fevereiro…). A planilha precisa ter uma coluna por mês.");
  const primeiraCol = Math.min(...cols.values());
  // 2. Coluna dos nomes: a coluna antes dos meses com mais textos
  let nomeCol = 0, melhor = -1;
  for (let c = 0; c < primeiraCol; c++) {
    const n = linhas.slice(hi + 1).filter((l) => l && typeof l[c] === "string" && /[a-z]/i.test(l[c])).length;
    if (n > melhor) { melhor = n; nomeCol = c; }
  }
  // 3. Linhas: seção atual pelos títulos (receitas / fixas / variáveis)
  let secao = "receita";
  const out = [];
  for (const l of linhas.slice(hi + 1)) {
    if (!l || !l.length) continue;
    const texto = semAcento(l.filter((x) => typeof x === "string").join(" "));
    const valores = Array.from({ length: 12 }, (_, i) => { const c = cols.get(i); const v = c === undefined ? null : numCelula(l[c]); return v ? r2(v) : null; });
    const temValor = valores.some((v) => v);
    if (!temValor) {
      if (/receit|entrada/.test(texto)) secao = "receita";
      else if (/vari[aá]ve|cart[aã]o|cartoes/.test(texto)) secao = "variavel";
      else if (/fix/.test(texto)) secao = "fixa";
      continue;
    }
    const nome = String(l[nomeCol] ?? "").trim();
    const n = semAcento(nome);
    if (!nome || /^(total|balanc|acumul|saldo|resultado|soma)/.test(n) || /^(receita|fixo|variavel)s?$/.test(n)) continue;
    out.push({ nome, tipo: secao, valores, ok: true });
  }
  if (!out.length) throw new Error("Não encontrei linhas com valores embaixo dos meses.");
  return out;
}

function abrirImportarAno() {
  const f = $("#formImportarAno");
  f.reset();
  impAno = { abas: [], linhas: [] };
  const agora = new Date().getFullYear();
  f.ano.innerHTML = Array.from({ length: 12 }, (_, i) => agora - 9 + i).map((a) => `<option value="${a}">${a}</option>`).join("");
  f.ano.value = String(ano);
  $("#importarAnoAbaCampo").hidden = true;
  $("#importarAnoPrevia").innerHTML = "";
  $("#importarAnoTotal").textContent = "";
  $("#btnImportarAno").disabled = true;
  $("#dlgImportarAno").showModal();
}

function desenharImpAno() {
  const L = impAno.linhas;
  const ok = L.filter((x) => x.ok);
  $("#btnImportarAno").disabled = !ok.length;
  $("#btnImportarAno").textContent = ok.length ? `Importar ${ok.length} linhas` : "Importar";
  const existe = (x) => D().linhas.find((l) => l.tipo === x.tipo && semAcento(l.nome) === semAcento(x.nome));
  $("#importarAnoTotal").innerHTML = ok.length ? `Receitas <b class="num">${brl(soma(ok.filter((x) => x.tipo === "receita"), (x) => soma(x.valores)))}</b> · Saídas <b class="num">${brl(soma(ok.filter((x) => x.tipo !== "receita"), (x) => soma(x.valores)))}</b>` : "";
  $("#importarAnoPrevia").innerHTML = `
    <p class="note">${L.length} linhas encontradas. Confira a seção de cada uma — linhas com o mesmo nome de uma que já existe no Ano são juntadas a ela.</p>
    <div class="table-wrap importar-tabela"><table class="tabela-compacta">
      <thead><tr><th></th><th>Linha</th><th>Seção</th>${MESES_C.map((m) => `<th class="r">${m}</th>`).join("")}<th class="r">Total</th></tr></thead>
      <tbody>${L.map((x, i) => `<tr class="${x.ok ? "" : "is-off"}" data-i="${i}">
        <td><input type="checkbox" data-ia="ok" ${x.ok ? "checked" : ""} aria-label="Importar ${esc(x.nome)}" /></td>
        <td>${esc(x.nome)}${existe(x) ? ` <span class="tag">já existe</span>` : ""}</td>
        <td><select data-ia="tipo">${SECOES.map(([t, n]) => `<option value="${t}" ${x.tipo === t ? "selected" : ""}>${n.replace(/^(Entrada|Saída): /, "")}</option>`).join("")}</select></td>
        ${x.valores.map((v) => `<td class="r num">${fmtN(v)}</td>`).join("")}<td class="r num"><b>${fmtN(soma(x.valores))}</b></td></tr>`).join("")}</tbody>
    </table></div>`;
}

function lerAbaImpAno() {
  const f = $("#formImportarAno");
  const aba = impAno.abas[+f.aba.value || 0];
  try { impAno.linhas = interpretarAba(aba.linhas); desenharImpAno(); }
  catch (e) { impAno.linhas = []; $("#btnImportarAno").disabled = true; $("#importarAnoPrevia").innerHTML = `<p class="note note--warn">${esc(e.message)}</p>`; }
}

function ligarImportarAno() {
  const f = $("#formImportarAno");
  f.arquivo.addEventListener("change", async () => {
    const arq = f.arquivo.files[0];
    if (!arq) return;
    try {
      impAno.abas = (await LerPlanilha.ler(arq)).abas;
      f.aba.innerHTML = impAno.abas.map((a, i) => `<option value="${i}">${esc(a.nome)}</option>`).join("");
      $("#importarAnoAbaCampo").hidden = impAno.abas.length < 2;
      // Escolhe a aba que tem meses no cabeçalho
      const boa = impAno.abas.findIndex((a) => { try { interpretarAba(a.linhas); return true; } catch { return false; } });
      f.aba.value = String(Math.max(0, boa));
      lerAbaImpAno();
    } catch (e) {
      $("#importarAnoPrevia").innerHTML = `<p class="note note--warn">${esc(e.message)}</p>`;
    }
  });
  f.aba.addEventListener("change", lerAbaImpAno);
  $("#importarAnoPrevia").addEventListener("change", (e) => {
    const tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    const x = impAno.linhas[+tr.dataset.i];
    if (e.target.dataset.ia === "ok") x.ok = e.target.checked;
    if (e.target.dataset.ia === "tipo") x.tipo = e.target.value;
    desenharImpAno();
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const a = +f.ano.value;
    const meses = mesesDoAno(a);
    const linhasNovas = [], valores = [];
    const ordemBase = { receita: 0, fixa: 0, variavel: 0 };
    SECOES.forEach(([t]) => { ordemBase[t] = Math.max(0, ...D().linhas.filter((l) => l.tipo === t).map((l) => l.ordem)); });
    for (const x of impAno.linhas.filter((y) => y.ok)) {
      let l = D().linhas.concat(linhasNovas).find((y) => y.tipo === x.tipo && semAcento(y.nome) === semAcento(x.nome));
      if (!l) { l = { id: Store.uid(), tipo: x.tipo, nome: x.nome, detalhe: "", cor: "", origem: "", ativo: true, ordem: ++ordemBase[x.tipo] }; linhasNovas.push(l); }
      x.valores.forEach((v, i) => {
        if (!v) return;
        const id = `${l.id}_${meses[i]}`;
        if (!f.substituir.checked && Store.get("valores", id)) return;
        valores.push({ id, linhaId: l.id, mes: meses[i], valor: v });
      });
    }
    await tarefa(() => Store.anexar({ linhas: linhasNovas, valores }), `${valores.length} valores importados em ${a}.`);
    $("#dlgImportarAno").close();
    ano = a;
    location.hash = `#/ano?a=${a}`;
    render();
  });
}
