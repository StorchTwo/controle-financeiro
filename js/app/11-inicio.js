// Tela Início: sobra do mês, avisos, faturas, quem me deve, metas e categorias.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Tela: Início — o mês numa olhada só
// ==========================================================
let ultimosDevedores = [];
function telaInicio() {
  if (!D().pessoas.length) return telaBoasVindas();
  const c = ciclo;
  const R = resumo(c);
  const A = resumo(addCiclo(c, -1));
  topo(ciclo === cicloHoje() ? `Hoje é ${dataBr(hojeIso())}` : "Outro mês", nomeCiclo(c), navCiclo());

  // Sobra do mês (vem do Ano: receitas − fixas − variáveis)
  const temAno = D().linhas.length > 0;
  let entrou = 0, saiu = 0, sobra = null;
  if (temAno) {
    const C = calcAno(+c.slice(0, 4));
    const i = +c.slice(5) - 1;
    entrou = C.sec.receita.porMes[i];
    saiu = r2(C.sec.fixa.porMes[i] + C.sec.variavel.porMes[i]);
    sobra = C.balanco[i];
  }
  const pct = entrou > 0 ? Math.round((saiu / entrou) * 100) : null;
  const nivel = pct === null ? "" : pct > 100 ? "ruim" : pct > 85 ? "atencao" : "bom";

  // Quem me deve: este mês + meses anteriores (até 12) ainda em aberto
  const dev = new Map();
  for (let k = 0; k < 12; k++) {
    const Rk = k === 0 ? R : resumo(addCiclo(c, -k));
    for (const r of Rk.lista) {
      if (r.pessoa.voce || r.falta <= 0.009) continue;
      const d = dev.get(r.id) || { r, total: 0, antes: 0 };
      d.total += r.falta;
      if (k > 0) d.antes += r.falta;
      dev.set(r.id, d);
    }
  }
  const devedores = [...dev.values()].sort((a, b) => b.antes - a.antes || b.total - a.total);
  const totalDev = soma(devedores, (d) => d.total);
  ultimosDevedores = devedores;

  // Faturas do mês
  const faturas = cartoesCredito().map((k) => {
    const v = R.faturas.get(k.id) || 0;
    const venc = vencimentoFatura(k, c);
    return { k, v, venc, d: diasAte(venc), paga: faturaPaga(k, c) };
  }).filter((f) => f.v > 0 || f.paga).sort((a, b) => a.venc.localeCompare(b.venc));

  // Avisos
  const avisos = [];
  faturas.filter((f) => !f.paga && f.d <= 3).forEach((f) => avisos.push(["⏰", f.d < 0 ? `Fatura do <b>${esc(f.k.nome)}</b> venceu em ${dataCurta(f.venc)} — ${brl(f.v)}` : `Fatura do <b>${esc(f.k.nome)}</b> vence ${f.d === 0 ? "hoje" : f.d === 1 ? "amanhã" : `em ${f.d} dias`} — ${brl(f.v)}`]));
  devedores.filter((d) => d.antes > 0.009).forEach((d) => avisos.push(["🔴", `<b>${esc(d.r.pessoa.nome)}</b> está devendo ${brl(d.antes)} de meses anteriores`]));
  R.itens.filter((i) => i.ultima).forEach((i) => avisos.push(["🎉", `Última parcela de <b>${esc(i.descricao)}</b> (${i.parcela})`]));
  const porCat = (Rx) => { const m = new Map(); Rx.itens.forEach((i) => m.set(i.categoria, (m.get(i.categoria) || 0) + i.valor)); return m; };
  const cAtual = porCat(R), cAnt = porCat(A);
  for (const [cat, v] of cAtual) {
    const ant = cAnt.get(cat) || 0;
    if (ant >= 100 && v > ant * 1.2) avisos.push(["📈", `${iconeCat(cat)} <b>${esc(nomeCat(cat))}</b> está ${Math.round((v / ant - 1) * 100)}% acima de ${curtoCiclo(A.c)} (${brl(v)} × ${brl(ant)})`]);
  }
  // Limites por categoria
  const limites = lerLimites();
  const usoLimites = [...limites.entries()].map(([cat, lim]) => ({ cat, lim, v: cAtual.get(cat) || 0 })).map((x) => ({ ...x, pct: Math.round((x.v / x.lim) * 100) })).sort((a, b) => b.pct - a.pct);
  usoLimites.filter((x) => x.pct >= 80).forEach((x) => avisos.push([x.pct > 100 ? "🚨" : "⚠️", `${iconeCat(x.cat)} <b>${esc(nomeCat(x.cat))}</b> ${x.pct > 100 ? `passou do limite: ${brl(x.v)} de ${brl(x.lim)}` : `já usou ${x.pct}% do limite (${brl(x.v)} de ${brl(x.lim)})`}`]));
  // Lembrete de backup (dados só neste navegador)
  if (Store.modo === "local" && (D().lancamentos.length || D().valores.length)) {
    const ds = diasSemBackup();
    if (ds === null || ds > 15) avisos.push(["💾", `${ds === null ? "Você ainda não fez nenhum backup" : `Seu último backup foi há ${ds} dias`}. Os dados estão só neste navegador. <button type="button" class="link" data-action="exportar-json">Baixar backup agora</button>`]);
  }
  // Previsão do fim do mês: compras novas deste mês, no ritmo de hoje
  let previsao = null;
  const hojeI = hojeIso();
  if (temAno && c === cicloHoje()) {
    const dia = +hojeI.slice(8), dm = diasNoMes(c);
    const novas = soma(D().lancamentos.filter((l) => l.data && l.data.slice(0, 7) === c && l.data <= hojeI && l.parcelaInicial === 1 && l.valor > 0), (l) => l.valor * Math.min(1, l.parcelas));
    if (dia >= 3 && dia < dm && novas > 0) {
      const porDia = novas / dia;
      const aMais = r2(porDia * (dm - dia));
      previsao = { porDia, aMais, sobra: r2(sobra - aMais) };
    }
  }
  const Dv = dividaParcelada();
  const cats = [...cAtual.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxCat = cats.length ? cats[0][1] : 1;
  // Novidades do Início: patrimônio, empréstimos, limites, filho, últimos lançamentos
  const P = patrimonio();
  const emprestimosAbertos = D().emprestimos.map(infoEmprestimo).filter((x) => !x.quitado);
  emprestimosAbertos.filter((x) => x.atrasado).forEach((x) => avisos.push(["🤝", `Empréstimo de <b>${esc(x.e.nome)}</b> passou da data combinada (${dataBr(x.e.prevista)}) — falta ${brl(x.falta)}`]));
  const limitesK = cartoesAtivos().map((k) => ({ k, u: usoCartao(k) })).filter((x) => x.u.limite > 0);
  limitesK.filter((x) => x.u.pct >= 85).forEach((x) => avisos.push(["💳", `${ehBeneficio(x.k) ? "Benefício" : "Limite do"} <b>${esc(x.k.nome)}</b> ${ehBeneficio(x.k) ? "do mês" : ""} em ${x.u.pct}% — sobra ${brl(x.u.livre)}`]));
  const acomp = listaAcompanhar().map((n) => { const ms = gastosDe(n, +c.slice(0, 4)); const m = ms.find((x) => x.c === c); return { n, mes: m ? m.total : 0, ano: r2(soma(ms, (x) => x.total)) }; });
  const ultimos = [...D().lancamentos].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 5);
  const desatualizados = investAtivos().filter((i) => !i.atualizadoEm || diasAte(i.atualizadoEm) < -35);
  if (desatualizados.length) avisos.push(["📈", `${desatualizados.length === 1 ? `O saldo de <b>${esc(desatualizados[0].nome)}</b> não é atualizado` : `${desatualizados.length} saldos de investimentos não são atualizados`} há mais de um mês. <a class="link" href="#/investimentos">Atualizar</a>`]);

  $("#view").innerHTML = `
    <section class="atalhos-inicio">
      <button type="button" class="atalho-btn atalho-btn--gasto" data-action="novo-lancamento"><span>➖</span>Novo gasto</button>
      <button type="button" class="atalho-btn atalho-btn--receita" data-action="nova-receita"><span>➕</span>Nova receita</button>
      <button type="button" class="atalho-btn" data-action="lancar-rapido"><span>⚡</span>Lançar rápido</button>
      <button type="button" class="atalho-btn" data-action="novo-emprestimo"><span>🤝</span>Emprestei</button>
      <a class="atalho-btn" href="#/agenda"><span>📅</span>Agenda${(() => { const n = eventosAgenda(7).filter((e) => (e.atrasado || !e.paga) && e.v).length; return n ? ` <em class="atalho-badge">${n}</em>` : ""; })()}</a>
      <button type="button" class="atalho-btn" data-action="buscar"><span>🔎</span>Buscar</button>
      <a class="atalho-btn" href="#/painel"><span>📊</span>Painel</a>
      <a class="atalho-btn" href="#/investimentos"><span>💰</span>Patrimônio</a>
    </section>
    <section class="kpis">
      <a class="card kpi kpi--btn" href="#/investimentos"><span>💰 Patrimônio</span><b class="num">${brl(P.total)}</b><small>guardado ${brl(P.guardado)} · FGTS ${brl(P.fgts)}</small></a>
      <a class="card kpi kpi--btn" href="#/emprestimos"><span>🤝 Emprestado</span><b class="num">${brl(P.emprestado)}</b><small>${emprestimosAbertos.length ? `${emprestimosAbertos.length} a receber` : "nada em aberto"}</small></a>
      <a class="card kpi kpi--btn" href="#/fechamento?c=${c}"><span>📥 A receber no mês</span><b class="num">${brl(R.aReceber)}</b><small>já recebido ${brl(R.recebido)}</small></a>
      ${acomp.map((x) => `<a class="card kpi kpi--btn" href="#/acompanhar?n=${encodeURIComponent(x.n)}&a=${c.slice(0, 4)}"><span>👶 ${esc(x.n)}</span><b class="num">${brl(x.mes)}</b><small>no mês · ${brl(x.ano)} no ano</small></a>`).join("")}
    </section>`;
  $("#view").insertAdjacentHTML("beforeend", `
    <section class="card hero hero--${nivel}">
      ${sobra === null ? `
        <div class="hero__main"><span>Minha parte em ${MESES[+c.slice(5) - 1]}</span><b class="hero__valor num">${brl(R.minha)}</b>
          <small>Para ver quanto sobra, cadastre suas receitas no <a class="inline-link" href="#/ano">Ano</a>.</small></div>`
      : `
        <div class="hero__main"><span>Sobra de ${MESES[+c.slice(5) - 1]}</span><b class="hero__valor num ${sobra < 0 ? "neg" : ""}">${brl(sobra)}</b>
          <small>Entrou <b class="num">${brl(entrou)}</b> · Saiu <b class="num">${brl(saiu)}</b></small></div>
        <div class="hero__medidor">
          <div class="medidor" role="img" aria-label="Gastou ${pct ?? 0}% do que entrou"><i style="width:${Math.min(100, pct ?? 0)}%"></i>${pct > 100 ? `<em style="left:${(100 / pct) * 100}%"></em>` : ""}</div>
          <small>${pct === null ? "Sem receitas lançadas neste mês" : `Gastou <b>${pct}%</b> do que entrou ${nivel === "bom" ? "· 👍 dentro do orçamento" : nivel === "atencao" ? "· ⚠️ perto do limite" : "· 🚨 gastou mais do que entrou"}`}</small>
          ${previsao ? `<small class="hero__previsao">🔮 No ritmo atual (${brl(previsao.porDia)}/dia em compras novas), você deve gastar mais ~${brl(previsao.aMais)} até o fim do mês. <b>Sobra estimada: <span class="num ${previsao.sobra < 0 ? "neg" : ""}">${brl(previsao.sobra)}</span></b></small>` : ""}
        </div>`}
      ${Dv.total > 0 ? `<a class="hero__divida" href="#/historico?c=${c}">💳 Parcelas a vencer nos próximos meses: <b class="num">${brl(Dv.total)}</b> (sua parte ${brl(Dv.minha)}) · tudo termina em ${curtoCiclo(Dv.ultimoFim)} ›</a>` : ""}
    </section>

    ${avisos.length ? `<div class="card avisos"><div class="card__head"><h2>Avisos</h2></div><ul class="card__body avisos__lista">${avisos.map(([ic, t]) => `<li><span class="avisos__ic">${ic}</span><span>${t}</span></li>`).join("")}</ul></div>` : ""}

    <section class="grid-2 grid-2--igual">
      <div class="card">
        <div class="card__head"><div><h2>Faturas do mês</h2><p>${faturas.length ? `Total ${brl(soma(faturas, (f) => f.v))}` : "Nenhuma fatura com gastos"}</p></div>
          <a class="btn btn--ghost btn--sm" href="#/lancamentos?c=${c}">Ver gastos</a></div>
        <div class="card__body">
          ${faturas.length ? `<div class="list">${faturas.map((f) => `
            <div class="list__item fatura-linha ${f.paga ? "is-off" : ""}" style="--k:${f.k.cor}">
              <span class="kbolha"></span>
              <div class="grow"><b>${esc(nomeCartao(f.k))}</b><small>vence ${dataBr(f.venc)}${f.paga ? " · paga ✓" : f.d < 0 ? " · <span class='gain'>vencida</span>" : f.d <= 3 ? ` · <b>${f.d === 0 ? "hoje" : `em ${f.d} dias`}</b>` : ""}</small></div>
              <b class="num">${brl(f.v)}</b>
              <button type="button" class="btn btn--ghost btn--sm" data-action="fatura-paga" data-id="${f.k.id}">${f.paga ? "Desfazer" : "Paguei"}</button>
            </div>`).join("")}</div>`
            : cartoesAtivos().length ? `<p class="muted">Lance gastos ou importe a fatura do banco para ver aqui.</p>`
            : `<p class="muted">Cadastre seus cartões (Nubank, Bradesco…) em <a class="inline-link" href="#/ajustes">Ajustes</a> para ver cada fatura com a data de vencimento.</p>`}
        </div>
      </div>
      <div class="card">
        <div class="card__head"><div><h2>Quem me deve</h2><p>${devedores.length ? `Total ${brl(totalDev)}` : "Ninguém devendo 🎉"}</p></div>
          <span class="row-btns">${devedores.length ? `<button type="button" class="btn btn--ghost btn--sm btn--whats" data-action="enviar-grupo" title="Uma mensagem com a dívida de todos, para o grupo">${ICON_WHATS}<span>Grupo</span></button>` : ""}${devedores.length > 1 ? `<button type="button" class="btn btn--ghost btn--sm btn--whats" data-action="cobrar-todos">${ICON_WHATS}<span>Cobrar todos</span></button>` : ""}<a class="btn btn--ghost btn--sm" href="#/fechamento?c=${c}">Ver fechamento</a></span></div>
        <div class="card__body">
          ${devedores.length ? `<div class="list">${devedores.map((d) => `
            <div class="list__item">
              <span class="avatar avatar--cor cor-${esc(d.r.pessoa.cor)}">${esc(iniciais(d.r.pessoa.nome))}</span>
              <a class="grow" href="#/pessoa/${d.r.id}?c=${c}"><b>${esc(d.r.pessoa.nome)}</b><small>${d.antes > 0.009 ? `<span class="gain">${brl(d.antes)} atrasado</span>` : "deste mês"}</small></a>
              <b class="num">${brl(d.total)}</b>
              <button type="button" class="icon-btn btn--whats" data-action="whats" data-pessoa="${d.r.id}" title="Cobrar no WhatsApp" aria-label="Cobrar ${esc(d.r.pessoa.nome)}">${ICON_WHATS}</button>
            </div>`).join("")}</div>` : `<p class="muted">Todo mundo pagou o que devia.</p>`}
        </div>
      </div>
    </section>

    ${(() => {
      const metas = D().metas.filter((m) => m.ativo).map(infoMeta);
      return `<div class="card">
        <div class="card__head"><div><h2>🎯 Metas de economia</h2><p>${metas.length ? `Guardado ${brl(soma(metas, (x) => x.guardado))} de ${brl(soma(metas, (x) => x.m.alvo))}` : "Junte dinheiro para um objetivo"}</p></div>
          <span class="row-btns">${metas.length ? `<a class="btn btn--ghost btn--sm" href="#/metas">Ver todas</a>` : ""}<button type="button" class="btn btn--ghost btn--sm" data-action="nova-meta">+ Meta</button></span></div>
        <div class="card__body">${metas.length ? `<div class="metas metas--inicio">${metas.slice(0, 3).map((x) => cartaoMeta(x, true)).join("")}</div>`
          : `<p class="muted">Ex.: reserva de emergência, viagem, trocar de carro. O sistema calcula quanto guardar por mês para chegar no prazo.</p>`}</div>
      </div>`;
    })()}

    <div class="card">
      <div class="card__head"><div><h2>Para onde foi o dinheiro</h2><p>Maiores categorias de ${MESES[+c.slice(5) - 1]}</p></div>
        <button type="button" class="btn btn--ghost btn--sm" data-action="limites">${limites.size ? "Editar limites" : "Definir limites"}</button></div>
      ${usoLimites.length ? `<div class="card__body limites">${usoLimites.map((x) => `
        <div class="limite ${x.pct > 100 ? "limite--ruim" : x.pct >= 80 ? "limite--atencao" : ""}">
          <span>${iconeCat(x.cat)} ${esc(nomeCat(x.cat))}</span>
          <span class="medidor medidor--sm"><i style="width:${Math.min(100, x.pct)}%"></i></span>
          <small><b class="num">${brl(x.v)}</b> de ${brl(x.lim)} · ${x.pct}%</small>
        </div>`).join("")}</div>` : ""}
      <div class="card__body">
        ${cats.length ? `<div class="barras barras--valor">${cats.map(([id, v]) => `
          <a class="barra" href="#/lancamentos?c=${c}" data-filtro-cat="${id}"><span>${iconeCat(id)} ${esc(nomeCat(id))}</span><span class="barra__trilho barra__trilho--azul"><i style="width:${Math.max(2, (v / maxCat) * 100)}%"></i></span><b class="num">${brl(v)}</b></a>`).join("")}</div>`
          : `<p class="muted">Sem gastos neste mês.</p>`}
      </div>
    </div>

    <section class="grid-2 grid-2--igual">
      <div class="card">
        <div class="card__head"><div><h2>💳 Limite dos cartões</h2><p>${limitesK.length ? `Disponível no total: ${brl(soma(limitesK.filter((x) => !ehBeneficio(x.k)), (x) => x.u.livre))}` : "Cadastre o limite de cada cartão em Ajustes"}</p></div>
          <a class="btn btn--ghost btn--sm" href="#/ajustes">Ajustes</a></div>
        <div class="card__body">${limitesK.length ? `<div class="limites">${limitesK.map((x) => `
          <div class="limite ${x.u.pct > 100 ? "limite--ruim" : x.u.pct >= 80 ? "limite--atencao" : ""}">
            <span><span class="kchip" style="--k:${x.k.cor}"><i></i>${ehBeneficio(x.k) ? "🍽️ " : ""}${esc(nomeCartao(x.k))}</span></span>
            <span class="medidor medidor--sm"><i style="width:${Math.min(100, x.u.pct)}%"></i></span>
            <small>${ehBeneficio(x.k) ? "usado no mês" : "usado"} <b class="num">${brl(x.u.usado)}</b> de ${brl(x.u.limite)} · livre <b class="num">${brl(x.u.livre)}</b></small>
          </div>`).join("")}</div>` : `<p class="muted">Edite um cartão em <a class="inline-link" href="#/ajustes">Ajustes</a> e informe o limite. O sistema acompanha quanto já foi usado conforme você lança os gastos (e libera quando marca a fatura como paga).</p>`}</div>
      </div>
      <div class="card">
        <div class="card__head"><div><h2>🕑 Últimos lançamentos</h2><p>O que foi cadastrado por último</p></div><a class="btn btn--ghost btn--sm" href="#/lancamentos?c=${c}">Ver todos</a></div>
        <div class="card__body">${ultimos.length ? `<div class="list">${ultimos.map((l) => `
          <button type="button" class="list__item list__item--btn" data-busca="lanc" data-id="${l.id}"><span class="desc__ic">${iconeCat(l.categoria)}</span>
            <span class="grow"><b>${esc(l.descricao)}</b><small>${l.data ? dataBr(l.data) : ""} · ${cartao(l.cartaoId) ? esc(cartao(l.cartaoId).nome) : "sem cartão"}${l.parcelas > 1 ? ` · ${l.parcelas}×` : ""} · ${esc(ids(l.participantes).map(nomePessoa).join(", "))}</small></span>
            <b class="num ${l.valor < 0 ? "loss" : ""}">${brl(l.valor)}</b></button>`).join("")}</div>` : `<p class="muted">Nada lançado ainda.</p>`}</div>
      </div>
    </section>`);
}
