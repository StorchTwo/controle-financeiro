// Painel (dashboard do ano) e Relatório executivo do fechamento ("visão de CEO").
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

const pctTxt = (v) => `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v))}%`;
const variacao = (atual, antes) => (antes > 0.009 ? ((atual - antes) / antes) * 100 : null);
const chipVar = (v, bomSeCai = true) => (v === null ? "" : `<span class="var ${Math.abs(v) < 1 ? "" : (v < 0) === bomSeCai ? "var--bom" : "var--ruim"}">${v > 0 ? "▲" : v < 0 ? "▼" : "•"} ${pctTxt(v)}</span>`);

/** Barras lado a lado de duas séries (mesma unidade, um eixo só), com legenda e dica ao passar o mouse. */
function graficoDuplo(rotulos, A, B, nomes, dicas) {
  const W = 720, H = 260, ml = 64, mr = 12, mt = 14, mb = 30;
  const max = Math.max(1, ...A, ...B);
  const passo = Math.pow(10, Math.floor(Math.log10(max)));
  const topoY = Math.ceil(max / passo) * passo;
  const y = (v) => mt + (H - mt - mb) * (1 - Math.max(0, v) / topoY);
  const banda = (W - ml - mr) / rotulos.length;
  const bw = Math.min(16, banda * 0.32);
  const linhas = [0, 0.25, 0.5, 0.75, 1].map((f) => topoY * f);
  const fmtEixo = (v) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `R$ ${Math.round(v)}`);
  const barra = (x, v, cls) => { const y0 = y(0), y1 = y(v), h = y0 - y1; if (h <= 0) return ""; const rr = Math.min(4, h, bw / 2);
    return `<path class="${cls}" d="M${x},${y0} V${y1 + rr} Q${x},${y1} ${x + rr},${y1} H${x + bw - rr} Q${x + bw},${y1} ${x + bw},${y1 + rr} V${y0} Z" />`; };
  const pts = [];
  const g = rotulos.map((r, i) => {
    const cx = ml + banda * i + banda / 2;
    pts.push({ dica: dicas[i], x: cx / W, y: y(Math.max(A[i], B[i])) / H });
    return `<g class="bar" data-i="${i}"><rect class="bar__hit" x="${ml + banda * i}" y="${mt}" width="${banda}" height="${H - mt - mb}" />
      ${barra(cx - bw - 1, A[i], "bar__a")}${barra(cx + 1, B[i], "bar__b")}
      <text class="bar__rot" x="${cx}" y="${H - 10}" text-anchor="middle">${r}</text></g>`;
  }).join("");
  return `<div class="legenda"><span><i class="leg-a"></i>${nomes[0]}</span><span><i class="leg-b"></i>${nomes[1]}</span></div>
  <div class="chart chart--barras chart--duplo" data-pontos='${esc(JSON.stringify(pts))}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${nomes[0]} e ${nomes[1]} por mês">
      <g class="grid">${linhas.map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" />`).join("")}</g>
      <g class="axis">${linhas.map((v) => `<text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${fmtEixo(v)}</text>`).join("")}</g>
      ${g}
    </svg><div class="tooltip"></div></div>`;
}

/** Barras horizontais de valores (categoria, cartão…) */
const barrasValor = (lista, total) => {
  const max = Math.max(1, ...lista.map((x) => x.v));
  return `<div class="barras barras--valor">${lista.map((x) => `<div class="barra" title="${esc(x.n)}: ${brl(x.v)}${total ? ` (${Math.round((x.v / total) * 100)}%)` : ""}">
    <span>${x.ic || ""} ${esc(x.n)}</span><span class="barra__trilho barra__trilho--azul"><i style="width:${Math.max(2, (x.v / max) * 100)}%;${x.cor ? `background:${x.cor}` : ""}"></i></span><b class="num">${brl(x.v)}</b></div>`).join("")}</div>`;
};

/** Gráfico de pizza (rosca): até 6 fatias + "Outros", legenda com valor e %, destaque ao passar o mouse/tocar. */
function graficoPizza(lista, rotulo) {
  const tot = r2(soma(lista, (x) => x.v));
  if (tot <= 0) return `<p class="muted">Sem gastos.</p>`;
  const itens = lista.slice(0, 6);
  const resto = lista.slice(6);
  if (resto.length === 1) itens.push({ ...resto[0], outros: true });
  else if (resto.length) itens.push({ n: `Outros (${resto.length})`, ic: "", v: soma(resto, (x) => x.v), outros: true });
  const cx = 100, cy = 100, R = 92, r = 60;
  const pt = (raio, t) => `${(cx + raio * Math.cos(t)).toFixed(2)},${(cy + raio * Math.sin(t)).toFixed(2)}`;
  let ang = -Math.PI / 2;
  const pct = (v) => (v / tot) * 100;
  const pctFmt = (v) => `${pct(v) < 1 ? "<1" : Math.round(pct(v))}%`;
  const fatias = itens.map((x, i) => {
    const cls = `pz ${x.outros ? "pz--o" : `pz--${i + 1}`}`;
    const a = (x.v / tot) * Math.PI * 2;
    const a0 = ang, a1 = ang + a;
    ang = a1;
    const attrs = `class="${cls}" data-pz="${i}" tabindex="0" aria-label="${esc(x.n)}: ${brl(x.v)} (${pctFmt(x.v)})"`;
    if (a >= Math.PI * 2 - 1e-6) return `<circle ${attrs} cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke-width="${R - r}" />`;
    const g = a > Math.PI ? 1 : 0;
    return `<path ${attrs} d="M${pt(R, a0)} A${R},${R} 0 ${g} 1 ${pt(R, a1)} L${pt(r, a1)} A${r},${r} 0 ${g} 0 ${pt(r, a0)} Z" />`;
  }).join("");
  const dados = itens.map((x) => ({ n: `${x.ic ? x.ic + " " : ""}${x.n}`, v: brl(x.v), p: pctFmt(x.v) }));
  return `<div class="pizza" data-itens='${esc(JSON.stringify(dados))}' data-total="${esc(brl(tot))}" data-rotulo="${esc(rotulo)}">
    <svg viewBox="0 0 200 200" role="img" aria-label="${esc(rotulo)}: ${itens.map((x) => `${esc(x.n)} ${pctFmt(x.v)}`).join(", ")}">
      ${fatias}
      <text class="pizza__v" x="100" y="100" text-anchor="middle">${brl(tot)}</text>
      <text class="pizza__r" x="100" y="120" text-anchor="middle">${esc(rotulo)}</text>
    </svg>
    <ul class="pizza__leg">${itens.map((x, i) => `<li data-pz="${i}"><i class="pz-cor ${x.outros ? "pz--o" : `pz--${i + 1}`}"></i><span>${x.ic || ""} ${esc(x.n)}</span><b class="num">${brl(x.v)}</b><small>${pctFmt(x.v)}</small></li>`).join("")}</ul>
  </div>`;
}

// Destaque da fatia (mouse, toque ou teclado) — mostra nome, valor e % no centro
function destacarPizza(el, i) {
  const box = el.closest(".pizza");
  if (!box) return;
  const it = JSON.parse(box.dataset.itens)[i];
  box.classList.toggle("is-ativo", i !== null);
  $$("[data-pz]", box).forEach((s) => s.classList.toggle("on", i !== null && s.dataset.pz === String(i)));
  $(".pizza__v", box).textContent = it ? it.v : box.dataset.total;
  $(".pizza__r", box).textContent = it ? `${it.n.length > 22 ? it.n.slice(0, 21) + "…" : it.n} · ${it.p}` : box.dataset.rotulo;
}
["mouseover", "focusin"].forEach((ev) => document.addEventListener(ev, (e) => { const s = e.target.closest && e.target.closest(".pizza [data-pz]"); if (s) destacarPizza(s, +s.dataset.pz); }));
["mouseout", "focusout"].forEach((ev) => document.addEventListener(ev, (e) => { const s = e.target.closest && e.target.closest(".pizza [data-pz]"); if (s && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".pizza [data-pz]"))) destacarPizza(s, null); }));

// ==========================================================
// Painel (dashboard)
// ==========================================================
function telaPainel() {
  const a = ano;
  topo("Visão geral do ano: entradas, saídas, cartões, pessoas e patrimônio", `Painel ${a}`, `
    <div class="ciclo-nav" role="group" aria-label="Mudar ano">
      <a class="icon-btn" href="#/painel?a=${a - 1}" aria-label="Ano anterior">‹</a>
      <span class="ciclo-nav__label">${a}</span>
      <a class="icon-btn" href="#/painel?a=${a + 1}" aria-label="Próximo ano">›</a>
    </div>`);
  const meses = mesesDoAno(a);
  const Rs = meses.map((c) => resumo(c));
  const C = D().linhas.length ? calcAno(a) : null;
  const receitas = C ? C.sec.receita.porMes : meses.map(() => 0);
  const saidas = C ? meses.map((_, i) => r2(C.sec.fixa.porMes[i] + C.sec.variavel.porMes[i])) : Rs.map((R) => R.minha);
  const totRec = r2(soma(receitas)), totSai = r2(soma(saidas));
  const balanco = r2(totRec - totSai);
  const poupanca = totRec > 0 ? Math.round((balanco / totRec) * 100) : null;
  const P = patrimonio();
  const aReceber = r2(soma(Rs.filter((R) => R.c <= cicloHoje()), (R) => R.aReceber));
  // Por categoria, cartão e pessoa (total dos fechamentos do ano)
  const porCat = new Map(), porCartao = new Map(), porPessoa = new Map();
  const todos = [];
  Rs.forEach((R) => {
    R.itens.forEach((i) => {
      porCat.set(i.categoria, (porCat.get(i.categoria) || 0) + i.valor);
      const k = cartao(i.cartaoId) ? i.cartaoId : "";
      porCartao.set(k, (porCartao.get(k) || 0) + i.valor);
      if (i.valor > 0) todos.push({ ...i, c: R.c });
    });
    R.lista.forEach((r) => { if (r.pessoa.voce) return; const p = porPessoa.get(r.id) || { p: r.pessoa, total: 0, pago: 0 }; p.total += r.total; p.pago += r.pago; porPessoa.set(r.id, p); });
  });
  const totalGastos = r2(soma([...porCat.values()]));
  const cats = [...porCat.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([id, v]) => ({ n: nomeCat(id), ic: iconeCat(id), v }));
  const cartoes = [...porCartao.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([id, v]) => ({ n: id ? nomeCartao(cartao(id)) : "Sem cartão (Pix, dinheiro)", v, cor: id ? cartao(id).cor : "" }));
  const pessoas = [...porPessoa.values()].filter((x) => x.total > 0).sort((x, y) => y.total - x.total);
  const top = todos.sort((x, y) => y.valor - x.valor).slice(0, 10);
  const acompanhados = listaAcompanhar().map((n) => ({ n, total: r2(soma(gastosDe(n, a), (m) => m.total)) }));
  const melhorMes = C ? C.balanco.reduce((b, v, i) => (v > C.balanco[b] ? i : b), 0) : null;

  $("#view").innerHTML = `
    <section class="kpis kpis--6">
      <div class="card kpi"><span>Entrou no ano</span><b class="num">${brl(totRec)}</b><small>${C ? "receitas do Ano" : "cadastre as receitas no Ano"}</small></div>
      <div class="card kpi"><span>Saiu no ano</span><b class="num">${brl(totSai)}</b><small>despesas fixas + variáveis</small></div>
      <div class="card kpi kpi--destaque"><span>Balanço</span><b class="num ${balanco < 0 ? "neg" : ""}">${brl(balanco)}</b><small>${poupanca === null ? "—" : `guardou ${poupanca}% do que entrou`}</small></div>
      <a class="card kpi kpi--btn" href="#/investimentos"><span>Patrimônio</span><b class="num">${brl(P.total)}</b><small>guardado + FGTS + emprestado</small></a>
      <div class="card kpi"><span>A receber</span><b class="num">${brl(r2(aReceber + P.emprestado))}</b><small>fechamentos ${brl(aReceber)} · empréstimos ${brl(P.emprestado)}</small></div>
      <div class="card kpi"><span>Gastos lançados</span><b class="num">${brl(totalGastos)}</b><small>${todos.length} compras e parcelas no ano</small></div>
    </section>
    <div class="card">
      <div class="card__head"><div><h2>Entradas × saídas por mês</h2><p>${C ? `Melhor mês: <b>${cap(MESES[melhorMes])}</b> (sobrou ${brl(C.balanco[melhorMes])})` : "Saídas = sua parte nos fechamentos (cadastre o Ano para ver as receitas)"}</p></div></div>
      <div class="card__body">${graficoDuplo(MESES_C, receitas, saidas, ["Entradas", "Saídas"], meses.map((m, i) => `${nomeCiclo(m)}<br>Entradas <b>${brl(receitas[i])}</b><br>Saídas <b>${brl(saidas[i])}</b><br>Balanço <b>${brl(receitas[i] - saidas[i])}</b>`))}</div>
    </div>
    <section class="grid-2 grid-2--igual">
      <div class="card"><div class="card__head"><div><h2>Para onde foi o dinheiro</h2><p>Divisão dos gastos de ${a} por categoria</p></div></div><div class="card__body">${graficoPizza(cats, "gastos no ano")}</div></div>
      <div class="card"><div class="card__head"><div><h2>Por forma de pagamento</h2><p>Quanto de cada cartão (e fora do cartão)</p></div></div><div class="card__body">${graficoPizza(cartoes, "gastos no ano")}</div></div>
    </section>
    <section class="grid-2 grid-2--igual">
      <div class="card"><div class="card__head"><div><h2>Gastos por categoria</h2><p>Total do ano: ${brl(totalGastos)}</p></div></div><div class="card__body">${cats.length ? barrasValor(cats.slice(0, 10), totalGastos) : `<p class="muted">Sem gastos.</p>`}</div></div>
      <div class="card"><div class="card__head"><div><h2>Gastos por cartão</h2><p>Quanto passou em cada cartão no ano</p></div></div><div class="card__body">${cartoes.length ? barrasValor(cartoes, totalGastos) : `<p class="muted">Sem gastos.</p>`}</div></div>
    </section>
    <section class="grid-2 grid-2--igual">
      <div class="card"><div class="card__head"><div><h2>Pessoas no ano</h2><p>Quanto cada um gastou e já pagou</p></div></div>
        <div class="card__body">${pessoas.length ? `<div class="list">${pessoas.map((x) => { const pct = x.total > 0 ? Math.min(100, (x.pago / x.total) * 100) : 0; return `
          <a class="list__item" href="#/pessoa/${x.p.id}"><span class="avatar avatar--cor cor-${esc(x.p.cor)}">${esc(iniciais(x.p.nome))}</span>
            <div class="grow"><b>${esc(x.p.nome)}</b><span class="medidor medidor--sm"><i style="width:${pct}%"></i></span><small>pagou ${brl(x.pago)} de ${brl(x.total)}</small></div>
            <b class="num">${brl(x.total)}</b></a>`; }).join("")}</div>` : `<p class="muted">Ninguém dividiu gastos neste ano.</p>`}</div></div>
      <div class="card"><div class="card__head"><div><h2>Maiores gastos do ano</h2><p>Top 10 (valor da parcela de cada mês)</p></div></div>
        <div class="table-wrap"><table class="tabela-compacta"><tbody>${top.map((i) => `<tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}"><td>${iconeCat(i.categoria)} ${esc(i.descricao)} ${i.parcela ? `<small class="muted">${i.parcela}</small>` : ""}</td><td class="muted">${curtoCiclo(i.c)}</td><td class="r num"><b>${brl(i.valor)}</b></td></tr>`).join("") || `<tr><td class="muted">Sem gastos.</td></tr>`}</tbody></table></div></div>
    </section>
    ${acompanhados.length ? `<section class="kpis">${acompanhados.map((x) => `<a class="card kpi kpi--btn" href="#/acompanhar?n=${encodeURIComponent(x.n)}&a=${a}"><span>👶 Gastos de ${esc(x.n)}</span><b class="num">${brl(x.total)}</b><small>no ano de ${a} · ver mês a mês ›</small></a>`).join("")}
      <a class="card kpi kpi--btn" href="#/historico?c=${cicloHoje()}"><span>💳 Parcelas a vencer</span><b class="num">${brl(dividaParcelada().total)}</b><small>sua parte ${brl(dividaParcelada().minha)}</small></a></section>` : ""}`;
  ligarGrafico();
}

// ==========================================================
// Relatório executivo do fechamento
// ==========================================================
function telaRelatorio() {
  const c = ciclo;
  const R = resumo(c);
  const A = resumo(addCiclo(c, -1));
  const tres = [1, 2, 3].map((k) => resumo(addCiclo(c, -k))).filter((x) => x.total > 0);
  const media3 = tres.length ? soma(tres, (x) => x.total) / tres.length : 0;
  const prox = resumo(addCiclo(c, 1));
  topo(`<a href="#/fechamento?c=${c}">Fechamento</a> · Visão executiva do mês`, `Relatório de ${nomeCiclo(c)}`,
    navCiclo() + `<button type="button" class="btn btn--ghost" data-action="imprimir">🖨 Imprimir / PDF</button>`);
  const total = R.total || 0;
  // Composição
  const novas = R.itens.filter((i) => i.tipo === "lanc" && i.valor > 0 && (!i.parcela || i.parcela.startsWith(i.ref.parcelaInicial + "/") && i.ref.ciclo === c));
  const parcelas = R.itens.filter((i) => i.tipo === "lanc" && i.valor > 0 && !novas.includes(i));
  const fixas = R.itens.filter((i) => i.tipo === "fixa");
  const creditos = R.itens.filter((i) => i.valor < 0);
  const comp = [["Compras novas", soma(novas, (i) => i.valor), "#2563eb"], ["Parcelas de compras anteriores", soma(parcelas, (i) => i.valor), "#7c3aed"], ["Despesas fixas", soma(fixas, (i) => i.valor), "#0f766e"]].filter(([, v]) => v > 0);
  const totalPos = soma(comp, (x) => x[1]) || 1;
  // Por cartão
  const ks = [...R.faturas.entries()].filter(([, v]) => v !== 0).map(([id, v]) => {
    const k = cartao(id);
    const its = R.itens.filter((i) => (cartao(i.cartaoId) ? i.cartaoId : "") === id);
    const maior = [...its].sort((x, y) => y.valor - x.valor)[0];
    const antes = A.faturas.get(id) || 0;
    return { id, k, v, its, maior, antes, uso: k ? usoCartao(k) : null };
  }).sort((x, y) => y.v - x.v);
  // Por categoria
  const cat = (Rx) => { const m = new Map(); Rx.itens.forEach((i) => m.set(i.categoria, (m.get(i.categoria) || 0) + i.valor)); return m; };
  const cA = cat(R), cB = cat(A);
  const cats = [...cA.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  const top = [...R.itens].filter((i) => i.valor > 0).sort((x, y) => y.valor - x.valor).slice(0, 10);
  const pessoas = R.lista.filter((r) => r.total || r.pago).sort((x, y) => y.total - x.total);
  // Insights automáticos
  const ins = [];
  const vTotal = variacao(total, A.total);
  if (vTotal !== null) ins.push(vTotal > 10 ? `📈 O mês ficou <b>${pctTxt(vTotal)}</b> acima de ${curtoCiclo(A.c)} (${brl(total - A.total)} a mais).` : vTotal < -10 ? `📉 O mês ficou <b>${pctTxt(vTotal)}</b> abaixo de ${curtoCiclo(A.c)} — economia de ${brl(A.total - total)}.` : `➖ Gasto parecido com ${curtoCiclo(A.c)} (${pctTxt(vTotal)}).`);
  if (ks.length && total > 0) ins.push(`💳 <b>${esc(ks[0].k ? nomeCartao(ks[0].k) : "Sem cartão")}</b> concentra <b>${Math.round((ks[0].v / total) * 100)}%</b> do mês (${brl(ks[0].v)}).`);
  if (cats.length) ins.push(`${iconeCat(cats[0][0])} Maior categoria: <b>${esc(nomeCat(cats[0][0]))}</b>, ${brl(cats[0][1])} (${Math.round((cats[0][1] / (total || 1)) * 100)}%).`);
  cats.forEach(([id, v]) => { const ant = cB.get(id) || 0; if (ant >= 100 && v > ant * 1.25) ins.push(`⚠️ <b>${esc(nomeCat(id))}</b> subiu ${pctTxt(variacao(v, ant))} (${brl(ant)} → ${brl(v)}).`); });
  if (fixas.length && total > 0) ins.push(`🔁 ${Math.round((soma(fixas, (i) => i.valor) / total) * 100)}% do mês já é custo fixo (${brl(soma(fixas, (i) => i.valor))}).`);
  if (R.aReceber > 0.009) ins.push(`🤝 Ainda falta receber <b>${brl(R.aReceber)}</b> dos outros (${brl(R.recebido)} já recebido).`);
  ks.filter((x) => x.uso && x.uso.pct !== null && x.uso.pct >= 80 && !ehBeneficio(x.k)).forEach((x) => ins.push(`🚨 Limite do <b>${esc(x.k.nome)}</b> em ${x.uso.pct}% (disponível ${brl(x.uso.livre)}).`));
  if (prox.total > 0) ins.push(`📅 O próximo mês já começa com <b>${brl(prox.total)}</b> comprometidos (parcelas e fixas).`);

  $("#view").innerHTML = `
    ${abasFechamento("relatorio")}
    <section class="kpis">
      <div class="card kpi"><span>Total do mês</span><b class="num">${brl(total)}</b><small>${chipVar(vTotal)} vs ${curtoCiclo(A.c)} · média 3m ${brl(media3)}</small></div>
      <div class="card kpi kpi--destaque"><span>Minha parte</span><b class="num">${brl(R.minha)}</b><small>${total > 0 ? Math.round((R.minha / total) * 100) : 0}% do total · ${chipVar(variacao(R.minha, A.minha))}</small></div>
      <div class="card kpi"><span>A receber dos outros</span><b class="num">${brl(R.aReceber)}</b><small>já recebido ${brl(R.recebido)}</small></div>
      <div class="card kpi"><span>Próximo mês (já comprometido)</span><b class="num">${brl(prox.total)}</b><small>parcelas + fixas</small></div>
    </section>
    <div class="card relatorio-insights"><div class="card__head"><h2>Destaques do mês</h2></div>
      <ul class="card__body avisos__lista">${ins.map((t) => `<li><span>${t}</span></li>`).join("") || `<li class="muted">Sem gastos neste mês.</li>`}</ul></div>
    <section class="grid-2 grid-2--igual">
      <div class="card"><div class="card__head"><div><h2>Composição dos gastos</h2><p>De onde vem o total do mês</p></div></div>
        <div class="card__body stack">
          <div class="empilhada" role="img" aria-label="Composição">${comp.map(([n, v, cor]) => `<i style="width:${(v / totalPos) * 100}%;background:${cor}" title="${n}: ${brl(v)}"></i>`).join("")}</div>
          <table class="tabela-compacta"><tbody>
            ${comp.map(([n, v, cor]) => `<tr><td><span class="kchip" style="--k:${cor}"><i></i>${n}</span></td><td class="r num">${brl(v)}</td><td class="r muted">${Math.round((v / totalPos) * 100)}%</td></tr>`).join("")}
            ${creditos.length ? `<tr><td>↩️ Créditos e descontos</td><td class="r num loss">${brl(soma(creditos, (i) => i.valor))}</td><td></td></tr>` : ""}
          </tbody><tfoot><tr><td><b>Total</b></td><td class="r num"><b>${brl(total)}</b></td><td></td></tr></tfoot></table>
        </div></div>
      <div class="card"><div class="card__head"><div><h2>Por categoria</h2><p>Comparado com ${curtoCiclo(A.c)}</p></div></div>
        <div class="table-wrap"><table class="tabela-compacta"><thead><tr><th>Categoria</th><th class="r">Valor</th><th class="r">%</th><th class="r">vs mês ant.</th></tr></thead><tbody>
          ${cats.map(([id, v]) => `<tr class="clickable-link"><td><a href="#/lancamentos?c=${c}" data-filtro-cat="${id}">${iconeCat(id)} ${esc(nomeCat(id))}</a></td><td class="r num">${brl(v)}</td><td class="r muted">${Math.round((v / (total || 1)) * 100)}%</td><td class="r">${chipVar(variacao(v, cB.get(id) || 0))}</td></tr>`).join("") || `<tr><td class="muted">Sem gastos.</td></tr>`}
        </tbody></table></div></div>
    </section>
    <div class="card"><div class="card__head"><div><h2>Uso de cada cartão</h2><p>Quanto de cada cartão foi usado neste mês</p></div></div>
      <div class="table-wrap"><table class="tabela-compacta">
        <thead><tr><th>Cartão</th><th class="r">Fatura</th><th class="r">% do mês</th><th class="r">Itens</th><th>Maior gasto</th><th class="r">vs mês ant.</th><th>Limite</th><th>Situação</th></tr></thead>
        <tbody>${ks.map((x) => `<tr>
          <td>${x.k ? `<span class="kchip" style="--k:${x.k.cor}"><i></i>${esc(nomeCartao(x.k))}</span>` : "Sem cartão"}</td>
          <td class="r num"><b>${brl(x.v)}</b></td><td class="r muted">${total > 0 ? Math.round((x.v / total) * 100) : 0}%</td><td class="r">${x.its.length}</td>
          <td>${x.maior ? `${esc(x.maior.descricao)} <small class="muted">${brl(x.maior.valor)}</small>` : "—"}</td>
          <td class="r">${chipVar(variacao(x.v, x.antes))}</td>
          <td>${x.uso && x.uso.limite ? `<span class="medidor medidor--sm medidor--inline ${x.uso.pct > 90 ? "is-ruim" : x.uso.pct > 70 ? "is-atencao" : ""}"><i style="width:${Math.min(100, x.uso.pct)}%"></i></span> <small>${x.uso.pct}% · livre ${brl(x.uso.livre)}</small>` : `<small class="muted">—</small>`}</td>
          <td>${!x.k ? "" : ehBeneficio(x.k) ? `<span class="badge badge--off">benefício</span>` : faturaPaga(x.k, c) ? `<span class="badge badge--ok">paga</span>` : `<span class="badge badge--warn">vence ${dataCurta(vencimentoFatura(x.k, c))}</span>`}</td></tr>`).join("") || `<tr><td class="muted">Sem gastos.</td></tr>`}</tbody>
        <tfoot><tr><td><b>Total</b></td><td class="r num"><b>${brl(total)}</b></td><td colspan="6"></td></tr></tfoot>
      </table></div></div>
    <section class="grid-2 grid-2--igual">
      <div class="card"><div class="card__head"><div><h2>Pessoas</h2><p>Quem deve o quê neste mês</p></div></div>
        <div class="table-wrap"><table class="tabela-compacta"><thead><tr><th>Pessoa</th><th class="r">Total</th><th class="r">Pago</th><th>Situação</th></tr></thead><tbody>
          ${pessoas.map((r) => { const st = statusPessoa(r, c); return `<tr><td><a href="#/pessoa/${r.id}?c=${c}">${esc(r.pessoa.nome)}</a></td><td class="r num">${brl(r.total)}</td><td class="r num">${r.pessoa.voce ? "—" : brl(r.pago)}</td><td><span class="badge ${st.cls}">${st.txt}</span></td></tr>`; }).join("")}
        </tbody></table></div></div>
      <div class="card"><div class="card__head"><div><h2>Top 10 gastos do mês</h2></div></div>
        <div class="table-wrap"><table class="tabela-compacta"><tbody>
          ${top.map((i, n) => `<tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}"><td class="muted">${n + 1}</td><td>${iconeCat(i.categoria)} ${esc(i.descricao)} ${tagsItem(i)}</td><td>${cartao(i.cartaoId) ? `<span class="kchip" style="--k:${cartao(i.cartaoId).cor}"><i></i>${esc(cartao(i.cartaoId).nome)}</span>` : ""}</td><td class="r num"><b>${brl(i.valor)}</b></td></tr>`).join("") || `<tr><td class="muted">Sem gastos.</td></tr>`}
        </tbody></table></div></div>
    </section>`;
}
