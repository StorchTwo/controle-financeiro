// Investimentos e patrimônio: dinheiro guardado em outros bancos, FGTS, e o que está emprestado.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

const TIPOS_INVEST = [
  ["conta", "Conta corrente", "🏦"], ["poupanca", "Poupança", "🐷"], ["investimento", "Investimento (CDB, Tesouro, ações…)", "📈"],
  ["reserva", "Caixinha / reserva", "🛟"], ["fgts", "FGTS", "👷"], ["outro", "Outro", "💼"],
];
const tipoInvest = (t) => TIPOS_INVEST.find((x) => x[0] === t) || TIPOS_INVEST[5];

/** Saldos guardados por mês: [{ mes, valor }] */
function historicoDe(i) {
  return ids(i.historico).map((x) => { const [mes, v] = x.split(":"); return { mes, valor: Number(v) }; })
    .filter((x) => /^\d{4}-\d{2}$/.test(x.mes) && !isNaN(x.valor)).sort((a, b) => a.mes.localeCompare(b.mes));
}
/** Saldo da conta no fim do mês m (o último registro até aquele mês) */
function saldoEm(i, m) {
  let v = null;
  for (const h of historicoDe(i)) if (h.mes <= m) v = h.valor;
  if (v === null && (!i.atualizadoEm || i.atualizadoEm.slice(0, 7) <= m) && !historicoDe(i).length) v = i.saldo;
  return v || 0;
}
const investAtivos = () => D().investimentos.filter((i) => i.ativo);

/** Resumo do patrimônio de hoje */
function patrimonio() {
  const ativos = investAtivos();
  const fgts = r2(soma(ativos.filter((i) => i.tipo === "fgts"), (i) => i.saldo));
  const guardado = r2(soma(ativos.filter((i) => i.tipo !== "fgts"), (i) => i.saldo));
  const emprestado = totalEmprestado();
  const metas = r2(soma(D().metas.filter((m) => m.ativo).map(infoMeta), (x) => x.guardado));
  return { fgts, guardado, emprestado, metas, total: r2(fgts + guardado + emprestado) };
}

