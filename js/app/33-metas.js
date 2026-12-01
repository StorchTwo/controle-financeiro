// Metas de economia.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Metas de economia
// ==========================================================
function infoMeta(m) {
  const aportes = D().aportes.filter((a) => a.metaId === m.id).sort((a, b) => b.mes.localeCompare(a.mes) || b.criadoEm.localeCompare(a.criadoEm));
  const guardado = r2(m.inicial + soma(aportes, (a) => a.valor));
  const falta = r2(Math.max(0, m.alvo - guardado));
  const pct = m.alvo > 0 ? Math.min(100, Math.round((guardado / m.alvo) * 100)) : 0;
  const hoje = cicloHoje();
  const mesesRest = m.prazo ? diffCiclos(hoje, m.prazo) + 1 : null;
  const porMes = falta > 0 && mesesRest !== null && mesesRest > 0 ? r2(falta / mesesRest) : null;
  const nesteMes = r2(soma(aportes.filter((a) => a.mes === hoje), (a) => a.valor));
  const estado = falta <= 0 ? "concluida" : mesesRest !== null && mesesRest <= 0 ? "atrasada" : "andamento";
  return { m, aportes, guardado, falta, pct, mesesRest, porMes, nesteMes, estado };
}

function cartaoMeta(x, compacto = false) {
  const { m } = x;
  return `
    <div class="meta" style="--k:${m.cor}">
      <div class="meta__topo">
        <b>${esc(m.nome)}</b>
        <span class="num"><b>${brl(x.guardado)}</b> <small class="muted">de ${brl(m.alvo)}</small></span>
      </div>
      <div class="medidor"><i style="width:${x.pct}%"></i></div>
      <small class="muted">${x.estado === "concluida" ? "🎉 Meta alcançada!"
        : x.estado === "atrasada" ? `O prazo (${curtoCiclo(m.prazo)}) passou · faltam <b>${brl(x.falta)}</b>`
        : x.porMes ? `${x.pct}% · guarde <b>${brl(x.porMes)}/mês</b> até ${curtoCiclo(m.prazo)}${x.nesteMes > 0 ? ` · este mês: ${brl(x.nesteMes)} ✓` : ""}`
        : `${x.pct}% · faltam <b>${brl(x.falta)}</b>`}</small>
      ${compacto ? "" : ""}
      <div class="meta__acoes">
        ${x.estado !== "concluida" ? `<button type="button" class="btn btn--ghost btn--sm" data-action="guardar-meta" data-id="${m.id}">+ Guardar</button>` : ""}
        <button type="button" class="btn btn--ghost btn--sm" data-action="editar-meta" data-id="${m.id}">Editar</button>
      </div>
    </div>`;
}

