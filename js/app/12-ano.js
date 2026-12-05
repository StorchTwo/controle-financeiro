// Tela Ano (planilha de controle anual), gráficos, celular mês a mês e copiar mês.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Tela: Ano (planilha de controle anual)
// Receitas, despesas fixas e despesas variáveis (cartões) mês a mês,
// com balanço e acumulado. Linhas podem puxar valores do fechamento.
// ==========================================================
let ano = new Date().getFullYear();
const SECOES = [
  ["receita", "Entrada: receitas"],
  ["fixa", "Saída: despesas fixas"],
  ["variavel", "Saída: despesas variáveis"],
];
const mesesDoAno = (a) => Array.from({ length: 12 }, (_, i) => `${a}-${pad(i + 1)}`);
const fmtN = (v) => (v ? r2(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const linhasAtivas = (tipo) => D().linhas.filter((l) => l.tipo === tipo && l.ativo).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

function nomeOrigem(o) {
  if (o.startsWith("cartao:")) return `Fatura do ${nomeCartao(cartao(o.slice(7)))} (sem as suas despesas fixas)`;
  if (o === "fech-total") return "Total do fechamento";
  if (o === "fech-minha") return "Minha parte do fechamento";
  if (o.startsWith("pag:")) return `Recebido de ${nomePessoa(o.slice(4))}`;
  if (o.startsWith("fixa:")) return "Sua parte desta despesa fixa";
  return "Manual";
}

function calcAno(a) {
  const meses = mesesDoAno(a);
  const cache = new Map();
  const res = (m) => { if (!cache.has(m)) cache.set(m, resumo(m)); return cache.get(m); };
  // Fixas do Você no mês: já entram em "Saída: despesas fixas", então saem das linhas de cartão/fechamento
  const me = eu();
  const minhasFixas = (m) => res(m).itens.filter((i) => i.tipo === "fixa" && me && i.ids.includes(me.id));
  const auto = (o, m) => {
    if (o === "fech-total") return r2(res(m).total - soma(minhasFixas(m), (i) => i.valor));
    if (o === "fech-minha") return r2(res(m).minha - soma(minhasFixas(m), (i) => i.parte));
    if (o.startsWith("pag:")) { const pid = o.slice(4); return r2(soma(D().pagamentos.filter((g) => g.ciclo === m && g.pessoaId === pid), (g) => g.valor)); }
    if (o.startsWith("cartao:")) { const k = o.slice(7); return r2((res(m).faturas.get(k) || 0) - soma(minhasFixas(m).filter((i) => i.cartaoId === k), (i) => i.valor)); }
    if (o.startsWith("fixa:")) return minhaParteFixa(res(m), o.slice(5));
    return 0;
  };
  const doVoce = fixasDoVoceNoAno(a, res);
  const sec = {};
  for (const [tipo] of SECOES) {
    const base = linhasAtivas(tipo).map((l) => (tipo === "fixa" && !l.origem && doVoce.porNome.has(chaveNome(l.nome)) ? { ...l, origem: `fixa:${doVoce.porNome.get(chaveNome(l.nome)).id}` } : l));
    if (tipo === "fixa") {
      const ligadas = new Set(base.map((l) => l.origem));
      doVoce.lista.filter((fx) => !ligadas.has(`fixa:${fx.id}`)).forEach((fx) => base.push({
        id: `fx:${fx.id}`, nome: fx.descricao, detalhe: detalheFixaAno(fx, a), cor: "", origem: `fixa:${fx.id}`, virtual: true }));
    }
    const linhas = base.map((l) => {
      const cel = meses.map((m) => {
        // Automático quando há lançamentos naquele mês; senão vale o valor digitado (meses antigos)
        const av = l.origem ? auto(l.origem, m) : 0;
        if (av || l.virtual) return { auto: true, v: av };
        const v = Store.get("valores", `${l.id}_${m}`);
        if (v) return { auto: false, v: v.valor };
        const fx = valorFixoEm(l, m);
        return { auto: false, v: fx, fixo: fx !== null };
      });
      return { l, cel, total: r2(soma(cel, (c) => c.v)) };
    });
    const porMes = meses.map((_, i) => r2(soma(linhas, (x) => x.cel[i].v)));
    sec[tipo] = { linhas, porMes, total: r2(soma(porMes)) };
  }
  const balanco = meses.map((_, i) => r2(sec.receita.porMes[i] - sec.fixa.porMes[i] - sec.variavel.porMes[i]));
  let acc = 0;
  const acumulado = balanco.map((b) => (acc = r2(acc + b)));
  return { a, meses, sec, balanco, acumulado, total: r2(soma(balanco)) };
}

// ---------- Despesas fixas do "Você" puxadas sozinhas para o Ano ----------
const chaveNome = (n) => String(n || "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** Sua parte de uma despesa fixa no mês (0 se não vale naquele mês ou se você não participa). */
function minhaParteFixa(R, fixaId) {
  const me = eu();
  const it = me && R.itens.find((i) => i.tipo === "fixa" && i.id === fixaId);
  return it && it.ids.includes(me.id) ? r2(it.parte) : 0;
}
/**
 * Todas as fixas em que o Você participa e que têm valor em algum mês do ano.
 * Para não contar duas vezes, as linhas automáticas de cartão e de fechamento descontam essas fixas (ver calcAno).
 */
function fixasDoVoceNoAno(a, res) {
  const me = eu();
  const participa = (fx) => { const q = ids(fx.participantes).filter((id) => pessoa(id)); return me && (q.length ? q.includes(me.id) : true); };
  // Também as que ainda vão começar (ou já seguem ativas): a linha aparece, com os meses vazios até o início
  const ativaNoAno = (fx) => fx.ativo && fx.inicio && participa(fx) && (!fx.fim || fx.fim >= `${a}-01`);
  const lista = D().fixas.filter((fx) => ativaNoAno(fx) || mesesDoAno(a).some((m) => minhaParteFixa(res(m), fx.id) > 0))
    .sort((x, y) => x.descricao.localeCompare(y.descricao));
  const porNome = new Map();
  lista.forEach((fx) => { if (!porNome.has(chaveNome(fx.descricao))) porNome.set(chaveNome(fx.descricao), fx); });
  return { lista, porNome };
}
function detalheFixaAno(fx, a) {
  const outros = ids(fx.participantes).filter((id) => pessoa(id) && !(eu() && eu().id === id));
  const txt = outros.length ? `sua parte · com ${outros.map(nomePessoa).join(", ")}` : "despesa fixa";
  return fx.inicio > `${a}-01` ? `começa em ${curtoCiclo(fx.inicio)} · ${txt}` : txt;
}

/** Mapa "chave → valor" de todos os totais, para atualizar a tela sem redesenhar a tabela. */
function totaisAno(C) {
  const t = {};
  for (const [tipo] of SECOES) {
    const s = C.sec[tipo];
    s.linhas.forEach((x) => { t[`r:${x.l.id}`] = x.total; });
    s.porMes.forEach((v, i) => { t[`s:${tipo}:${i}`] = v; t[`z:${tipo}:${i}`] = v; });
    t[`s:${tipo}:ano`] = s.total; t[`z:${tipo}:ano`] = s.total;
    t[`k:${tipo}`] = s.total;
  }
  C.balanco.forEach((v, i) => { t[`b:${i}`] = v; });
  C.acumulado.forEach((v, i) => { t[`a:${i}`] = v; });
  t["b:ano"] = C.total; t["a:ano"] = C.total; t["k:balanco"] = C.total;
  return t;
}

// ---------- Pago / em aberto nas saídas do Ano ----------
/** A conta daquela linha já foi paga no mês m? Cartões usam a mesma marca de "fatura paga". */
function linhaPaga(l, m) {
  if (l.origem && l.origem.startsWith("cartao:")) { const k = cartao(l.origem.slice(7)); return k ? faturaPaga(k, m) : false; }
  return ids((Store.get("ciclos", m) || {}).anoPagos).includes(l.id);
}
/** Classe e bolinha de situação de uma célula de saída com valor. */
function situacaoCel(l, m, v, hojeMes) {
  if (!v || v <= 0) return { cls: "", dot: "" };
  const pago = linhaPaga(l, m);
  const st = pago ? "pago" : m < hojeMes ? "atrasado" : m === hojeMes ? "aberto" : "futuro";
  const txt = { pago: "Pago ✓ (clique para marcar em aberto)", atrasado: "Em aberto — mês passado! (clique para marcar como pago)", aberto: "Em aberto este mês (clique para marcar como pago)", futuro: "Ainda vai vencer (clique para marcar como pago)" }[st];
  return { cls: `st-${st}`, dot: `<button type="button" class="st-dot" data-action="ano-pago" data-l="${esc(l.id)}" data-m="${m}" title="${txt}" aria-label="${esc(l.nome)} ${MESES[+m.slice(5) - 1]}: ${txt}">${pago ? "✓" : ""}</button>` };
}
async function alternarAnoPago(linhaId, m) {
  const l = linhaId.startsWith("fx:") ? { id: linhaId, origem: "" } : Store.get("linhas", linhaId);
  if (!l) return;
  const c = Store.get("ciclos", m) || { id: m };
  let dados;
  if (l.origem && l.origem.startsWith("cartao:")) {
    const kid = l.origem.slice(7);
    const lista = ids(c.faturasPagas);
    dados = { faturasPagas: (lista.includes(kid) ? lista.filter((x) => x !== kid) : [...lista, kid]).join(",") };
  } else {
    const lista = ids(c.anoPagos);
    dados = { anoPagos: (lista.includes(l.id) ? lista.filter((x) => x !== l.id) : [...lista, l.id]).join(",") };
  }
  const wrap = $(".planilha-wrap");
  const sx = wrap ? wrap.scrollLeft : 0, sy = window.scrollY;
  await tarefa(() => Store.salvar("ciclos", { ...c, id: m, ...dados }));
  telaAno();
  const w2 = $(".planilha-wrap");
  if (w2) w2.scrollLeft = sx;
  window.scrollTo(0, sy);
}
/** Marca todas as saídas do mês i como pagas (ou, se já estão todas pagas, como em aberto). */
async function alternarMesPago(i) {
  const C = calcAno(ano);
  const m = C.meses[i];
  const linhas = ["fixa", "variavel"].flatMap((t) => C.sec[t].linhas).filter((x) => x.cel[i].v > 0).map((x) => x.l);
  if (!linhas.length) return;
  const todas = linhas.every((l) => linhaPaga(l, m));
  const c = Store.get("ciclos", m) || { id: m };
  const faturas = new Set(ids(c.faturasPagas)), anoP = new Set(ids(c.anoPagos));
  for (const l of linhas) {
    const alvo = l.origem && l.origem.startsWith("cartao:") ? faturas : anoP;
    const id = l.origem && l.origem.startsWith("cartao:") ? l.origem.slice(7) : l.id;
    if (todas) alvo.delete(id); else alvo.add(id);
  }
  const wrap = $(".planilha-wrap");
  const sx = wrap ? wrap.scrollLeft : 0;
  await tarefa(() => Store.salvar("ciclos", { ...c, id: m, faturasPagas: [...faturas].join(","), anoPagos: [...anoP].join(",") }),
    todas ? `${cap(MESES[i])}: saídas marcadas como em aberto.` : `${cap(MESES[i])}: todas as saídas marcadas como pagas ✓`);
  telaAno();
  const w2 = $(".planilha-wrap");
  if (w2) w2.scrollLeft = sx;
}

/** Quantas saídas do mês i já estão pagas */
function contagemPagos(C, i, hojeMes) {
  let total = 0, pagos = 0;
  for (const tipo of ["fixa", "variavel"]) for (const x of C.sec[tipo].linhas) {
    if (x.cel[i].v > 0) { total++; if (linhaPaga(x.l, C.meses[i])) pagos++; }
  }
  return { total, pagos };
}

let sincronizandoAno = false;
function telaAno() {
  // Cartões de Ajustes viram as linhas de despesas variáveis (mesmo nome, cor e ordem)
  if (D().linhas.length && !sincronizandoAno && mudancasCartoesAno().length) {
    sincronizandoAno = true;
    sincronizarCartoesAno()
      .then(() => { sincronizandoAno = false; if (location.hash.startsWith("#/ano")) telaAno(); })
      .catch((e) => toast(e.message, true)); // se falhar, não tenta de novo até recarregar a página
  }
  const C = calcAno(ano);
  const T = totaisAno(C);
  const hojeMes = hojeIso().slice(0, 7);
  topo("Planilha de controle — entradas, saídas e balanço de cada mês", `Controle ${ano}`, `
    <div class="ciclo-nav" role="group" aria-label="Mudar ano">
      <button type="button" class="icon-btn" data-ano="-1" aria-label="Ano anterior">‹</button>
      <button type="button" class="ciclo-nav__label" data-action="ano-hoje">${ano}</button>
      <button type="button" class="icon-btn" data-ano="1" aria-label="Próximo ano">›</button>
    </div>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="importar-ano">Importar Excel</button>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="relatorio-ir">Relatório IR</button>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="exportar-ano">Exportar CSV</button>
    <button type="button" class="btn btn--primary" data-action="nova-linha">+ Linha</button>`);

  if (!D().linhas.length) {
    $("#view").innerHTML = `<div class="card"><div class="empty">
      <div class="empty__icon">📅</div><h3>Monte sua planilha de controle anual</h3>
      <p>Receitas, despesas fixas e cartões mês a mês, com balanço e acumulado calculados sozinhos.</p>
      <div class="row">
        <button type="button" class="btn btn--primary" data-action="exemplo-ano" data-valores="1">Carregar um ano de exemplo</button>
        <button type="button" class="btn btn--ghost" data-action="exemplo-ano">Criar só as linhas (sem valores)</button>
        <button type="button" class="btn btn--ghost" data-action="importar-ano">Importar minha planilha Excel</button>
      </div>
      <p class="hint">O exemplo cria linhas comuns (Salário, Aluguel, Nubank, Bradesco…) com valores fictícios, no ano ${ano}.</p>
    </div></div>`;
    return;
  }

  const k = (chave, extra = "") => `data-t="${chave}" class="r num ${extra} ${T[chave] < 0 ? "neg" : ""}"`;
  const cab = `<tr><th class="pl-nome">Planilha de controle</th>${C.meses.map((m, i) => { const cp = contagemPagos(C, i, hojeMes); return `<th class="r ${m === hojeMes ? "is-mes" : ""}"><span class="th-mes">${MESES_C[i]}<button type="button" class="th-copiar" data-action="copiar-mes" data-i="${i}" title="Preencher ${MESES[i]} com os valores de ${i ? MESES[i - 1] : "dezembro"}" aria-label="Copiar mês anterior para ${MESES[i]}">⧉</button></span>${cp.total ? `<button type="button" class="th-pagos ${cp.pagos === cp.total ? "is-ok" : m < hojeMes ? "is-late" : ""}" data-action="ano-pagar-mes" data-i="${i}" title="${cp.pagos} de ${cp.total} saídas pagas — clique para marcar ${cp.pagos === cp.total ? "todas como em aberto" : "todas como pagas"}">${cp.pagos}/${cp.total} pagas</button>` : ""}</th>`; }).join("")}<th class="r pl-tot">Total do ano</th></tr>`;
  if (window.matchMedia("(max-width: 760px)").matches) return telaAnoCelular(C, T, k);
  const secoes = SECOES.map(([tipo, titulo]) => {
    const s = C.sec[tipo];
    const saida = tipo !== "receita";
    return `<tbody class="sec sec--${tipo}">
      <tr class="sec__head"><th class="pl-nome">${titulo}</th><td colspan="13"><button type="button" class="link" data-action="nova-linha" data-tipo="${tipo}">+ linha</button></td></tr>
      ${s.linhas.map((x) => `<tr>
        <th class="pl-nome"><button type="button" class="pl-linha" data-action="editar-linha" data-id="${x.l.id}" title="Editar linha">
          <i style="${x.l.cor ? `background:${x.l.cor}` : ""}" class="${x.l.cor ? "" : "sem-cor"}"></i><span>${esc(x.l.nome)}${x.l.detalhe ? ` <small>${esc(x.l.detalhe)}</small>` : ""}</span></button></th>
        ${x.cel.map((c, i) => { const st = saida ? situacaoCel(x.l, C.meses[i], c.v, hojeMes) : { cls: "", dot: "" }; return c.auto
          ? `<td class="r num pl-auto pl-st ${st.cls} ${C.meses[i] === hojeMes ? "is-mes" : ""}" title="${esc(nomeOrigem(x.l.origem))} (automático)">${st.dot}${fmtN(c.v)}</td>`
          : `<td class="pl-cel pl-st ${st.cls} ${C.meses[i] === hojeMes ? "is-mes" : ""}">${st.dot}${celInput(x.l, C.meses[i], c)}</td>`; }).join("")}
        <td ${k(`r:${x.l.id}`, "pl-tot")}>${fmtN(T[`r:${x.l.id}`])}</td></tr>`).join("")}
      ${!s.linhas.length ? `<tr><th class="pl-nome muted">Nenhuma linha</th><td colspan="13"></td></tr>` : ""}
      <tr class="sec__total"><th class="pl-nome">Total</th>${C.meses.map((_, i) => `<td ${k(`s:${tipo}:${i}`)}>${fmtN(T[`s:${tipo}:${i}`])}</td>`).join("")}<td ${k(`s:${tipo}:ano`, "pl-tot")}>${fmtN(T[`s:${tipo}:ano`])}</td></tr>
    </tbody>`;
  }).join("");
  const resumoLinha = (rot, pref, cls = "") => `<tr class="${cls}"><th class="pl-nome">${rot}</th>${C.meses.map((_, i) => `<td ${k(`${pref}:${i}`)}>${fmtN(T[`${pref}:${i}`]) || "0,00"}</td>`).join("")}<td ${k(`${pref}:ano`, "pl-tot")}>${fmtN(T[`${pref}:ano`]) || "0,00"}</td></tr>`;

  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi"><span>Receitas no ano</span><b class="num" data-t="k:receita" data-brl>${brl(T["k:receita"])}</b></div>
      <div class="card kpi"><span>Despesas fixas</span><b class="num" data-t="k:fixa" data-brl>${brl(T["k:fixa"])}</b></div>
      <div class="card kpi"><span>Despesas variáveis</span><b class="num" data-t="k:variavel" data-brl>${brl(T["k:variavel"])}</b></div>
      <div class="card kpi kpi--destaque"><span>Balanço do ano</span><b class="num ${T["k:balanco"] < 0 ? "neg" : ""}" data-t="k:balanco" data-brl>${brl(T["k:balanco"])}</b><small>Receitas − fixas − variáveis</small></div>
    </section>
    <div class="card planilha-card">
      <div class="legenda-pago">
        <b>Saídas pagas?</b> Clique na bolinha de cada valor para marcar:
        <span class="lp lp--pago"><i>✓</i> Pago</span><span class="lp lp--aberto"><i></i> Em aberto (este mês)</span><span class="lp lp--atrasado"><i></i> Em aberto (mês que já passou)</span><span class="lp lp--futuro"><i></i> Ainda vai vencer</span>
        <small class="muted">Nos cartões, é a mesma marca de "fatura paga".</small>
      </div>
      <div class="table-wrap planilha-wrap"><table class="planilha">
        <thead>${cab}</thead>
        ${secoes}
        <tbody class="sec sec--resumo">
          <tr class="sec__head"><th class="pl-nome">Total</th><td colspan="13"></td></tr>
          ${resumoLinha("Receita", "z:receita")}${resumoLinha("Fixo", "z:fixa")}${resumoLinha("Variável", "z:variavel")}
          ${resumoLinha("Balanço", "b", "pl-balanco")}${resumoLinha("Acumulado", "a", "pl-acumulado")}
        </tbody>
      </table></div>
      <p class="hint planilha-dica">Clique numa célula e digite o valor (Enter desce para a linha de baixo). Dá para <b>colar direto do Excel</b> vários meses e linhas de uma vez. Células em itálico vêm sozinhas do fechamento. Suas <b>despesas fixas</b> (Ajustes → Despesas fixas) entram sozinhas em <i>Saída: despesas fixas</i>, com a sua parte de cada mês.</p>
    </div>
    ${blocoGraficosAno(C)}`;
  ligarGrafico();
  ligarCelulas();
}

const blocoGraficosAno = (C) => `
    <section class="grid-2 grid-2--igual">
      <div class="card">
        <div class="card__head"><div><h2>Balanço de cada mês</h2><p>Acima da linha sobrou dinheiro; abaixo, faltou</p></div></div>
        <div class="card__body" id="graficoAno">${graficoBalanco(C)}</div>
      </div>
      <div class="card">
        <div class="card__head"><div><h2>Acumulado no ano</h2><p>Quanto sobrou somando os meses até ali</p></div></div>
        <div class="card__body" id="graficoAcum">${graficoAcumulado(C)}</div>
      </div>
    </section>`;

/** Campo de uma célula editável (valor digitado, valor fixo em itálico, ou vazio) */
function celInput(l, m, c) {
  const txt = c.v === 0 && !c.fixo ? "0,00" : fmtN(c.v);
  return `<input class="cel ${c.fixo ? "cel--fixo" : ""}" data-l="${l.id}" data-m="${m}" value="${txt}" inputmode="decimal" autocomplete="off" aria-label="${esc(l.nome)} ${MESES[+m.slice(5) - 1]}" ${c.fixo ? 'title="Valor que se repete todo mês. Digite por cima para mudar só este mês."' : ""} />`;
}

/** Celular: um mês por vez, com setas */
let anoMes = null;
function telaAnoCelular(C, T, k) {
  if (anoMes === null) anoMes = ano === new Date().getFullYear() ? new Date().getMonth() : 0;
  const i = anoMes;
  const m = C.meses[i];
  const secoes = SECOES.map(([tipo, titulo]) => {
    const sx = C.sec[tipo];
    return `<div class="card mes-sec mes-sec--${tipo}">
      <div class="mes-sec__head"><h3>${titulo}</h3><b data-t="s:${tipo}:${i}" class="num ${T[`s:${tipo}:${i}`] < 0 ? "neg" : ""}">${fmtN(T[`s:${tipo}:${i}`]) || "0,00"}</b></div>
      ${sx.linhas.map((x) => { const c = x.cel[i]; const hm = hojeIso().slice(0, 7); const st = tipo !== "receita" ? situacaoCel(x.l, m, c.v, hm) : null; const pago = st && st.cls === "st-pago"; return `<div class="mes-linha ${st ? st.cls : ""}">
        <button type="button" class="pl-linha" data-action="editar-linha" data-id="${x.l.id}"><i style="${x.l.cor ? `background:${x.l.cor}` : ""}" class="${x.l.cor ? "" : "sem-cor"}"></i><span>${esc(x.l.nome)}</span></button>
        ${st && st.cls ? `<button type="button" class="st-pill" data-action="ano-pago" data-l="${esc(x.l.id)}" data-m="${m}">${pago ? "✓ Pago" : st.cls === "st-atrasado" ? "Atrasado" : "Em aberto"}</button>` : ""}
        <span class="planilha mes-linha__valor">${c.auto ? `<span class="num pl-auto" title="${esc(nomeOrigem(x.l.origem))}">${fmtN(c.v)}</span>` : celInput(x.l, m, c)}</span>
      </div>`; }).join("") || `<p class="muted">Nenhuma linha</p>`}
      <button type="button" class="link" data-action="nova-linha" data-tipo="${tipo}">+ linha</button>
    </div>`;
  }).join("");
  $("#view").innerHTML = `
    <div class="mes-nav">
      <button type="button" class="icon-btn" data-ano-mes="-1" aria-label="Mês anterior">‹</button>
      <b>${cap(MESES[i])} ${ano}</b>
      <button type="button" class="icon-btn" data-ano-mes="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="card mes-resumo">
      <div><span>Entrou</span><b class="num" data-t="z:receita:${i}">${fmtN(T[`z:receita:${i}`]) || "0,00"}</b></div>
      <div><span>Saiu</span><b class="num">${fmtN(r2(T[`z:fixa:${i}`] + T[`z:variavel:${i}`])) || "0,00"}</b></div>
      <div><span>Balanço</span><b class="num ${T[`b:${i}`] < 0 ? "neg" : ""}" data-t="b:${i}">${fmtN(T[`b:${i}`]) || "0,00"}</b></div>
      <div><span>Acumulado</span><b class="num ${T[`a:${i}`] < 0 ? "neg" : ""}" data-t="a:${i}">${fmtN(T[`a:${i}`]) || "0,00"}</b></div>
    </div>
    ${secoes}
    <button type="button" class="btn btn--ghost btn--block" data-action="copiar-mes" data-i="${i}">⧉ Copiar valores de ${i ? MESES[i - 1] : "dezembro"}</button>
    ${blocoGraficosAno(C)}`;
  ligarGrafico();
  ligarCelulas();
}

function graficoBalanco(C) {
  const W = 720, H = 240, ml = 64, mr = 12, mt = 14, mb = 30;
  // Escala só do tamanho necessário: de (menor valor ou 0) até (maior valor ou 0), em passos "redondos".
  const bruto = Math.max(1, Math.max(0, ...C.balanco) - Math.min(0, ...C.balanco));
  const mag = Math.pow(10, Math.floor(Math.log10(bruto / 4)));
  const passo = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => bruto / p <= 5) || 10 * mag;
  const hi = Math.max(passo, Math.ceil(Math.max(0, ...C.balanco) / passo) * passo);
  const lo = Math.floor(Math.min(0, ...C.balanco) / passo) * passo;
  const y = (v) => mt + (H - mt - mb) * (hi - v) / (hi - lo);
  const banda = (W - ml - mr) / 12, bw = Math.min(34, banda * 0.62);
  const marcas = [];
  for (let v = lo; v <= hi + passo / 2; v += passo) marcas.push(v);
  const fmtEixo = (v) => (Math.abs(v) >= 1000 ? `${v < 0 ? "−" : ""}R$ ${(Math.abs(v) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `${v < 0 ? "−" : ""}R$ ${Math.round(Math.abs(v))}`);
  const pts = [];
  const barras = C.balanco.map((v, i) => {
    const x = ml + banda * i + (banda - bw) / 2;
    const y0 = y(0), y1 = y(v);
    const topo = Math.min(y0, y1), h = Math.abs(y0 - y1);
    const rr = Math.min(4, h, bw / 2);
    // canto arredondado só na ponta do dado (longe da linha do zero)
    const d = h <= 0 ? "" : v >= 0
      ? `M${x},${y0} V${topo + rr} Q${x},${topo} ${x + rr},${topo} H${x + bw - rr} Q${x + bw},${topo} ${x + bw},${topo + rr} V${y0} Z`
      : `M${x},${y0} V${y1 - rr} Q${x},${y1} ${x + rr},${y1} H${x + bw - rr} Q${x + bw},${y1} ${x + bw},${y1 - rr} V${y0} Z`;
    pts.push({ dica: `${cap(MESES[i])} ${C.a}<br>Balanço <b>${brl(v)}</b><br>Acumulado ${brl(C.acumulado[i])}`, x: (ml + banda * i + banda / 2) / W, y: Math.min(y0, y1) / H });
    return `<g class="bar ${v < 0 ? "bar--neg" : ""} bar--atual" data-i="${i}">
      <rect class="bar__hit" x="${ml + banda * i}" y="${mt}" width="${banda}" height="${H - mt - mb}" />
      ${d ? `<path class="bar__fill" d="${d}" />` : ""}
      <text class="bar__rot" x="${x + bw / 2}" y="${H - 10}" text-anchor="middle">${MESES_C[i]}</text></g>`;
  }).join("");
  return `<div class="chart chart--barras" data-pontos='${esc(JSON.stringify(pts))}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Balanço de cada mês de ${C.a}">
      <g class="grid">${marcas.map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" />`).join("")}</g>
      <g class="axis">${marcas.map((v) => `<text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${fmtEixo(v)}</text>`).join("")}</g>
      <line class="zero" x1="${ml}" x2="${W - mr}" y1="${y(0)}" y2="${y(0)}" />
      ${barras}
    </svg><div class="tooltip"></div></div>`;
}

function atualizarTotaisAno() {
  const C = calcAno(ano);
  const T = totaisAno(C);
  $$("[data-t]").forEach((el) => {
    const v = T[el.dataset.t];
    if (v === undefined) return;
    el.textContent = el.hasAttribute("data-brl") ? brl(v) : fmtN(v) || (/^[ab]:|^z:/.test(el.dataset.t) ? "0,00" : "");
    el.classList.toggle("neg", v < 0);
  });
  const g = $("#graficoAno");
  if (g) g.innerHTML = graficoBalanco(C);
  const ga = $("#graficoAcum");
  if (ga) ga.innerHTML = graficoAcumulado(C);
  if (g || ga) ligarGrafico();
}

async function salvarCelula(inp) {
  const v = parseValor(inp.value);
  const id = `${inp.dataset.l}_${inp.dataset.m}`;
  const existe = Store.get("valores", id);
  const l = Store.get("linhas", inp.dataset.l);
  const fixo = l ? valorFixoEm(l, inp.dataset.m) : null;
  // Apagou a célula de uma linha com valor fixo: volta a valer o fixo
  const apagar = v === null || (v === 0 && fixo === null);
  const mostrar = (x, ehFixo) => { inp.value = x === 0 && !ehFixo ? "0,00" : fmtN(x); inp.classList.toggle("cel--fixo", !!ehFixo); };
  if (apagar) mostrar(fixo, fixo !== null); else mostrar(v, false);
  if (apagar && !existe) return;
  if (!apagar && !existe && fixo !== null && v === fixo) { mostrar(fixo, true); return; }
  if (existe && existe.valor === v) return;
  inp.classList.add("is-salvando");
  try {
    if (apagar) await Store.excluir("valores", id);
    else await Store.salvar("valores", { id, linhaId: inp.dataset.l, mes: inp.dataset.m, valor: v });
    atualizarTotaisAno();
  } catch (e) {
    if (e && e.code === "AUTH") return mostrarAuth(e.message);
    toast(e.message, true);
    inp.value = fmtN(existe ? existe.valor : null);
  } finally { inp.classList.remove("is-salvando"); }
}

function ligarCelulas() {
  const todas = () => $$(".planilha .cel");
  $$(".planilha .cel").forEach((inp) => {
    inp.addEventListener("focus", () => inp.select());
    inp.addEventListener("change", () => salvarCelula(inp));
    inp.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const col = todas().filter((x) => x.dataset.m === inp.dataset.m);
      const prox = col[col.indexOf(inp) + (e.key === "ArrowUp" ? -1 : 1)];
      if (prox) prox.focus(); else inp.blur();
    });
    // Colar do Excel: vários valores separados por TAB (meses) e quebra de linha (linhas)
    inp.addEventListener("paste", async (e) => {
      const txt = (e.clipboardData || window.clipboardData).getData("text");
      if (!/[\t\n]/.test(txt.trim())) return;
      e.preventDefault();
      const linhasTab = txt.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((l) => l.split("\t"));
      const ordemLinhas = [...new Set(todas().map((x) => x.dataset.l))];
      const meses = mesesDoAno(ano);
      const li = ordemLinhas.indexOf(inp.dataset.l), mi = meses.indexOf(inp.dataset.m);
      const novos = [];
      linhasTab.forEach((cols, r) => cols.forEach((s, c) => {
        const lid = ordemLinhas[li + r], m = meses[mi + c];
        const v = parseValor(s.replace(/^R\$\s*/, "").replace(/^-$/, ""));
        if (lid && m && v) novos.push({ id: `${lid}_${m}`, linhaId: lid, mes: m, valor: v });
      }));
      if (!novos.length) return;
      await tarefa(() => Store.anexar({ valores: novos }), `${novos.length} valores colados.`);
      telaAno();
    });
  });
}

function abrirLinha(l = null, tipo = "variavel") {
  const f = $("#formLinha");
  f.reset();
  l = l || { tipo, cor: "", origem: "", ativo: true };
  $("#dlgLinhaTitle").textContent = l.id ? "Editar linha" : "Nova linha";
  f.id.value = l.id || "";
  f.tipo.value = l.tipo;
  f.nome.value = l.nome || "";
  f.detalhe.value = l.detalhe || "";
  f.cor.value = l.cor || "#1d4ed8";
  f.semCor.checked = !l.cor;
  f.ativo.value = String(l.ativo !== false);
  const outros = pessoasAtivas().filter((p) => !p.voce);
  $("#linhaOrigem").innerHTML = `<option value="">Manual — digito os valores</option>
    ${cartoesAtivos().length ? `<optgroup label="Fatura do cartão">${cartoesAtivos().map((k) => `<option value="cartao:${k.id}">Fatura do ${esc(nomeCartao(k))}</option>`).join("")}</optgroup>` : ""}
    <option value="fech-total">Total do fechamento (todos os cartões)</option>
    <option value="fech-minha">Minha parte do fechamento</option>
    ${outros.length ? `<optgroup label="Pagamentos recebidos no fechamento">${outros.map((p) => `<option value="pag:${p.id}">Recebido de ${esc(p.nome)}</option>`).join("")}</optgroup>` : ""}`;
  f.origem.value = l.origem || "";
  f.valorFixo.value = l.valorFixo ? valorInput(l.valorFixo) : "";
  opcoesCiclo(f.fixoDesde, l.fixoDesde || `${ano}-01`);
  dicaOrigem();
  $("#btnExcluirLinha").hidden = !l.id;
  $("#dlgLinha").showModal();
}

function dicaOrigem() {
  const o = $("#formLinha").origem.value;
  $("#linhaOrigemHint").textContent = !o ? "Manual: você digita o valor de cada mês na tabela."
    : o.startsWith("pag:") ? "Automático: soma dos pagamentos que essa pessoa fez em cada fechamento (botão Recebi)."
    : o.startsWith("cartao:") ? "Automático: soma dos gastos lançados nesse cartão em cada fatura. Nos meses sem lançamentos, vale o valor que você digitar."
    : "Automático: vem da tela Fechamento. Nos meses sem lançamentos, vale o valor que você digitar.";
}

async function salvarLinha(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.nome.value.trim()) return toast("Informe o nome.", true);
  const existe = f.id.value ? Store.get("linhas", f.id.value) : null;
  const ordem = existe ? existe.ordem : Math.max(0, ...D().linhas.filter((l) => l.tipo === f.tipo.value).map((l) => l.ordem)) + 1;
  const novoFixo = parseValor(f.valorFixo.value) || null;
  let desde = novoFixo ? f.fixoDesde.value : "";
  await tarefa(async () => {
    // Mudou ou tirou o valor fixo: os meses que já passaram guardam o valor antigo
    if (existe && existe.valorFixo && existe.fixoDesde && novoFixo !== existe.valorFixo) {
      if (novoFixo && desde === existe.fixoDesde) desde = cicloHoje();
      const ate = addCiclo(novoFixo ? desde : cicloHoje(), -1);
      const antigos = [];
      for (let m = existe.fixoDesde, n = 0; m <= ate && n < 240; m = addCiclo(m, 1), n++) {
        if (!Store.get("valores", `${existe.id}_${m}`)) antigos.push({ id: `${existe.id}_${m}`, linhaId: existe.id, mes: m, valor: existe.valorFixo });
      }
      if (antigos.length) await Store.anexar({ valores: antigos });
    }
    await Store.salvar("linhas", { ...(existe || {}), id: f.id.value || undefined, tipo: f.tipo.value, nome: f.nome.value.trim(),
      detalhe: f.detalhe.value.trim(), cor: f.semCor.checked ? "" : f.cor.value, origem: f.origem.value, ativo: f.ativo.value === "true", ordem,
      valorFixo: novoFixo, fixoDesde: desde });
  }, novoFixo && existe && existe.valorFixo && novoFixo !== existe.valorFixo ? `Novo valor vale a partir de ${curtoCiclo(desde)}. Os meses anteriores ficaram com o antigo.` : "Linha salva.");
  $("#dlgLinha").close();
  render();
}

function exportarCsvAno() {
  const C = calcAno(ano);
  const cab = ["Planilha de controle", ...MESES.map(cap), "Total do ano"];
  const linhas = [cab];
  for (const [tipo, titulo] of SECOES) {
    const s = C.sec[tipo];
    linhas.push([titulo.toUpperCase()]);
    s.linhas.forEach((x) => linhas.push([x.l.nome + (x.l.detalhe ? ` (${x.l.detalhe})` : ""), ...x.cel.map((c) => (c.v ? csvNum(c.v) : "")), csvNum(x.total)]));
    linhas.push(["TOTAL", ...s.porMes.map(csvNum), csvNum(s.total)], []);
  }
  linhas.push(["BALANÇO", ...C.balanco.map(csvNum), csvNum(C.total)]);
  linhas.push(["ACUMULADO", ...C.acumulado.map(csvNum), csvNum(C.total)]);
  baixar(`controle-${ano}.csv`, csv(linhas), "text/csv;charset=utf-8");
}

/** Linhas (e opcionalmente valores) da "Planilha de controle" das imagens. */
async function exemploAno(comValores) {
  const ok = await confirmar(comValores ? `Carregar exemplo em ${ano}?` : "Criar as linhas?",
    comValores ? `Cria um ano de exemplo, com valores fictícios de janeiro a dezembro de ${ano}. Linhas com o mesmo nome são reaproveitadas.` : "Cria as linhas de uma planilha de controle (Salário, Aluguel, Nubank…) sem valores.", "Continuar");
  if (!ok) return;
  const _ = null;
  const DADOS = {
    receita: [
      ["Salário", "", "", [3200, 3200, 3400, 3400, 3400, 3400, 3500, 3500, 3500, 3500, 3500, _]],
      ["Adiantamento", "", "", [1200, 1200, 1300, 1300, 1300, 1300, 1300, 1400, 1400, 1400, 1400, 900]],
      ["Bruno (divide as contas)", "", "", [1100, 1150, 1200, 1250, 1100, 1050, 1300, 1150, 1200, 1250, 1300, _]],
      ["Carla (divide as contas)", "", "", [900, 950, 1000, 980, 920, 940, 1010, 960, 900, 950, 1000, _]],
      ["Dora (luz)", "", "", [300, _, _, _, _, _, _, 310, 320, 330, 300, _]],
      ["Restituição do IR", "", "", [_, _, _, _, _, _, 800, _, _, _, _, _]],
      ["Férias", "", "", [_, _, _, _, _, _, _, _, _, _, 3000, 1500]],
      ["13º salário", "", "", [_, _, _, _, _, _, _, _, _, _, 2500, 1400]],
    ],
    fixa: [
      ["Aluguel", "", "", Array(12).fill(900)],
      ["Internet", "", "", Array(12).fill(120)],
      ["Água", "", "", Array(12).fill(30)],
      ["Conta de luz", "", "", [_, 110, 240, 130, 125, 120, 115, 118, _, _, _, _]],
      ["Gás", "", "", [40, _, _, 42, 44, _, 40, 40, _, 41, _, _]],
      ["Mercado", "", "", [380, 460, 540, 450, 470, 430, 490, 520, 510, 540, 600, _]],
      ["Faculdade", "", "", [400, 400, 400, 400, 400, 400, 400, 400, 400, 400, 400, _]],
      ["Dentista", "", "", Array(12).fill(_)],
    ],
    variavel: [
      ["Nubank", "fecha 05 · vence 12", "#820ad1", [260, 150, 210, 130, 310, 900, 600, 630, 470, 540, 300, 310]],
      ["Banco do Brasil", "fecha 01 · vence 13", "#f8d117", [3, 3, 3, 3, 3, 3, 3, 3, _, _, _, _]],
      ["Bradesco", "fecha 30 · vence 15", "#cc092f", [2800, 2900, 3700, 3500, 3100, 2900, 4000, 2800, 3600, 3000, 1300, 600]],
      ["Picpay", "fecha 03 · vence 10", "#11a85f", [2100, 1900, 1850, 1150, 580, 1140, 1700, 730, 650, 2380, 2600, _]],
      ["Inter - Carla", "fecha 06 · vence 12", "#ff7a00", [1300, 1600, 1350, 1570, 1500, 1700, 1500, 870, 1350, 1370, 1800, _]],
      ["Digio - Bruno", "fecha 06 · vence 10", "#3b6fd8", Array(12).fill(_)],
      ["C6 Bank - Bruno", "fecha 09 · vence 15", "#242424", Array(12).fill(_)],
      ["Pan - Bruno", "fecha 05 · vence 13", "#4fb3e8", Array(12).fill(_)],
      ["Mercado Pago", "fecha 09 · vence 15", "#1f3c88", [_, _, _, _, _, 260, 260, _, _, _, _, _]],
    ],
  };
  const linhas = [], valores = [], cartoes = [];
  const meses = mesesDoAno(ano);
  for (const tipo of Object.keys(DADOS)) {
    DADOS[tipo].forEach(([nome, detalhe, cor, vals], i) => {
      const ex = D().linhas.find((l) => l.tipo === tipo && l.nome.toLowerCase() === nome.toLowerCase());
      const id = ex ? ex.id : Store.uid();
      // Cartões da planilha viram cartões de verdade, ligados à linha do Ano
      let origem = ex ? ex.origem : "";
      const m = tipo === "variavel" && !origem ? detalhe.match(/fecha (\d+) · vence (\d+)/) : null;
      if (m) {
        const [nm, tit = ""] = nome.split(" - ");
        let k = D().cartoes.concat(cartoes).find((x) => x.nome.toLowerCase() === nm.toLowerCase() && (x.titular || "").toLowerCase() === tit.toLowerCase());
        if (!k) { k = { id: Store.uid(), nome: nm, titular: tit, fechamento: +m[1], vencimento: +m[2], cor, ativo: true, ordem: D().cartoes.length + cartoes.length + 1 }; cartoes.push(k); }
        origem = `cartao:${k.id}`;
      }
      if (!ex) linhas.push({ id, tipo, nome, detalhe, cor, origem, ordem: i + 1, ativo: true });
      else if (origem !== ex.origem) linhas.push({ ...ex, origem });
      if (comValores) vals.forEach((v, mi) => { if (v) valores.push({ id: `${id}_${meses[mi]}`, linhaId: id, mes: meses[mi], valor: v }); });
    });
  }
  await tarefa(() => Store.anexar({ cartoes, linhas, valores }), comValores ? "Exemplo carregado." : "Linhas criadas.");
  render();
}

// ==========================================================
// Ano: copiar mês anterior
// ==========================================================
const valorFixoEm = (l, m) => (l.valorFixo && l.fixoDesde && m >= l.fixoDesde ? l.valorFixo : null);
async function copiarMes(i) {
  const meses = mesesDoAno(ano);
  const destino = meses[i], origem = i === 0 ? `${ano - 1}-12` : meses[i - 1];
  const novos = [];
  for (const l of D().linhas.filter((x) => x.ativo)) {
    if (Store.get("valores", `${l.id}_${destino}`) || valorFixoEm(l, destino) !== null) continue; // só células vazias
    const src = Store.get("valores", `${l.id}_${origem}`);
    const v = src ? src.valor : valorFixoEm(l, origem);
    if (v) novos.push({ id: `${l.id}_${destino}`, linhaId: l.id, mes: destino, valor: v });
  }
  if (!novos.length) return toast(`Nada para copiar: ${MESES[+destino.slice(5) - 1]} já está preenchido ou ${MESES[+origem.slice(5) - 1]} está vazio.`);
  const ok = await confirmar(`Copiar ${MESES[+origem.slice(5) - 1]} para ${MESES[+destino.slice(5) - 1]}?`, `Preenche ${novos.length} células vazias de ${MESES[+destino.slice(5) - 1]} com os valores do mês anterior. O que já está preenchido não muda. Linhas automáticas (cartões) não são copiadas.`, "Copiar");
  if (!ok) return;
  await tarefa(() => Store.anexar({ valores: novos }), `${novos.length} valores copiados.`);
  render();
}

/** Linha do acumulado no ano (uma série, um eixo) */
function graficoAcumulado(C) {
  const W = 720, H = 220, ml = 64, mr = 16, mt = 14, mb = 30;
  const vals = C.acumulado;
  const lo0 = Math.min(0, ...vals), hi0 = Math.max(0, ...vals);
  const bruto = Math.max(1, hi0 - lo0);
  const mag = Math.pow(10, Math.floor(Math.log10(bruto / 4)));
  const passo = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => bruto / p <= 5) || 10 * mag;
  const hi = Math.max(passo, Math.ceil(hi0 / passo) * passo), lo = Math.floor(lo0 / passo) * passo;
  const y = (v) => mt + (H - mt - mb) * (hi - v) / (hi - lo);
  const banda = (W - ml - mr) / 12;
  const x = (i) => ml + banda * i + banda / 2;
  const marcas = []; for (let v = lo; v <= hi + passo / 2; v += passo) marcas.push(v);
  const fmtEixo = (v) => (Math.abs(v) >= 1000 ? `${v < 0 ? "−" : ""}R$ ${(Math.abs(v) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `${v < 0 ? "−" : ""}R$ ${Math.round(Math.abs(v))}`);
  const caminho = vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const area = `${caminho} L${x(11)},${y(0)} L${x(0)},${y(0)} Z`;
  const pts = vals.map((v, i) => ({ dica: `${cap(MESES[i])} ${C.a}<br>Acumulado <b>${brl(v)}</b>`, x: x(i) / W, y: y(v) / H }));
  return `<div class="chart chart--barras chart--linha" data-pontos='${esc(JSON.stringify(pts))}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dinheiro acumulado ao longo de ${C.a}">
      <g class="grid">${marcas.map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" />`).join("")}</g>
      <g class="axis">${marcas.map((v) => `<text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${fmtEixo(v)}</text>`).join("")}</g>
      <line class="zero" x1="${ml}" x2="${W - mr}" y1="${y(0)}" y2="${y(0)}" />
      <path class="area" d="${area}" /><path class="line" d="${caminho}" />
      ${vals.map((v, i) => `<g class="bar" data-i="${i}"><rect class="bar__hit" x="${ml + banda * i}" y="${mt}" width="${banda}" height="${H - mt - mb}" />
        <circle class="ponto ${v < 0 ? "ponto--neg" : ""}" cx="${x(i)}" cy="${y(v)}" r="4" />
        <text class="bar__rot" x="${x(i)}" y="${H - 10}" text-anchor="middle">${MESES_C[i]}</text></g>`).join("")}
    </svg><div class="tooltip"></div></div>`;
}
