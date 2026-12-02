// Tela "Meses": o ano inteiro de uma vez — os 12 meses lado a lado, com tudo o que está
// cadastrado em cada um (gastos, parcelas, fixas, pagamentos recebidos), com filtros.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

const filtrosMeses = { busca: "", pessoa: "", cartao: "", categoria: "" };
let mesesAbertos = new Set();   // meses (AAAA-MM) com a lista aberta
let anoMesesVisto = null;       // ao trocar de ano, abre o mês atual sozinho

/** Os itens de um mês já com os filtros da tela aplicados */
function itensFiltradosMes(R) {
  const f = filtrosMeses;
  const b = f.busca.trim().toLowerCase();
  return R.itens.filter((i) =>
    (!b || i.descricao.toLowerCase().includes(b)) &&
    (!f.pessoa || i.ids.includes(f.pessoa)) &&
    (!f.categoria || i.categoria === f.categoria) &&
    (!f.cartao || (f.cartao === "sem" ? !cartao(i.cartaoId) : i.cartaoId === f.cartao)));
}

function telaMeses() {
  const a = ano;
  const meses = mesesDoAno(a);
  const hojeM = cicloHoje();
  if (anoMesesVisto !== a) {
    anoMesesVisto = a;
    mesesAbertos = new Set(meses.includes(hojeM) ? [hojeM] : []);
  }
  const filtrando = !!(filtrosMeses.busca || filtrosMeses.pessoa || filtrosMeses.cartao || filtrosMeses.categoria);
  const fp = filtrosMeses.pessoa ? pessoa(filtrosMeses.pessoa) : null;
  const me = eu();

  // Receitas do Ano (se a planilha anual estiver preenchida)
  const C = D().linhas.length ? calcAno(a) : null;

  const dados = meses.map((c, i) => {
    const R = resumo(c);
    const itens = itensFiltradosMes(R);
    const total = r2(soma(itens, (x) => (fp ? x.parte : x.valor)));
    const minha = me ? r2(soma(itens.filter((x) => x.ids.includes(me.id)), (x) => x.parte)) : 0;
    const pagamentos = D().pagamentos.filter((g) => g.ciclo === c && (!fp || g.pessoaId === fp.id));
    const porCat = new Map();
    itens.forEach((x) => porCat.set(x.categoria, (porCat.get(x.categoria) || 0) + x.valor));
    const cats = [...porCat.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 3);
    return { c, i, R, itens, total, minha, pagamentos, cats,
      entrou: C ? C.sec.receita.porMes[i] : null,
      aReceber: fp ? Math.max(0, (R.pp.get(fp.id) || { falta: 0 }).falta) : R.aReceber };
  });
  const comGasto = dados.filter((d) => d.itens.length);
  const maxTotal = Math.max(1, ...dados.map((d) => Math.abs(d.total)));

  topo(`O ano inteiro: tudo o que está cadastrado em cada mês`, `Meses de ${a}`, `
    <div class="ciclo-nav" role="group" aria-label="Mudar ano">
      <button type="button" class="icon-btn" data-ano-meses="-1" aria-label="Ano anterior">‹</button>
      <button type="button" class="ciclo-nav__label" data-action="meses-ano-hoje">${a}</button>
      <button type="button" class="icon-btn" data-ano-meses="1" aria-label="Próximo ano">›</button>
    </div>
    <button type="button" class="btn btn--ghost" data-action="meses-abrir-todos">${mesesAbertos.size >= comGasto.length && comGasto.length ? "Fechar todos" : "Abrir todos os meses"}</button>`);

  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi"><span>${fp ? `Gastos de ${esc(fp.nome)}` : "Gastos no ano"}</span><b class="num">${brl(soma(dados, (d) => d.total))}</b><small>${soma(dados, (d) => d.itens.length)} lançamentos em ${comGasto.length} meses</small></div>
      ${fp ? "" : `<div class="card kpi kpi--destaque"><span>Minha parte no ano</span><b class="num">${brl(soma(dados, (d) => d.minha))}</b><small>média ${brl(comGasto.length ? soma(dados, (d) => d.minha) / comGasto.length : 0)}/mês</small></div>`}
      ${C && !fp ? `<div class="card kpi"><span>Entrou no ano</span><b class="num">${brl(C.sec.receita.total)}</b><small>receitas da planilha do ano</small></div>` : ""}
      <div class="card kpi"><span>${fp ? "Falta receber" : "Ainda a receber"}</span><b class="num">${brl(soma(dados.filter((d) => d.c <= hojeM), (d) => d.aReceber))}</b><small>até ${curtoCiclo(hojeM)}</small></div>
    </section>

    <div class="filters">
      <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="input" id="mBusca" placeholder="Buscar no ano inteiro…" value="${esc(filtrosMeses.busca)}" /></label>
      <select id="mPessoa" aria-label="Pessoa"><option value="">Todas as pessoas</option>${pessoasAtivas().map((p) => `<option value="${p.id}" ${filtrosMeses.pessoa === p.id ? "selected" : ""}>${esc(p.nome)}</option>`).join("")}</select>
      <select id="mCartao" aria-label="Cartão"><option value="">Todos os cartões</option>${cartoesAtivos().map((k) => `<option value="${k.id}" ${filtrosMeses.cartao === k.id ? "selected" : ""}>${esc(nomeCartao(k))}</option>`).join("")}<option value="sem" ${filtrosMeses.cartao === "sem" ? "selected" : ""}>Sem cartão</option></select>
      <select id="mCategoria" aria-label="Categoria"><option value="">Todas as categorias</option>${CATEGORIAS.map(([id, n, ic]) => `<option value="${id}" ${filtrosMeses.categoria === id ? "selected" : ""}>${ic} ${n}</option>`).join("")}</select>
      ${filtrando ? `<button type="button" class="btn btn--ghost btn--sm" data-action="meses-limpar">Limpar filtros</button>` : ""}
    </div>

    <section class="meses-grade">
      ${dados.map((d) => `
        <article class="card mes-card ${d.c === hojeM ? "is-atual" : ""} ${d.itens.length ? "" : "is-vazio"} ${mesesAbertos.has(d.c) ? "is-aberto" : ""}">
          <button type="button" class="mes-card__btn" data-mes-abrir="${d.c}" aria-expanded="${mesesAbertos.has(d.c)}" aria-controls="mes-${d.c}">
            <span class="mes-card__topo"><b>${cap(MESES[d.i])}</b>${d.c === hojeM ? `<span class="badge badge--ok">mês atual</span>` : d.c > hojeM && d.itens.length ? `<span class="badge badge--off">já previsto</span>` : ""}</span>
            <span class="mes-card__total num">${brl(d.total)}</span>
            <span class="mes-card__barra"><i style="width:${Math.max(0, (Math.abs(d.total) / maxTotal) * 100)}%"></i></span>
            <span class="mes-card__info">
              ${d.itens.length ? `<span>${d.itens.length} ${d.itens.length === 1 ? "lançamento" : "lançamentos"}</span>` : `<span class="muted">Nada cadastrado</span>`}
              ${!fp && me && d.minha ? `<span>Minha parte <b class="num">${brl(d.minha)}</b></span>` : ""}
              ${d.entrou ? `<span>Entrou <b class="num">${brl(d.entrou)}</b></span>` : ""}
              ${d.aReceber > 0.009 ? `<span class="${d.c < hojeM ? "gain" : ""}">A receber <b class="num">${brl(d.aReceber)}</b></span>` : ""}
            </span>
            ${d.cats.length ? `<span class="mes-card__cats">${d.cats.map(([cat, v]) => `<span class="chip">${iconeCat(cat)} ${brl(v)}</span>`).join("")}</span>` : ""}
            <span class="mes-card__abrir">${mesesAbertos.has(d.c) ? "Fechar ▴" : "Ver tudo ▾"}</span>
          </button>
        </article>`).join("")}
    </section>

    ${dados.filter((d) => mesesAbertos.has(d.c)).map((d) => detalheMes(d, fp)).join("")}
    ${!mesesAbertos.size ? `<p class="hint meses-dica">Toque num mês para ver tudo o que está cadastrado nele, ou use <b>Abrir todos os meses</b>.</p>` : ""}`;

  const busca = $("#mBusca");
  busca.addEventListener("input", () => { filtrosMeses.busca = busca.value; const pos = busca.selectionStart; telaMeses(); const n = $("#mBusca"); n.focus(); n.setSelectionRange(pos, pos); });
  $("#mPessoa").addEventListener("change", (e) => { filtrosMeses.pessoa = e.target.value; telaMeses(); });
  $("#mCartao").addEventListener("change", (e) => { filtrosMeses.cartao = e.target.value; telaMeses(); });
  $("#mCategoria").addEventListener("change", (e) => { filtrosMeses.categoria = e.target.value; telaMeses(); });
}

/** Lista completa de um mês: gastos (com parcelas e fixas) e pagamentos recebidos */
function detalheMes(d, fp) {
  const { c, itens } = d;
  const grupos = [
    ["Contas da casa", itens.filter((i) => i.casa)],
    ["Parcelas de compras anteriores", itens.filter((i) => !i.casa && i.parcela && !i.parcela.startsWith(i.ref.parcelaInicial + "/"))],
    ["Despesas fixas", itens.filter((i) => !i.casa && i.tipo === "fixa")],
    ["Gastos do mês", itens.filter((i) => !i.casa && i.tipo !== "fixa" && !(i.parcela && !i.parcela.startsWith(i.ref.parcelaInicial + "/")))],
  ].filter(([, l]) => l.length);
  const linha = (i) => { const k = cartao(i.cartaoId); return `
    <tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}">
      <td data-label="Data" class="num">${i.data ? dataCurta(i.data) : `<span class="muted">${i.tipo === "fixa" ? "mensal" : "—"}</span>`}</td>
      <td class="c-full"><span class="desc"><span class="desc__ic" title="${esc(nomeCat(i.categoria))}">${iconeCat(i.categoria)}</span><span><b>${esc(i.descricao)}</b> ${tagsItem(i)}<br><small class="muted">${esc(nomeCat(i.categoria))}</small></span></span></td>
      <td data-label="Cartão">${k ? `<span class="kchip" style="--k:${k.cor}"><i></i>${esc(k.nome)}</span>` : `<span class="muted">—</span>`}</td>
      <td data-label="Quem paga"><span class="quem">${i.ids.map((id) => `<span class="mini cor-${esc((pessoa(id) || {}).cor)}" title="${esc(nomePessoa(id))}">${esc(iniciais(nomePessoa(id)))}</span>`).join("")}</span>${i.ids.length > 1 ? `<small class="muted"> ÷${i.ids.length}</small>` : ""}</td>
      <td data-label="${fp ? "Parte" : "Valor"}" class="r num ${i.valor < 0 ? "loss" : ""}">${brl(fp ? i.parte : i.valor)}</td>
    </tr>`; };
  return `
    <section class="card mes-detalhe" id="mes-${c}">
      <div class="card__head"><div><h2>${nomeCiclo(c)}</h2><p>${itens.length} ${itens.length === 1 ? "lançamento" : "lançamentos"} · <b class="num">${brl(d.total)}</b>${fp ? ` · parte de ${esc(fp.nome)}` : ""}</p></div>
        <span class="row-btns">
          <a class="btn btn--ghost btn--sm" href="#/fechamento?c=${c}">Abrir fechamento</a>
          <button type="button" class="btn btn--ghost btn--sm" data-action="meses-novo" data-c="${c}">+ Gasto neste mês</button>
          <button type="button" class="icon-btn" data-mes-abrir="${c}" aria-label="Fechar ${nomeCiclo(c)}">✕</button>
        </span></div>
      ${itens.length ? grupos.map(([titulo, l]) => `
        <h3 class="mes-detalhe__grupo">${titulo} <small class="muted">${l.length} · ${brl(soma(l, (i) => (fp ? i.parte : i.valor)))}</small></h3>
        <div class="table-wrap"><table class="table-cards tabela-compacta">
          <thead><tr><th>Data</th><th>Descrição</th><th>Cartão</th><th>Quem paga</th><th class="r">${fp ? "Parte" : "Valor"}</th></tr></thead>
          <tbody>${l.map(linha).join("")}</tbody>
        </table></div>`).join("")
        : `<div class="card__body"><p class="muted">Nada cadastrado neste mês${filtrosMeses.busca || filtrosMeses.pessoa || filtrosMeses.cartao || filtrosMeses.categoria ? " com esses filtros" : ""}.</p></div>`}
      ${d.pagamentos.length ? `
        <h3 class="mes-detalhe__grupo">Pagamentos recebidos <small class="muted">${d.pagamentos.length} · ${brl(soma(d.pagamentos, (g) => g.valor))}</small></h3>
        <div class="card__body"><div class="list">${d.pagamentos.map((g) => `
          <div class="list__item"><span class="avatar avatar--cor cor-${esc((pessoa(g.pessoaId) || {}).cor)}">${esc(iniciais(nomePessoa(g.pessoaId)))}</span>
            <div class="grow"><b>${esc(nomePessoa(g.pessoaId))}</b><small>${dataBr(g.data)}${g.obs ? " · " + esc(g.obs) : ""}</small></div>
            <b class="num loss">${brl(g.valor)}</b></div>`).join("")}</div></div>` : ""}
    </section>`;
}
