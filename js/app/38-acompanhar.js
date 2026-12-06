// Acompanhar gastos de alguém (ex.: o filho): soma mês a mês e no ano tudo o que foi marcado para aquele nome.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

const ehDe = (i, nome) => (i.para || "").toLowerCase() === nome.toLowerCase();

/** Gastos de um nome em cada mês do ano a (parcelas e fixas entram em cada mês em que caem) */
function gastosDe(nome, a) {
  const me = eu();
  return mesesDoAno(a).map((c) => {
    const itens = itensDoCiclo(c).filter((i) => ehDe(i, nome));
    return { c, itens, total: r2(soma(itens, (i) => i.valor)), minha: r2(soma(itens.filter((i) => me && i.ids.includes(me.id)), (i) => i.parte)) };
  });
}

function telaAcompanhar() {
  const q = new URLSearchParams((location.hash.split("?")[1]) || "");
  const nomes = listaAcompanhar();
  const nome = q.get("n") || nomes[0] || "";
  if (!nome) {
    topo("Acompanhar gastos", "Gastos de alguém");
    $("#view").innerHTML = `<div class="card"><div class="empty"><div class="empty__icon">👶</div><h3>Ninguém para acompanhar</h3><p>Em <a class="inline-link" href="#/ajustes">Ajustes</a>, diga de quem quer acompanhar os gastos (ex.: seu filho).</p></div></div>`;
    return;
  }
  const a = ano;
  const meses = gastosDe(nome, a);
  const total = r2(soma(meses, (m) => m.total));
  const comGasto = meses.filter((m) => m.total !== 0);
  const hoje = cicloHoje();
  const atual = meses.find((m) => m.c === hoje);
  const porCat = new Map();
  meses.forEach((m) => m.itens.forEach((i) => porCat.set(i.categoria, (porCat.get(i.categoria) || 0) + i.valor)));
  const cats = [...porCat.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  const maxCat = cats.length ? cats[0][1] : 1;
  const pontos = meses.map((m, i) => ({ rotulo: MESES_C[i], valor: Math.max(0, m.total), atual: m.c === hoje, dica: `${nomeCiclo(m.c)}<br><b>${brl(m.total)}</b> · ${m.itens.length} itens` }));
  const media = comGasto.length ? total / comGasto.length : 0;
  const qs = (x) => `#/acompanhar?n=${encodeURIComponent(nome)}&a=${x}`;

  topo(`<a href="#/inicio">‹ Início</a> · Tudo o que foi marcado como gasto de ${esc(nome)}`, `👶 Gastos de ${nome}`, `
    <div class="ciclo-nav" role="group" aria-label="Mudar ano">
      <a class="icon-btn" href="${qs(a - 1)}" aria-label="Ano anterior">‹</a>
      <span class="ciclo-nav__label">${a}</span>
      <a class="icon-btn" href="${qs(a + 1)}" aria-label="Próximo ano">›</a>
    </div>
    ${nomes.length > 1 ? `<select class="input" onchange="location.hash='#/acompanhar?n='+encodeURIComponent(this.value)+'&a=${a}'">${nomes.map((n) => `<option ${n === nome ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}
    <button type="button" class="btn btn--ghost" data-action="puxar-gastos" data-n="${esc(nome)}">⇣ Puxar gastos</button>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="exportar-acompanhar" data-n="${esc(nome)}">Exportar CSV</button>
    <button type="button" class="btn btn--primary" data-action="novo-lancamento" data-para="${esc(nome)}">+ Gasto de ${esc(nome.split(" ")[0])}</button>`);

  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi kpi--destaque"><span>Total em ${a}</span><b class="num">${brl(total)}</b><small>${soma(meses, (m) => m.itens.length)} lançamentos</small></div>
      <div class="card kpi"><span>Média por mês</span><b class="num">${brl(media)}</b><small>${comGasto.length} meses com gastos</small></div>
      ${atual ? (() => { const ant = gastosDe(nome, +addCiclo(hoje, -1).slice(0, 4)).find((m) => m.c === addCiclo(hoje, -1)); const vAnt = ant ? ant.total : 0;
        return `<div class="card kpi"><span>Este mês (${MESES[+hoje.slice(5) - 1]}) ${chipVar(variacao(atual.total, vAnt))}</span><b class="num">${brl(atual.total)}</b><small>${atual.itens.length} itens · ${curtoCiclo(addCiclo(hoje, -1))}: ${brl(vAnt)}</small></div>`; })() : ""}
      <div class="card kpi"><span>Maior categoria</span><b class="num">${cats.length ? `${iconeCat(cats[0][0])} ${brl(cats[0][1])}` : "—"}</b><small>${cats.length ? esc(nomeCat(cats[0][0])) : "sem gastos"}</small></div>
    </section>
    <section class="grid-2">
      <div class="card"><div class="card__head"><div><h2>Mês a mês</h2><p>Quanto foi gasto com ${esc(nome)} em cada mês de ${a}</p></div></div>
        <div class="card__body">${total ? graficoBarras(pontos, media) : `<p class="muted">Nenhum gasto marcado para ${esc(nome)} em ${a}. No <b>Novo gasto</b>, toque no botão 👶 ${esc(nome)}.</p>`}</div></div>
      <div class="card"><div class="card__head"><div><h2>Por categoria</h2><p>No ano</p></div></div>
        <div class="card__body">${cats.length ? `<div class="barras barras--valor">${cats.map(([id, v]) => `<div class="barra"><span>${iconeCat(id)} ${esc(nomeCat(id))}</span><span class="barra__trilho barra__trilho--azul"><i style="width:${Math.max(2, (v / maxCat) * 100)}%"></i></span><b class="num">${brl(v)}</b></div>`).join("")}</div>` : `<p class="muted">Sem gastos.</p>`}</div></div>
    </section>
    <div class="card">
      <div class="card__head"><div><h2>Todos os meses</h2><p>Total do ano: <b class="num">${brl(total)}</b></p></div></div>
      <div class="table-wrap"><table class="tabela-compacta">
        <thead><tr><th>Mês</th><th>Gastos</th><th class="r">Total do mês</th><th class="r">Acumulado</th></tr></thead>
        <tbody>${(() => { let acc = 0; return meses.map((m) => { acc += m.total; return `<tr class="${m.c === hoje ? "linha-atual" : ""}">
          <td><b>${cap(MESES[+m.c.slice(5) - 1])}</b></td>
          <td>${m.itens.length ? m.itens.map((i) => `<span class="chip clickable" data-edit="${i.tipo}" data-id="${i.id}" title="Editar">${iconeCat(i.categoria)} ${esc(i.descricao)}${i.parcela ? ` <small>${i.parcela}</small>` : ""} · ${brl(i.valor)}</span>`).join(" ") : `<span class="muted">—</span>`}</td>
          <td class="r num"><b>${m.total ? brl(m.total) : "—"}</b></td><td class="r num muted">${brl(acc)}</td></tr>`; }).join(""); })()}</tbody>
        <tfoot><tr><td colspan="2"><b>Total de ${a}</b></td><td class="r num"><b>${brl(total)}</b></td><td></td></tr></tfoot>
      </table></div>
    </div>`;
  ligarGrafico();
}

// ==========================================================
// Puxar gastos que já existem (lançados antes do botão "Gasto de")
// ==========================================================
let puxarNome = "";
const puxarSel = new Set(); // "lanc:id" / "fixa:id" marcados (continua valendo com filtro e troca de mês)

/** Gastos do mês (pela data da compra ou pela fatura) que ainda não são de ninguém */
function candidatosPuxar(mes) {
  const out = [];
  for (const l of D().lancamentos) {
    if (l.para) continue;
    const mesCompra = (l.data || "").slice(0, 7);
    if (mesCompra !== mes && !(!mesCompra && l.ciclo === mes)) continue;
    out.push({ tipo: "lanc", o: l, valor: l.parcelas > 1 ? l.valor * l.parcelas : l.valor, info: [l.data ? dataBr(l.data) : curtoCiclo(l.ciclo), l.parcelas > 1 ? `${l.parcelas}x de ${brl(l.valor)}` : "", l.cartaoId && cartao(l.cartaoId) ? cartao(l.cartaoId).nome : ""] });
  }
  for (const f of D().fixas) {
    if (f.para || !f.ativo || !f.inicio || f.inicio > mes || (f.fim && mes > f.fim)) continue;
    out.push({ tipo: "fixa", o: f, valor: valorFixaEm(f, mes), info: ["Despesa fixa"] });
  }
  return out.sort((a, b) => (b.o.data || "").localeCompare(a.o.data || ""));
}

function abrirPuxar(nome) {
  puxarNome = nome;
  $("#dlgPuxarTitle").textContent = `Puxar gastos de ${nome.split(" ")[0]}`;
  $("#puxarDica").innerHTML = `Marque os gastos que já estavam lançados e foram de <b>${esc(nome)}</b>. Os que têm "${esc(nome.split(" ")[0])}" no nome ou são da categoria Filhos já vêm marcados.`;
  opcoesCiclo($("#puxarMes"), cicloHoje());
  $("#puxarFiltro").value = "";
  puxarSel.clear();
  desenharPuxar(true);
  $("#dlgPuxar").showModal();
}

function desenharPuxar(sugerir = false) {
  const chave = chaveNome(puxarNome.split(" ")[0]);
  const todos = candidatosPuxar($("#puxarMes").value);
  if (sugerir) todos.forEach((c) => { if (chaveNome(c.o.descricao).includes(chave) || c.o.categoria === "filhos") puxarSel.add(`${c.tipo}:${c.o.id}`); });
  const filtro = $("#puxarFiltro").value.trim();
  const txt = chaveNome(filtro);
  const num = /^[\d.,\sR$]+$/.test(filtro) ? parseValor(filtro) : null;
  const lista = todos.filter((c) => !filtro
    || (num !== null ? Math.abs(c.valor - num) < 0.005 || Math.abs(c.o.valor - num) < 0.005 : chaveNome(c.o.descricao).includes(txt)));
  $("#puxarLista").innerHTML = lista.length ? lista.map((c) => {
    const v = `${c.tipo}:${c.o.id}`;
    return `<label class="puxar-item"><input type="checkbox" value="${v}" ${puxarSel.has(v) ? "checked" : ""} />
      <span class="puxar-item__txt"><b>${iconeCat(c.o.categoria)} ${esc(c.o.descricao)}</b><small>${c.info.filter(Boolean).map(esc).join(" · ")}</small></span>
      <b class="num">${brl(c.valor)}</b></label>`;
  }).join("") : `<p class="muted">Nenhum gasto ${filtro ? "com esse filtro" : "sem dono"} em ${nomeCiclo($("#puxarMes").value)}.</p>`;
  resumoPuxar();
}

function resumoPuxar(e) {
  if (e && e.target.matches("input[type=checkbox]")) puxarSel[e.target.checked ? "add" : "delete"](e.target.value);
  const n = puxarSel.size;
  $("#puxarResumo").textContent = n ? `${n} gasto(s) vão passar a contar como gasto de ${puxarNome}.` : "Nenhum gasto marcado.";
}

async function salvarPuxar(e) {
  e.preventDefault();
  const sel = [...puxarSel].map((v) => v.split(":"));
  if (!sel.length) return toast("Marque pelo menos um gasto.", true);
  await tarefa(async () => {
    for (const [tipo, id] of sel) {
      const tab = tipo === "fixa" ? "fixas" : "lancamentos";
      const o = Store.get(tab, id);
      if (o) await Store.salvar(tab, { ...o, para: puxarNome });
    }
  }, `${sel.length} gasto(s) marcados como de ${puxarNome}.`);
  $("#dlgPuxar").close();
  render();
}

function exportarAcompanhar(nome) {
  const linhas = [["Mês", "Descrição", "Categoria", "Parcela", "Valor"]];
  gastosDe(nome, ano).forEach((m) => m.itens.forEach((i) => linhas.push([curtoCiclo(m.c), i.descricao, nomeCat(i.categoria), i.parcela || (i.tipo === "fixa" ? "fixa" : ""), csvNum(i.valor)])));
  linhas.push([], ["TOTAL", "", "", "", csvNum(soma(gastosDe(nome, ano), (m) => m.total))]);
  baixar(`gastos-${chaveNome(nome).replace(/\s+/g, "-")}-${ano}.csv`, csv(linhas), "text/csv;charset=utf-8");
}
