// Empréstimos: dinheiro que emprestei a alguém (não é gasto) e o que já voltou.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

/** Devoluções de um empréstimo: [{ data, valor }] */
function devolucoesDe(e) {
  return ids(e.devolucoes).map((x) => { const [data, v] = x.split(":"); return { data, valor: Number(v) }; })
    .filter((x) => x.valor > 0).sort((a, b) => (a.data || "").localeCompare(b.data || ""));
}
function infoEmprestimo(e) {
  const devs = devolucoesDe(e);
  const devolvido = r2(soma(devs, (d) => d.valor));
  const falta = r2(Math.max(0, e.valor - devolvido));
  const quitado = falta <= 0.009;
  const atrasado = !quitado && e.prevista && e.prevista < hojeIso();
  const st = quitado ? { cls: "badge--ok", txt: "Quitado" } : atrasado ? { cls: "badge--late", txt: "Atrasado" } : devolvido > 0 ? { cls: "badge--warn", txt: "Parcial" } : { cls: "badge--warn", txt: "Em aberto" };
  return { e, devs, devolvido, falta, quitado, atrasado, st, pct: e.valor > 0 ? Math.min(100, Math.round((devolvido / e.valor) * 100)) : 0 };
}
/** Total ainda a receber de empréstimos */
const totalEmprestado = () => r2(soma(D().emprestimos.map(infoEmprestimo), (x) => x.falta));

function abasInvest(atual) {
  const a = (id, href, txt) => `<a href="${href}" role="tab" aria-selected="${atual === id}" class="${atual === id ? "is-active" : ""}">${txt}</a>`;
  return `<nav class="abas" role="tablist" aria-label="Patrimônio">${a("investimentos", "#/investimentos", "💰 Patrimônio")}${a("emprestimos", "#/emprestimos", "🤝 Empréstimos")}</nav>`;
}

function telaEmprestimos() {
  topo(`<a href="#/investimentos">Patrimônio</a> · Dinheiro que você emprestou`, "Empréstimos", `<button type="button" class="btn btn--primary" data-action="novo-emprestimo">+ Empréstimo</button>`);
  const todos = D().emprestimos.map(infoEmprestimo).sort((a, b) => a.quitado - b.quitado || (b.e.data || "").localeCompare(a.e.data || ""));
  const abertos = todos.filter((x) => !x.quitado);
  // Por pessoa (soma de tudo o que ainda falta)
  const porPessoa = new Map();
  abertos.forEach((x) => { const k = x.e.nome.toLowerCase(); const p = porPessoa.get(k) || { nome: x.e.nome, falta: 0, n: 0 }; p.falta += x.falta; p.n++; porPessoa.set(k, p); });
  $("#view").innerHTML = `
    ${abasInvest("emprestimos")}
    <section class="kpis">
      <div class="card kpi kpi--destaque"><span>A receber de empréstimos</span><b class="num">${brl(soma(abertos, (x) => x.falta))}</b><small>${abertos.length} em aberto</small></div>
      <div class="card kpi"><span>Total já emprestado</span><b class="num">${brl(soma(todos, (x) => x.e.valor))}</b><small>${todos.length} empréstimos</small></div>
      <div class="card kpi"><span>Já voltou</span><b class="num">${brl(soma(todos, (x) => x.devolvido))}</b><small>${todos.filter((x) => x.quitado).length} quitados</small></div>
      <div class="card kpi"><span>Atrasados</span><b class="num ${abertos.some((x) => x.atrasado) ? "neg" : ""}">${brl(soma(abertos.filter((x) => x.atrasado), (x) => x.falta))}</b><small>passou da data combinada</small></div>
    </section>
    ${porPessoa.size > 1 ? `<div class="card"><div class="card__head"><h2>Quem me deve (empréstimos)</h2></div><div class="card__body"><div class="partes">${[...porPessoa.values()].sort((a, b) => b.falta - a.falta).map((p) => `<span class="parte"><i></i>${esc(p.nome)} <b class="num">${brl(p.falta)}</b></span>`).join("")}</div></div></div>` : ""}
    ${todos.length ? `<section class="emprestimos">${todos.map(cartaoEmprestimo).join("")}</section>`
      : `<div class="card"><div class="empty"><div class="empty__icon">🤝</div><h3>Nenhum empréstimo</h3>
        <p>Emprestou dinheiro para alguém? Registre aqui — não é gasto, então não entra no fechamento. Quando a pessoa devolver, use <b>Recebi de volta</b>.</p>
        <p class="hint">Já lançou um empréstimo como gasto? Abra o gasto e use o botão <b>É empréstimo →</b> para mudar.</p>
        <div class="row"><button type="button" class="btn btn--primary" data-action="novo-emprestimo">+ Registrar empréstimo</button></div></div></div>`}`;
}