function telaMetas() {
  topo(`<a href="#/inicio">‹ Início</a> · Quanto falta para cada objetivo`, "Metas de economia", `<button type="button" class="btn btn--primary" data-action="nova-meta">+ Meta</button>`);
  const todas = D().metas.map(infoMeta).sort((a, b) => (b.m.ativo - a.m.ativo) || (a.estado === "concluida") - (b.estado === "concluida") || (a.m.prazo || "9").localeCompare(b.m.prazo || "9"));
  if (!todas.length) {
    $("#view").innerHTML = `<div class="card"><div class="empty"><div class="empty__icon">🎯</div><h3>Nenhuma meta ainda</h3>
      <p>Crie um objetivo — reserva de emergência, viagem, trocar de carro — e veja quanto guardar por mês para chegar lá no prazo.</p>
      <div class="row"><button type="button" class="btn btn--primary" data-action="nova-meta">+ Criar meta</button></div></div></div>`;
    return;
  }
  const ativas = todas.filter((x) => x.m.ativo);
  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi"><span>Total guardado</span><b class="num">${brl(soma(ativas, (x) => x.guardado))}</b><small>${ativas.length} metas ativas</small></div>
      <div class="card kpi"><span>Falta juntar</span><b class="num">${brl(soma(ativas, (x) => x.falta))}</b></div>
      <div class="card kpi kpi--destaque"><span>Guardar por mês</span><b class="num">${brl(soma(ativas, (x) => x.porMes || 0))}</b><small>para cumprir os prazos</small></div>
    </section>
    <section class="metas">${todas.map((x) => `
      <div class="card ${x.m.ativo ? "" : "is-off"}">
        <div class="card__body">${cartaoMeta(x)}
          ${x.aportes.length ? `<details class="mais"><summary>Histórico <small class="muted">· ${x.aportes.length} movimentos</small></summary>
            <div class="list">${x.aportes.map((a) => `<div class="list__item"><div class="grow"><b class="num ${a.valor < 0 ? "gain" : ""}">${a.valor < 0 ? "Retirada " : ""}${brl(Math.abs(a.valor))}</b><small>${nomeCiclo(a.mes)}${a.obs ? " · " + esc(a.obs) : ""}</small></div>
              <button type="button" class="icon-btn" data-action="excluir-aporte" data-id="${a.id}" aria-label="Excluir movimento">✕</button></div>`).join("")}</div></details>` : ""}
        </div></div>`).join("")}
    </section>`;
}

function abrirMeta(m = null) {
  const f = $("#formMeta");
  f.reset();
  m = m || { cor: "#15803d", ativo: true, prazo: addCiclo(cicloHoje(), 11) };
  $("#dlgMetaTitle").textContent = m.id ? "Editar meta" : "Nova meta";
  f.id.value = m.id || "";
  f.nome.value = m.nome || "";
  f.alvo.value = m.alvo ? valorInput(m.alvo) : "";
  f.inicial.value = m.inicial ? valorInput(m.inicial) : "";
  const sel = f.prazo;
  const base = cicloHoje();
  const lista = Array.from({ length: 61 }, (_, i) => addCiclo(base, i));
  if (m.prazo && !lista.includes(m.prazo)) lista.unshift(m.prazo);
  sel.innerHTML = `<option value="">Sem prazo</option>` + lista.map((c) => `<option value="${c}">${nomeCiclo(c)}</option>`).join("");
  sel.value = m.prazo || "";
  f.cor.value = m.cor;
  f.ativo.value = String(m.ativo !== false);
  $("#btnExcluirMeta").hidden = !m.id;
  resumoMeta();
  $("#dlgMeta").showModal();
}

function resumoMeta() {
  const f = $("#formMeta");
  const alvo = parseValor(f.alvo.value) || 0, ini = parseValor(f.inicial.value) || 0;
  const el = $("#metaResumo");
  const guardado = f.id.value ? ini + soma(D().aportes.filter((a) => a.metaId === f.id.value), (a) => a.valor) : ini;
  const falta = alvo - guardado;
  if (!alvo || falta <= 0 || !f.prazo.value) { el.hidden = true; return; }
  const meses = diffCiclos(cicloHoje(), f.prazo.value) + 1;
  el.hidden = false;
  el.innerHTML = `Para juntar <b>${brl(falta)}</b> em ${meses} ${meses === 1 ? "mês" : "meses"}, guarde <b>${brl(falta / meses)} por mês</b>.`;
}

async function salvarMeta(e) {
  e.preventDefault();
  const f = e.target;
  const alvo = parseValor(f.alvo.value);
  if (!f.nome.value.trim()) return toast("Diga para que é a meta.", true);
  if (!alvo || alvo <= 0) return toast("Informe quanto quer juntar.", true);
  const existe = f.id.value ? Store.get("metas", f.id.value) : null;
  await tarefa(() => Store.salvar("metas", { ...(existe || {}), id: f.id.value || undefined, nome: f.nome.value.trim(), alvo,
    prazo: f.prazo.value, inicial: parseValor(f.inicial.value) || 0, cor: f.cor.value, ativo: f.ativo.value === "true" }), "Meta salva.");
  $("#dlgMeta").close();
  render();
}

function abrirAporte(metaId) {
  const x = infoMeta(Store.get("metas", metaId));
  const f = $("#formAporte");
  f.reset();
  f.metaId.value = metaId;
  opcoesCiclo(f.mes, cicloHoje());
  // Sugestão: o que falta no mês para cumprir o prazo (sem passar da sobra do mês, se o Ano estiver preenchido)
  let sugestao = x.porMes ? Math.max(0, x.porMes - x.nesteMes) : 0;
  if (D().linhas.length) {
    const C = calcAno(+cicloHoje().slice(0, 4));
    const sobra = C.balanco[+cicloHoje().slice(5) - 1];
    if (sobra > 0 && sugestao > sobra) sugestao = sobra;
  }
  f.valor.value = sugestao > 0 ? valorInput(r2(sugestao)) : "";
  $("#dlgAporteTitle").textContent = `Guardar em "${x.m.nome}"`;
  $("#aporteInfo").innerHTML = `Já guardado: <b>${brl(x.guardado)}</b> de ${brl(x.m.alvo)}${x.porMes ? ` · meta do mês: ${brl(x.porMes)}` : ""}`;
  $("#dlgAporte").showModal();
}

async function salvarAporte(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  if (!v || v <= 0) return toast("Informe o valor.", true);
  await tarefa(() => Store.salvar("aportes", { metaId: f.metaId.value, mes: f.mes.value, valor: f.retirada.checked ? -v : v, obs: f.obs.value.trim() }),
    f.retirada.checked ? "Retirada registrada." : "Guardado! 💰");
  $("#dlgAporte").close();
  render();
}
