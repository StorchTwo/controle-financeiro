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
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="exportar-acompanhar" data-n="${esc(nome)}">Exportar CSV</button>
    <button type="button" class="btn btn--primary" data-action="novo-lancamento" data-para="${esc(nome)}">+ Gasto de ${esc(nome.split(" ")[0])}</button>`);

  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi kpi--destaque"><span>Total em ${a}</span><b class="num">${brl(total)}</b><small>${soma(meses, (m) => m.itens.length)} lançamentos</small></div>
      <div class="card kpi"><span>Média por mês</span><b class="num">${brl(media)}</b><small>${comGasto.length} meses com gastos</small></div>
      ${atual ? `<div class="card kpi"><span>Este mês (${MESES[+hoje.slice(5) - 1]})</span><b class="num">${brl(atual.total)}</b><small>${atual.itens.length} itens</small></div>` : ""}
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

function exportarAcompanhar(nome) {
  const linhas = [["Mês", "Descrição", "Categoria", "Parcela", "Valor"]];
  gastosDe(nome, ano).forEach((m) => m.itens.forEach((i) => linhas.push([curtoCiclo(m.c), i.descricao, nomeCat(i.categoria), i.parcela || (i.tipo === "fixa" ? "fixa" : ""), csvNum(i.valor)])));
  linhas.push([], ["TOTAL", "", "", "", csvNum(soma(gastosDe(nome, ano), (m) => m.total))]);
  baixar(`gastos-${chaveNome(nome).replace(/\s+/g, "-")}-${ano}.csv`, csv(linhas), "text/csv;charset=utf-8");
}