function cartaoEmprestimo(x) {
  const { e } = x;
  const p = e.pessoaId ? pessoa(e.pessoaId) : null;
  return `<article class="card emprestimo ${x.quitado ? "is-off" : ""}">
    <div class="emprestimo__topo">
      <span class="avatar avatar--cor cor-${esc(p ? p.cor : "cinza")}">${esc(iniciais(e.nome))}</span>
      <div class="grow"><b>${esc(e.nome)}</b><small>${e.data ? `emprestado em ${dataBr(e.data)}` : ""}${e.prevista ? ` · devolver até ${dataBr(e.prevista)}` : ""}</small></div>
      <span class="badge ${x.st.cls}">${x.st.txt}</span>
    </div>
    <div class="emprestimo__valores">
      <div><span>Emprestei</span><b class="num">${brl(e.valor)}</b></div>
      <div><span>Voltou</span><b class="num">${brl(x.devolvido)}</b></div>
      <div><span>Falta</span><b class="num ${x.falta > 0 ? "gain" : ""}">${brl(x.falta)}</b></div>
    </div>
    <div class="progress"><i style="width:${x.pct}%"></i></div>
    ${e.obs ? `<small class="muted">${esc(e.obs)}</small>` : ""}
    <footer class="pcard__foot">
      ${x.quitado ? "" : `<button type="button" class="btn btn--ghost btn--sm" data-action="devolucao" data-id="${e.id}">Recebi de volta</button>
      <button type="button" class="btn btn--ghost btn--sm btn--whats" data-action="cobrar-emprestimo" data-id="${e.id}">${ICON_WHATS}<span>Cobrar</span></button>`}
      ${x.devs.length ? `<button type="button" class="btn btn--ghost btn--sm" data-action="devolucao" data-id="${e.id}">Histórico (${x.devs.length})</button>` : ""}
      <button type="button" class="btn btn--ghost btn--sm" data-action="editar-emprestimo" data-id="${e.id}">Editar</button>
    </footer>
  </article>`;
}

function abrirEmprestimo(e = null, extra = {}) {
  const f = $("#formEmprestimo");
  f.reset();
  e = e || { data: hojeIso(), ...extra };
  $("#dlgEmprestimoTitle").textContent = e.id ? "Editar empréstimo" : "Novo empréstimo";
  $("#listaPessoasNomes").innerHTML = pessoasAtivas().filter((p) => !p.voce).map((p) => `<option value="${esc(p.nome)}"></option>`).join("");
  f.id.value = e.id || "";
  f.nome.value = e.nome || "";
  f.valor.value = e.valor ? valorInput(e.valor) : "";
  f.data.value = e.data || "";
  f.prevista.value = e.prevista || "";
  f.obs.value = e.obs || "";
  $("#btnExcluirEmprestimo").hidden = !e.id;
  $("#dlgEmprestimo").showModal();
  if (!e.id) setTimeout(() => f.nome.focus(), 50);
}

async function salvarEmprestimo(ev) {
  ev.preventDefault();
  const f = ev.target;
  const v = parseValor(f.valor.value);
  const nome = f.nome.value.trim();
  if (!nome) return toast("Diga para quem você emprestou.", true);
  if (!v || v <= 0) return toast("Informe o valor.", true);
  const existe = f.id.value ? Store.get("emprestimos", f.id.value) : null;
  const p = D().pessoas.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
  await tarefa(() => Store.salvar("emprestimos", { ...(existe || {}), id: f.id.value || undefined, nome, pessoaId: p ? p.id : "", valor: v,
    data: f.data.value, prevista: f.prevista.value, obs: f.obs.value.trim() }), existe ? "Empréstimo atualizado." : "Empréstimo registrado.");
  $("#dlgEmprestimo").close();
  render();
}