function telaInvestimentos() {
  topo("Dinheiro guardado, FGTS e o que está emprestado", "Patrimônio", `
    <button type="button" class="btn btn--ghost" data-action="novo-emprestimo">+ Empréstimo</button>
    <button type="button" class="btn btn--primary" data-action="novo-invest">+ Conta / investimento</button>`);
  const P = patrimonio();
  const todos = [...D().investimentos].sort((a, b) => (b.ativo - a.ativo) || b.saldo - a.saldo);
  const hoje = cicloHoje();
  // Evolução: últimos 12 meses (soma do saldo de cada conta no mês)
  const pontos = [];
  for (let k = 11; k >= 0; k--) {
    const m = addCiclo(hoje, -k);
    const v = r2(soma(investAtivos(), (i) => saldoEm(i, m)));
    pontos.push({ rotulo: curtoCiclo(m), valor: v, atual: m === hoje, dica: `${nomeCiclo(m)}<br>Guardado + FGTS: <b>${brl(v)}</b>` });
  }
  const temEvolucao = pontos.filter((p) => p.valor > 0).length >= 2;
  const grupos = TIPOS_INVEST.map(([t, nome, ic]) => ({ t, nome, ic, lista: todos.filter((i) => i.tipo === t) })).filter((g) => g.lista.length);
  const desatualizado = (i) => !i.atualizadoEm || diasAte(i.atualizadoEm) < -35;

  $("#view").innerHTML = `
    ${abasInvest("investimentos")}
    <section class="card hero hero--bom hero--patrimonio">
      <div class="hero__main"><span>Patrimônio total</span><b class="hero__valor num">${brl(P.total)}</b>
        <small>Guardado <b class="num">${brl(P.guardado)}</b> · FGTS <b class="num">${brl(P.fgts)}</b> · Emprestado <b class="num">${brl(P.emprestado)}</b></small></div>
      <div class="composicao">
        ${[["Guardado / investido", P.guardado, "#0f766e"], ["FGTS", P.fgts, "#2563eb"], ["Emprestado (a receber)", P.emprestado, "#ea580c"]].filter(([, v]) => v > 0).map(([n, v, cor]) => `
          <div class="composicao__linha"><span><i style="background:${cor}"></i>${n}</span><span class="composicao__barra"><i style="width:${P.total > 0 ? (v / P.total) * 100 : 0}%;background:${cor}"></i></span><b class="num">${P.total > 0 ? Math.round((v / P.total) * 100) : 0}%</b></div>`).join("") || `<p class="muted">Cadastre suas contas, investimentos e o FGTS para ver o total.</p>`}
      </div>
    </section>
    <section class="kpis">
      <div class="card kpi"><span>💰 Dinheiro guardado</span><b class="num">${brl(P.guardado)}</b><small>${todos.filter((i) => i.ativo && i.tipo !== "fgts").length} contas/investimentos</small></div>
      <div class="card kpi"><span>👷 Saldo do FGTS</span><b class="num">${brl(P.fgts)}</b><small>acumulado</small></div>
      <a class="card kpi kpi--btn" href="#/emprestimos"><span>🤝 Emprestado (a receber)</span><b class="num">${brl(P.emprestado)}</b><small>ver empréstimos ›</small></a>
      ${P.metas > 0 ? `<a class="card kpi kpi--btn" href="#/metas"><span>🎯 Nas metas</span><b class="num">${brl(P.metas)}</b><small>guardado nas metas de economia</small></a>` : ""}
    </section>
    ${temEvolucao ? `<div class="card"><div class="card__head"><div><h2>Evolução do dinheiro guardado</h2><p>Soma dos saldos (contas, investimentos e FGTS) no fim de cada mês</p></div></div><div class="card__body">${graficoBarras(pontos, 0)}</div></div>` : ""}
    ${grupos.length ? grupos.map((g) => `
      <div class="card">
        <div class="card__head"><div><h2>${g.ic} ${g.nome}</h2><p>Total ${brl(soma(g.lista.filter((i) => i.ativo), (i) => i.saldo))}</p></div></div>
        <div class="card__body"><div class="list">${g.lista.map((i) => `
          <div class="list__item ${i.ativo ? "" : "is-off"}" style="--k:${i.cor}">
            <span class="kbolha"></span>
            <button type="button" class="grow link-reset" data-action="editar-invest" data-id="${i.id}"><b>${esc(i.nome)}</b><small>${esc(i.instituicao || "")}${i.instituicao ? " · " : ""}${i.atualizadoEm ? `atualizado em ${dataBr(i.atualizadoEm)}` : "sem data"}${desatualizado(i) && i.ativo ? ` · <span class="gain">atualize o saldo</span>` : ""}${i.obs ? " · " + esc(i.obs) : ""}</small></button>
            <b class="num">${brl(i.saldo)}</b>
            ${i.ativo ? `<button type="button" class="btn btn--ghost btn--sm" data-action="saldo-invest" data-id="${i.id}">Atualizar saldo</button>` : ""}
          </div>`).join("")}</div></div>
      </div>`).join("")
    : `<div class="card"><div class="empty"><div class="empty__icon">📈</div><h3>Cadastre onde está o seu dinheiro</h3>
        <p>Contas de outros bancos, poupança, CDB, Tesouro, caixinhas e o <b>saldo do FGTS</b>. Atualize o saldo de vez em quando e acompanhe a evolução.</p>
        <div class="row"><button type="button" class="btn btn--primary" data-action="novo-invest">+ Conta / investimento</button><button type="button" class="btn btn--ghost" data-action="novo-invest" data-tipo="fgts">+ FGTS</button></div></div></div>`}`;
  ligarGrafico();
}