function abrirDevolucao(id) {
  const e = Store.get("emprestimos", id);
  if (!e) return;
  const x = infoEmprestimo(e);
  const f = $("#formDevolucao");
  f.reset();
  f.id.value = id;
  f.valor.value = x.falta > 0 ? valorInput(x.falta) : "";
  f.data.value = hojeIso();
  $("#dlgDevolucaoTitle").textContent = `Recebi de volta — ${e.nome}`;
  $("#devolucaoInfo").innerHTML = `Emprestado ${brl(e.valor)} · já voltou ${brl(x.devolvido)} · <b>falta ${brl(x.falta)}</b>`;
  $("#devolucaoHistorico").innerHTML = x.devs.length ? `<h3 class="subtitulo">Devoluções</h3><div class="list">${x.devs.map((d) => `
    <div class="list__item"><div class="grow"><b class="num">${brl(d.valor)}</b><small>${dataBr(d.data)}</small></div>
      <button type="button" class="btn btn--ghost btn--sm" data-action="desfazer-devolucao" data-id="${id}" data-dev="${esc(d.data)}:${d.valor}">↩ Desfazer</button></div>`).join("")}</div>` : "";
  $("#formDevolucao").querySelector("[type=submit]").hidden = x.quitado;
  $("#dlgDevolucao").showModal();
}

async function salvarDevolucao(ev) {
  ev.preventDefault();
  const f = ev.target;
  const e = Store.get("emprestimos", f.id.value);
  const v = parseValor(f.valor.value);
  if (!e) return;
  if (!v || v <= 0) return toast("Informe o valor devolvido.", true);
  const lista = [...ids(e.devolucoes), `${f.data.value || hojeIso()}:${r2(v)}`];
  await tarefa(() => Store.salvar("emprestimos", { ...e, devolucoes: lista.join(",") }), "Devolução registrada. 💰");
  $("#dlgDevolucao").close();
  render();
}

async function desfazerDevolucao(id, chave) {
  const e = Store.get("emprestimos", id);
  if (!e) return;
  const lista = ids(e.devolucoes);
  const i = lista.findIndex((x) => { const [d, v] = x.split(":"); return `${d}:${Number(v)}` === chave; });
  if (i < 0) return;
  lista.splice(i, 1);
  await tarefa(() => Store.salvar("emprestimos", { ...e, devolucoes: lista.join(",") }), "Devolução desfeita.");
  $("#dlgDevolucao").close();
  render();
}

function cobrarEmprestimo(id) {
  const e = Store.get("emprestimos", id);
  if (!e) return;
  const x = infoEmprestimo(e);
  const p = e.pessoaId ? pessoa(e.pessoaId) : D().pessoas.find((q) => q.nome.toLowerCase() === e.nome.toLowerCase());
  const pix = Store.ajustes.pix;
  const txt = [
    `Oi, ${e.nome.split(" ")[0]}! 👋`,
    `Passando para lembrar do empréstimo${e.data ? ` de ${dataBr(e.data)}` : ""}:`, "",
    `💵 Valor emprestado: ${brl(e.valor)}`,
    x.devolvido > 0 ? `✅ Já devolvido: ${brl(x.devolvido)}` : "",
    `👉 *Falta: ${brl(x.falta)}*`,
    e.prevista ? `📅 Combinado para: ${dataBr(e.prevista)}` : "",
    pix ? `\n🔑 Pix: ${pix}` : "",
  ].filter(Boolean).join("\n");
  window.open(`https://wa.me/${telWhats(p ? p.telefone : "")}?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
}

/** Transforma um gasto lançado errado em empréstimo (o gasto sai do fechamento). */
async function gastoParaEmprestimo() {
  const l = Store.get("lancamentos", $("#formLanc").id.value);
  if (!l) return;
  const outros = ids(l.participantes).filter((id) => pessoa(id) && !(eu() && eu().id === id));
  const nome = outros.length === 1 ? nomePessoa(outros[0]) : l.descricao;
  const valor = r2(Math.abs(l.valor) * (l.parcelas - l.parcelaInicial + 1));
  $("#dlgLanc").close();
  const ok = await confirmar("Transformar em empréstimo?",
    `"${l.descricao}" (${brl(valor)}) sai dos fechamentos e vira um empréstimo para ${nome}. Pagamentos que você já registrou no fechamento continuam lá — confira depois na tela da pessoa.`, "Transformar");
  if (!ok) return;
  await tarefa(async () => {
    const p = D().pessoas.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
    await Store.salvar("emprestimos", { nome, pessoaId: p ? p.id : "", valor, data: l.data, obs: l.obs || `Era o gasto "${l.descricao}"` });
    await Store.excluir("lancamentos", l.id);
  }, "Pronto! Agora é um empréstimo.");
  location.hash = "#/emprestimos";
  render();
}