function abrirInvest(i = null, tipo = "investimento") {
  const f = $("#formInvest");
  f.reset();
  i = i || { tipo, cor: tipo === "fgts" ? "#2563eb" : "#0f766e", ativo: true, nome: tipo === "fgts" ? "FGTS" : "", instituicao: tipo === "fgts" ? "Caixa" : "" };
  $("#dlgInvestTitle").textContent = i.id ? "Editar" : tipo === "fgts" ? "Saldo do FGTS" : "Nova conta / investimento";
  $("#investTipo").innerHTML = TIPOS_INVEST.map(([t, n, ic]) => `<option value="${t}">${ic} ${n}</option>`).join("");
  f.id.value = i.id || "";
  f.nome.value = i.nome || "";
  f.tipo.value = i.tipo;
  f.instituicao.value = i.instituicao || "";
  f.saldo.value = i.id || i.saldo ? valorInput(i.saldo || 0) : "";
  f.cor.value = i.cor;
  f.obs.value = i.obs || "";
  f.ativo.value = String(i.ativo !== false);
  $("#btnExcluirInvest").hidden = !i.id;
  $("#dlgInvest").showModal();
}

/** Guarda o saldo do mês no histórico (um valor por mês) */
const comHistorico = (i, saldo) => {
  const mes = cicloHoje();
  const lista = historicoDe(i).filter((h) => h.mes !== mes);
  lista.push({ mes, valor: r2(saldo) });
  return lista.sort((a, b) => a.mes.localeCompare(b.mes)).slice(-60).map((h) => `${h.mes}:${h.valor}`).join(",");
};

async function salvarInvest(e) {
  e.preventDefault();
  const f = e.target;
  const saldo = parseValor(f.saldo.value);
  if (!f.nome.value.trim()) return toast("Informe o nome.", true);
  if (saldo === null) return toast("Informe o saldo de hoje.", true);
  const existe = f.id.value ? Store.get("investimentos", f.id.value) : null;
  const mudouSaldo = !existe || existe.saldo !== saldo;
  const base = { ...(existe || {}), id: f.id.value || undefined, nome: f.nome.value.trim(), tipo: f.tipo.value, instituicao: f.instituicao.value.trim(),
    saldo, cor: f.cor.value, obs: f.obs.value.trim(), ativo: f.ativo.value === "true" };
  if (mudouSaldo) { base.historico = comHistorico(existe || {}, saldo); base.atualizadoEm = hojeIso(); }
  await tarefa(() => Store.salvar("investimentos", base), "Salvo.");
  $("#dlgInvest").close();
  render();
}

function abrirSaldo(id) {
  const i = Store.get("investimentos", id);
  if (!i) return;
  const f = $("#formSaldo");
  f.reset();
  f.id.value = id;
  f.saldo.value = valorInput(i.saldo);
  $("#dlgSaldoTitle").textContent = `Saldo — ${i.nome}`;
  const hist = historicoDe(i).slice(-6).reverse();
  $("#saldoInfo").innerHTML = `Último saldo: <b>${brl(i.saldo)}</b>${i.atualizadoEm ? ` em ${dataBr(i.atualizadoEm)}` : ""}${hist.length > 1 ? `<br><small>${hist.map((h) => `${curtoCiclo(h.mes)}: ${brl(h.valor)}`).join(" · ")}</small>` : ""}`;
  $("#dlgSaldo").showModal();
  setTimeout(() => f.saldo.select(), 50);
}

async function salvarSaldo(e) {
  e.preventDefault();
  const f = e.target;
  const i = Store.get("investimentos", f.id.value);
  const saldo = parseValor(f.saldo.value);
  if (!i || saldo === null) return toast("Informe o saldo.", true);
  const dif = r2(saldo - i.saldo);
  await tarefa(() => Store.salvar("investimentos", { ...i, saldo, historico: comHistorico(i, saldo), atualizadoEm: hojeIso() }),
    dif ? `Saldo atualizado (${dif > 0 ? "+" : "−"}${brl(Math.abs(dif))}).` : "Saldo confirmado.");
  $("#dlgSaldo").close();
  render();
}
