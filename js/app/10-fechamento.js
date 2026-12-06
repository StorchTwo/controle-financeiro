// Telas do Fechamento: por pessoa, lançamentos, ficha da pessoa e histórico.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Tela: Fechamento (painel do ciclo)
// ==========================================================
const ICON_WHATS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11 11 0 0 0 3.2 17.1L2 22l5-1.3A11 11 0 1 0 20.5 3.5Zm-8.5 17a9 9 0 0 1-4.6-1.3l-.3-.2-3 .8.8-2.9-.2-.3a9 9 0 1 1 7.3 3.9Zm5-6.7c-.3-.1-1.6-.8-1.9-.9s-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1a7.4 7.4 0 0 1-3.7-3.2c-.3-.5.3-.5.8-1.5.1-.2 0-.3 0-.5l-.9-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" fill="currentColor" stroke="none"/></svg>`;

// Organizar: mostra setas ◀ ▶ em cada pessoa para mudar a ordem (vale para o app todo)
let organizando = false;
const pessoasDaCasa = () => D().pessoas.filter((p) => p.grupo === "casa").sort((a, b) => (b.ativo - a.ativo) || a.ordem - b.ordem || (b.voce - a.voce) || a.nome.localeCompare(b.nome));
async function moverPessoa(id, dir) {
  const lista = pessoasDaCasa();
  const i = lista.findIndex((p) => p.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  const mudar = lista.map((p, k) => ({ p, ordem: k + 1 })).filter((x) => x.p.ordem !== x.ordem);
  await tarefa(async () => { for (const x of mudar) await Store.salvar("pessoas", { ...x.p, ordem: x.ordem }); }, null);
  render();
  const el = document.querySelector(`.pcard[data-id="${id}"]`);
  if (el) { el.classList.add("is-movido"); el.scrollIntoView({ block: "nearest", inline: "nearest" }); }
}

/** Tira alguém de "Outros" (ganha cartão próprio, no fim da fila) ou junta em "Outros". */
async function mudarGrupoPessoa(id, grupo) {
  const p = pessoa(id);
  if (!p) return;
  const ordem = grupo === "casa" ? Math.max(0, ...pessoasDaCasa().map((x) => x.ordem)) + 1 : p.ordem;
  await tarefa(() => Store.salvar("pessoas", { ...p, grupo, ordem }), grupo === "casa" ? `${p.nome} agora tem um cartão próprio.` : `${p.nome} foi para "Outros".`);
  render();
}

function telaFechamento() {
  if (!D().pessoas.length) return telaBoasVindas();
  const R = resumo(ciclo);
  const A = resumo(addCiclo(ciclo, -1));
  topo(`Faturas que vencem em ${MESES[+ciclo.slice(5) - 1]}${ciclo === cicloHoje() ? " · <b>mês atual</b>" : ""}`,
    `Fechamento de ${nomeCiclo(ciclo)}`,
    navCiclo() + `
    <button type="button" class="btn ${organizando ? "btn--primary" : "btn--ghost"}" data-action="organizar-pessoas" aria-pressed="${organizando}" title="Mudar a ordem das pessoas">${organizando ? "✓ Pronto" : "⇄ Organizar"}</button>
    <button type="button" class="btn btn--ghost btn--whats" data-action="enviar-grupo">${ICON_WHATS}<span>Enviar no grupo</span></button>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="exportar-csv">Exportar CSV</button>
    <button type="button" class="btn btn--ghost btn--hide-sm" data-action="imprimir">Imprimir</button>`);

  const varia = A.total > 0 ? ((R.total - A.total) / A.total) * 100 : null;
  const kVar = varia === null ? "" : `${varia >= 0 ? "+" : ""}${varia.toFixed(0).replace(".", ",")}% vs. ${curtoCiclo(A.c)}`;

  const posicao = new Map(pessoasDaCasa().map((p, i) => [p.id, i]));
  const casaP = R.lista.filter((r) => r.pessoa.grupo === "casa" && (r.pessoa.ativo || r.total || r.pago)).sort((a, b) => (posicao.get(a.id) ?? 999) - (posicao.get(b.id) ?? 999));
  const outrosP = R.lista.filter((r) => r.pessoa.grupo === "outros" && (r.total || r.pago));

  const itensCasa = R.itens.filter((i) => i.casa);
  const totalCasa = soma(itensCasa, (i) => i.valor);
  const parteCasa = new Map();
  itensCasa.forEach((i) => i.ids.forEach((id) => parteCasa.set(id, (parteCasa.get(id) || 0) + i.parte)));

  const porCat = new Map();
  R.itens.forEach((i) => porCat.set(i.categoria, (porCat.get(i.categoria) || 0) + i.valor));
  const cats = [...porCat.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const maxCat = cats.length ? cats[0][1] : 1;

  const ultimas = R.itens.filter((i) => i.ultima);

  $("#view").innerHTML = `
    ${abasFechamento("pessoas")}
    <section class="kpis">
      <div class="card kpi"><span>Total do mês</span><b class="num">${brl(R.total)}</b><small>${R.itens.length} itens${kVar ? " · " + kVar : ""}</small></div>
      <div class="card kpi kpi--destaque"><span>Minha parte</span><b class="num">${brl(R.minha)}</b><small>${eu() ? esc(eu().nome) : "Cadastre quem é você em Ajustes"}</small></div>
      <div class="card kpi"><span>A receber dos outros</span><b class="num">${brl(R.aReceber)}</b><small>Falta receber</small></div>
      <div class="card kpi"><span>Já recebido</span><b class="num">${brl(R.recebido)}</b><small>${R.lista.filter((r) => !r.pessoa.voce && r.total > 0 && r.falta <= 0.009).length} pessoas quitaram</small></div>
    </section>
    ${faixaFaturas(R)}

    ${ultimas.length ? `<div class="faixa"><span class="medalha medalha--sm">🎉</span><span>Última parcela neste fechamento: ${ultimas.map((i) => `<b>${esc(i.descricao)}</b> (${i.parcela})`).join(", ")}</span></div>` : ""}

    ${organizando ? `<p class="note">⇄ Use as setas ◀ ▶ para mudar a ordem das pessoas. A ordem vale para o app todo. Para tirar alguém de "Outros", use <b>↑ Cartão próprio</b> no último cartão; para juntar, <b>↓ Juntar em "Outros"</b>. Toque em <b>✓ Pronto</b> quando terminar.</p>` : ""}
    <section class="pcards ${organizando ? "is-organizando" : ""}">
      ${casaP.map((r, i) => cartaoPessoa(r, organizando ? { primeiro: i === 0, ultimo: i === casaP.length - 1 } : null)).join("")}
      ${outrosP.length || organizando ? cartaoOutros(organizando ? R.lista.filter((r) => r.pessoa.grupo === "outros" && r.pessoa.ativo) : outrosP) : ""}
    </section>

    <section class="grid-2">
      <div class="card">
        <div class="card__head"><div><h2>Contas da casa</h2><p>Divididas entre ${esc(moradores().map((p) => p.nome).join(", ") || "os moradores")}</p></div>
          <button type="button" class="btn btn--ghost btn--sm" data-action="novo-lancamento" data-casa="1">+ Conta</button></div>
        <div class="card__body">
          ${itensCasa.length ? `
          <div class="table-wrap"><table class="tabela-compacta">
            <thead><tr><th>Conta</th><th>Quem divide</th><th class="r">Valor</th></tr></thead>
            <tbody>${itensCasa.map((i) => `
              <tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}">
                <td>${esc(i.descricao)} ${tagsItem(i)}</td>
                <td class="muted">${i.ids.length === moradores().length && i.ids.every((id) => pessoa(id) && pessoa(id).morador) ? `÷ ${i.ids.length}` : esc(i.ids.map(nomePessoa).join(", "))}</td>
                <td class="r num">${brl(i.valor)}</td></tr>`).join("")}
            </tbody>
            <tfoot><tr><td colspan="2"><b>Total da casa</b></td><td class="r num"><b>${brl(totalCasa)}</b></td></tr></tfoot>
          </table></div>
          <div class="partes">${[...parteCasa.entries()].map(([id, v]) => `<span class="parte cor-${esc((pessoa(id) || {}).cor)}"><i></i>${esc(nomePessoa(id))} <b class="num">${brl(v)}</b></span>`).join("")}</div>`
          : `<p class="muted">Nenhuma conta da casa neste fechamento. Marque "Conta da casa" ao lançar aluguel, luz, mercado…</p>`}
        </div>
      </div>
      <div class="card">
        <div class="card__head"><div><h2>Para onde foi o dinheiro</h2><p>Total por categoria neste fechamento</p></div></div>
        <div class="card__body">
          ${cats.length ? `<div class="barras barras--valor">${cats.map(([id, v]) => `
            <a class="barra" href="#/lancamentos?c=${ciclo}" data-filtro-cat="${id}" title="${esc(nomeCat(id))}: ${brl(v)} (${((v / R.total) * 100).toFixed(0)}%)">
              <span>${iconeCat(id)} ${esc(nomeCat(id))}</span><span class="barra__trilho barra__trilho--azul"><i style="width:${Math.max(2, (v / maxCat) * 100)}%"></i></span><b class="num">${brl(v)}</b></a>`).join("")}</div>`
            : `<p class="muted">Sem gastos neste fechamento.</p>`}
        </div>
      </div>
    </section>`;
}

function tagsItem(i) {
  return [
    i.parcela ? `<span class="tag">${i.parcela}</span>` : "",
    i.tipo === "fixa" ? `<span class="tag tag--fixa">fixa</span>` : "",
    i.valor < 0 ? `<span class="tag tag--credito">crédito</span>` : "",
  ].join(" ");
}

function cartaoPessoa(r, mover = null) {
  const p = r.pessoa;
  const st = statusPessoa(r, ciclo);
  const pct = r.total > 0 ? Math.min(100, (r.pago / r.total) * 100) : 0;
  const top = [...r.itens].sort((a, b) => Math.abs(b.parte) - Math.abs(a.parte)).slice(0, 5);
  return `
    <article class="card pcard cor-${esc(p.cor)}" data-id="${p.id}">
      ${mover ? `<div class="pcard__mover">
        <button type="button" class="icon-btn" data-action="mover-pessoa" data-id="${p.id}" data-dir="-1" ${mover.primeiro ? "disabled" : ""} aria-label="Mover ${esc(p.nome)} para antes" title="Mover para antes">◀</button>
        <span>Mover ${esc(p.nome.split(" ")[0])}</span>
        <button type="button" class="icon-btn" data-action="mover-pessoa" data-id="${p.id}" data-dir="1" ${mover.ultimo ? "disabled" : ""} aria-label="Mover ${esc(p.nome)} para depois" title="Mover para depois">▶</button>
      </div>
      ${p.voce ? "" : `<button type="button" class="btn btn--ghost btn--sm pcard__grupo" data-action="grupo-pessoa" data-id="${p.id}" data-grupo="outros">↓ Juntar em "Outros"</button>`}` : ""}
      <a class="pcard__head" href="#/pessoa/${p.id}?c=${ciclo}">
        <span class="avatar">${esc(iniciais(p.nome))}</span>
        <div class="grow"><b>${esc(p.nome)}</b><small>${r.itens.length} ${r.itens.length === 1 ? "item" : "itens"}</small></div>
        <span class="badge ${st.cls}">${st.txt}</span>
      </a>
      <div class="pcard__total num">${brl(r.total)}</div>
      ${p.voce ? `<small class="muted">Sua parte neste fechamento</small>` : `
        <div class="progress"><i style="width:${pct}%"></i></div>
        <small class="muted">Recebido ${brl(r.pago)}${r.falta > 0.009 ? ` · falta <b>${brl(r.falta)}</b>` : ""}</small>`}
      <ul class="pcard__itens">
        ${top.map((i) => `<li><span>${esc(i.descricao)} ${i.parcela ? `<small>${i.parcela}</small>` : ""}</span><b class="num ${i.parte < 0 ? "loss" : ""}">${brl(i.parte)}</b></li>`).join("")}
        ${r.itens.length > 5 ? `<li class="muted"><a href="#/pessoa/${p.id}?c=${ciclo}">+ ${r.itens.length - 5} itens — ver tudo</a></li>` : ""}
        ${!r.itens.length ? `<li class="muted">Nada neste fechamento.</li>` : ""}
      </ul>
      ${p.voce ? `<footer class="pcard__foot">
        <a class="btn btn--ghost btn--sm" href="#/relatorio?c=${ciclo}">📊 Relatório do mês</a>
      </footer>` : `<footer class="pcard__foot">
        <button type="button" class="btn btn--ghost btn--sm" data-action="recebi" data-pessoa="${p.id}">Recebi</button>
        ${r.pago > 0 ? `<button type="button" class="btn btn--ghost btn--sm" data-action="desfazer-recebi" data-pessoa="${p.id}" title="O pagamento voltou? Desfaz o último Recebi">↩ Desfazer</button>` : ""}
        <button type="button" class="btn btn--ghost btn--sm btn--whats" data-action="whats" data-pessoa="${p.id}">${ICON_WHATS}<span>Cobrar</span></button>
      </footer>`}
    </article>`;
}

function cartaoOutros(lista) {
  const total = soma(lista, (r) => r.total);
  const falta = soma(lista, (r) => Math.max(r.falta, 0));
  return `
    <article class="card pcard cor-cinza pcard--outros">
      <div class="pcard__head"><span class="avatar">+</span><div class="grow"><b>Outros</b><small>${lista.length} pessoas</small></div></div>
      <div class="pcard__total num">${brl(total)}</div>
      <small class="muted">Falta receber <b>${brl(falta)}</b></small>
      <ul class="pcard__itens pcard__itens--pessoas">
        ${organizando ? lista.sort((a, b) => a.pessoa.nome.localeCompare(b.pessoa.nome)).map((r) => `
          <li><span>${esc(r.pessoa.nome)}</span>
            <button type="button" class="btn btn--ghost btn--sm" data-action="grupo-pessoa" data-id="${r.id}" data-grupo="casa" title="Ganha um cartão só dela no Fechamento">↑ Cartão próprio</button></li>`).join("")
          || `<li class="muted">Ninguém em "Outros".</li>` : lista.sort((a, b) => b.total - a.total).map((r) => { const st = statusPessoa(r, ciclo); return `
          <li><a href="#/pessoa/${r.id}?c=${ciclo}"><span class="badge-dot ${st.cls}" title="${st.txt}"></span>${esc(r.pessoa.nome)}</a>
            <span class="pcard__acoes"><b class="num">${brl(r.total)}</b>
            <button type="button" class="icon-btn icon-btn--sm" data-action="recebi" data-pessoa="${r.id}" title="Registrar pagamento" aria-label="Registrar pagamento de ${esc(r.pessoa.nome)}">✓</button>
            ${r.pago > 0 ? `<button type="button" class="icon-btn icon-btn--sm" data-action="desfazer-recebi" data-pessoa="${r.id}" title="Desfazer o último pagamento" aria-label="Desfazer pagamento de ${esc(r.pessoa.nome)}">↩</button>` : ""}
            <button type="button" class="icon-btn icon-btn--sm btn--whats" data-action="whats" data-pessoa="${r.id}" title="Cobrar no WhatsApp" aria-label="Cobrar ${esc(r.pessoa.nome)} no WhatsApp">${ICON_WHATS}</button></span></li>`; }).join("")}
      </ul>
    </article>`;
}

function telaBoasVindas() {
  topo("Vamos começar", "Controle Financeiro");
  $("#view").innerHTML = `
    <div class="card"><div class="empty">
      <div class="empty__icon">R$</div>
      <h3>Seu fechamento, sem fórmula quebrada</h3>
      <p>Lance cada gasto uma vez, diga quem paga, e o sistema monta o fechamento de cada mês: quanto cada um deve, as parcelas dos próximos meses e as contas da casa divididas.</p>
      <form class="row comecar" id="formComecar">
        <input class="input" name="nome" placeholder="Seu nome" required autocomplete="given-name" />
        <button class="btn btn--primary">Começar do zero</button>
      </form>
      <div class="row"><button type="button" class="btn btn--ghost" data-action="exemplo">Ver com um exemplo</button></div>
      <p class="hint">O exemplo cria pessoas e gastos fictícios (Bruno, Carla, Dora…) para você ver como fica. Dá para apagar depois.</p>
    </div></div>`;
}

// ==========================================================
// Tela: Lançamentos
// ==========================================================
function telaLancamentos() {
  const R = resumo(ciclo);
  topo(`Gastos que entram em ${MESES[+ciclo.slice(5) - 1]}`, `Fechamento de ${nomeCiclo(ciclo)}`,
    navCiclo() + `<button type="button" class="btn btn--ghost btn--hide-sm" data-action="importar-fatura">Importar fatura</button>
    <button type="button" class="btn btn--primary btn--hide-sm" data-action="novo-lancamento">+ Novo gasto</button>`);
  const b = filtros.busca.toLowerCase();
  const bNum = /^[\d.,\sR$]+$/.test(b) ? parseValor(b) : null;
  let itens = R.itens.filter((i) =>
    (!b || i.descricao.toLowerCase().includes(b) || (i.forma || "").toLowerCase().includes(b) || (i.para || "").toLowerCase().includes(b) ||
      (bNum !== null && (Math.abs(Math.abs(i.valor) - bNum) < 0.005 || Math.abs(Math.abs(i.parte) - bNum) < 0.005))) &&
    (!filtros.pessoa || i.ids.includes(filtros.pessoa)) &&
    (!filtros.categoria || i.categoria === filtros.categoria) &&
    (!filtros.cartao || (filtros.cartao === "sem" ? !cartao(i.cartaoId) : i.cartaoId === filtros.cartao)) &&
    (!filtros.tipo || (filtros.tipo === "casa" && i.casa) || (filtros.tipo === "parcelado" && i.parcela) ||
      (filtros.tipo === "fixa" && i.tipo === "fixa") || (filtros.tipo === "credito" && i.valor < 0)));
  const fp = filtros.pessoa ? pessoa(filtros.pessoa) : null;
  const total = soma(itens, (i) => (fp ? i.parte : i.valor));
  const algumFiltro = filtros.busca || filtros.pessoa || filtros.categoria || filtros.cartao || filtros.tipo;

  $("#view").innerHTML = `
    ${abasFechamento("lancamentos")}
    ${faixaFaturas(R)}
    <div class="filters">
      <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="input" id="fBusca" placeholder="Buscar por nome ou valor…" value="${esc(filtros.busca)}" /></label>
      <select id="fCartao" aria-label="Cartão"><option value="">Todos os cartões</option>${cartoesAtivos().map((k) => `<option value="${k.id}" ${filtros.cartao === k.id ? "selected" : ""}>${esc(nomeCartao(k))}</option>`).join("")}<option value="sem" ${filtros.cartao === "sem" ? "selected" : ""}>Sem cartão</option></select>
      <select id="fPessoa" aria-label="Pessoa"><option value="">Todas as pessoas</option>${pessoasAtivas().map((p) => `<option value="${p.id}" ${filtros.pessoa === p.id ? "selected" : ""}>${esc(p.nome)}</option>`).join("")}</select>
      <select id="fCategoria" aria-label="Categoria"><option value="">Todas as categorias</option>${CATEGORIAS.map(([id, n, ic]) => `<option value="${id}" ${filtros.categoria === id ? "selected" : ""}>${ic} ${n}</option>`).join("")}</select>
      <select id="fTipo" aria-label="Tipo"><option value="">Todos os tipos</option>
        ${[["casa", "Contas da casa"], ["parcelado", "Parcelados"], ["fixa", "Despesas fixas"], ["credito", "Créditos"]].map(([v, n]) => `<option value="${v}" ${filtros.tipo === v ? "selected" : ""}>${n}</option>`).join("")}</select>
      ${algumFiltro ? `<button type="button" class="btn btn--ghost btn--sm" data-action="limpar-filtros">Limpar filtros</button>` : ""}
    </div>
    <div class="card">
      ${itens.length ? `<div class="table-wrap"><table class="table-cards">
        <thead><tr><th>Data</th><th>Descrição</th><th>Cartão</th><th>Quem paga</th><th class="r">Valor</th>${fp ? `<th class="r">Parte de ${esc(fp.nome)}</th>` : ""}<th></th></tr></thead>
        <tbody>${itens.map((i) => { const k = cartao(i.cartaoId); return `
          <tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}">
            <td data-label="Data" class="num">${i.data ? dataCurta(i.data) : `<span class="muted">${i.tipo === "fixa" ? "mensal" : i.parcela && !i.parcela.startsWith(i.ref.parcelaInicial + "/") ? "parcela" : "—"}</span>`}</td>
            <td class="c-full"><span class="desc"><span class="desc__ic" title="${esc(nomeCat(i.categoria))}">${iconeCat(i.categoria)}</span><span><b>${esc(i.descricao)}</b> ${tagsItem(i)}${i.casa ? ` <span class="tag tag--casa">casa</span>` : ""}<br><small class="muted">${esc(nomeCat(i.categoria))}</small></span></span></td>
            <td data-label="Cartão">${k ? `<span class="kchip" style="--k:${k.cor}"><i></i>${esc(k.nome)}</span>` : `<span class="muted">—</span>`}</td>
            <td data-label="Quem paga"><span class="quem">${i.ids.map((id) => `<span class="mini cor-${esc((pessoa(id) || {}).cor)}" title="${esc(nomePessoa(id))}">${esc(iniciais(nomePessoa(id)))}</span>`).join("")}</span>${i.ids.length > 1 ? `<small class="muted"> ÷${i.ids.length}</small>` : ""}</td>
            <td data-label="Valor" class="r num ${i.valor < 0 ? "loss" : ""}">${brl(i.valor)}</td>
            ${fp ? `<td data-label="Parte" class="r num"><b>${brl(i.parte)}</b></td>` : ""}
            <td class="r c-acao">${i.tipo === "fixa" ? `<button type="button" class="btn btn--ghost btn--sm" data-action="pular-fixa" data-id="${i.id}" title="Não cobrar esta fixa neste fechamento">Pular mês</button>` : ""}</td>
          </tr>`; }).join("")}
        </tbody></table></div>
        <div class="total-linha"><span>${itens.length} ${itens.length === 1 ? "item" : "itens"}${fp ? ` · parte de ${esc(fp.nome)}` : ""}</span><b class="num">${brl(total)}</b></div>`
      : `<div class="empty"><div class="empty__icon">🧾</div><h3>Nenhum gasto encontrado</h3><p>Lance um gasto, importe a fatura do banco ou mude os filtros. Parcelas de compras antigas e despesas fixas aparecem aqui sozinhas.</p>
          <div class="row"><button type="button" class="btn btn--primary" data-action="novo-lancamento">+ Novo gasto</button><button type="button" class="btn btn--ghost" data-action="importar-fatura">Importar fatura</button></div></div>`}
    </div>`;
  const busca = $("#fBusca");
  busca.addEventListener("input", () => { filtros.busca = busca.value; const pos = busca.selectionStart; telaLancamentos(); const n = $("#fBusca"); n.focus(); n.setSelectionRange(pos, pos); });
  $("#fPessoa").addEventListener("change", (e) => { filtros.pessoa = e.target.value; telaLancamentos(); });
  $("#fCartao").addEventListener("change", (e) => { filtros.cartao = e.target.value; telaLancamentos(); });
  $("#fCategoria").addEventListener("change", (e) => { filtros.categoria = e.target.value; telaLancamentos(); });
  $("#fTipo").addEventListener("change", (e) => { filtros.tipo = e.target.value; telaLancamentos(); });
}

// ==========================================================
// Tela: Pessoa
// ==========================================================
function telaPessoa(id) {
  const p = pessoa(id);
  if (!p) { location.hash = "#/inicio"; return; }
  const R = resumo(ciclo);
  const r = R.pp.get(id) || { itens: [], total: 0, pago: 0, falta: 0, pagamentos: [], pessoa: p };
  const st = statusPessoa(r, ciclo);
  topo(`<a href="#/fechamento?c=${ciclo}">Fechamento de ${nomeCiclo(ciclo)}</a>`, p.nome,
    navCiclo() + (p.voce ? "" : `
      <button type="button" class="btn btn--ghost btn--whats" data-action="whats" data-pessoa="${id}">${ICON_WHATS}<span>Cobrar</span></button>
      <button type="button" class="btn btn--ghost" data-action="link-pessoa" data-pessoa="${id}" title="Link para ${esc(p.nome)} ver o próprio extrato">🔗 Link</button>
      <button type="button" class="btn btn--ghost btn--hide-sm" data-action="copiar" data-pessoa="${id}">Copiar texto</button>
      <button type="button" class="btn btn--primary" data-action="recebi" data-pessoa="${id}">Recebi</button>`) +
    `<button type="button" class="icon-btn" data-action="editar-pessoa" data-id="${id}" title="Editar pessoa" aria-label="Editar pessoa">✎</button>`);

  const hist = [];
  for (let k = 5; k >= 0; k--) {
    const c = addCiclo(ciclo, -k);
    const x = resumo(c).pp.get(id);
    hist.push({ c, total: x ? x.total : 0, pago: x ? x.pago : 0, falta: x ? x.falta : 0 });
  }
  const proximas = [];
  for (let k = 1; k <= 3; k++) { const c = addCiclo(ciclo, k); const x = resumo(c).pp.get(id); proximas.push({ c, total: x ? x.total : 0 }); }

  $("#view").innerHTML = `
    <section class="profile">
      <div><span>Total do fechamento</span><b class="num">${brl(r.total)}</b><small>${r.itens.length} itens</small></div>
      ${p.voce ? "" : `<div><span>Recebido</span><b class="num">${brl(r.pago)}</b><small>${r.pagamentos.length} pagamento(s)</small></div>
      <div><span>Falta</span><b class="num ${r.falta > 0.009 ? "gain" : ""}">${brl(Math.max(r.falta, 0))}</b><small><span class="badge ${st.cls}">${st.txt}</span></small></div>`}
      <div><span>Próximo fechamento</span><b class="num">${brl(proximas[0].total)}</b><small>já comprometido (parcelas e fixas)</small></div>
    </section>
    <section class="grid-2">
      <div class="card">
        <div class="card__head"><h2>Gastos deste fechamento</h2></div>
        ${r.itens.length ? `<div class="table-wrap"><table class="tabela-compacta">
          <thead><tr><th>Descrição</th><th class="r">Valor total</th><th class="r">Parte</th></tr></thead>
          <tbody>${r.itens.map((i) => `<tr class="clickable" data-edit="${i.tipo}" data-id="${i.id}">
            <td>${esc(i.descricao)} ${tagsItem(i)}${i.ids.length > 1 ? ` <small class="muted">÷${i.ids.length}</small>` : ""}</td>
            <td class="r num muted">${brl(i.valor)}</td><td class="r num"><b class="${i.parte < 0 ? "loss" : ""}">${brl(i.parte)}</b></td></tr>`).join("")}</tbody>
          <tfoot><tr><td colspan="2"><b>Total</b></td><td class="r num"><b>${brl(r.total)}</b></td></tr></tfoot>
        </table></div>` : `<div class="card__body"><p class="muted">Nada neste fechamento.</p></div>`}
      </div>
      <div class="stack">
        ${p.voce ? "" : `<div class="card"><div class="card__head"><h2>Pagamentos recebidos</h2></div><div class="card__body">
          ${r.pagamentos.length ? `<div class="list">${r.pagamentos.map((g) => `
            <div class="list__item"><div class="grow"><b class="num">${brl(g.valor)}</b><small>${dataBr(g.data)}${g.obs ? " · " + esc(g.obs) : ""}</small></div>
            <button type="button" class="btn btn--ghost btn--sm" data-action="excluir-pag" data-id="${g.id}" title="O pagamento voltou? Desfaz este Recebi">↩ Desfazer</button></div>`).join("")}</div>`
            : `<p class="muted">Nenhum pagamento registrado neste fechamento.</p>`}
        </div></div>`}
        <div class="card"><div class="card__head"><h2>Últimos fechamentos</h2></div><div class="card__body">
          <table class="tabela-compacta"><thead><tr><th>Fechamento</th><th class="r">Total</th>${p.voce ? "" : `<th class="r">Situação</th>`}</tr></thead><tbody>
          ${hist.map((h) => `<tr class="${h.c === ciclo ? "linha-atual" : ""}"><td><a href="#/pessoa/${id}?c=${h.c}">${curtoCiclo(h.c)}</a></td><td class="r num">${brl(h.total)}</td>
            ${p.voce ? "" : `<td class="r">${h.total <= 0 ? "—" : h.falta <= 0.009 ? `<span class="badge badge--ok">Pago</span>` : `<span class="badge ${h.c < cicloHoje() ? "badge--late" : "badge--warn"}">falta ${brl(h.falta)}</span>`}</td>`}</tr>`).join("")}
          </tbody></table>
          <p class="hint mt-4">Próximos: ${proximas.map((x) => `${curtoCiclo(x.c)} <b>${brl(x.total)}</b>`).join(" · ")}</p>
        </div></div>
      </div>
    </section>`;
}

// ==========================================================
// Tela: Histórico
// ==========================================================
function telaHistorico() {
  topo("Últimos 12 fechamentos e o que já está comprometido", `Fechamento de ${nomeCiclo(ciclo)}`, navCiclo());
  const passados = [];
  for (let k = 11; k >= 0; k--) passados.push(resumo(addCiclo(ciclo, -k)));
  const futuros = [];
  for (let k = 1; k <= 6; k++) futuros.push(resumo(addCiclo(ciclo, k)));
  const campo = histModo === "total" ? "total" : "minha";
  const pontos = passados.map((R) => ({ rotulo: curtoCiclo(R.c), valor: R[campo], atual: R.c === ciclo, dica: `${nomeCiclo(R.c)}<br><b>${brl(R[campo])}</b>` }));
  const comValor = passados.filter((R) => R.total > 0);
  const media = comValor.length ? soma(comValor, (R) => R[campo]) / comValor.length : 0;

  $("#view").innerHTML = `
    ${abasFechamento("historico")}
    <div class="card">
      <div class="card__head"><div><h2>${histModo === "total" ? "Total de cada fechamento" : "Minha parte em cada fechamento"}</h2><p>Média dos meses com gastos: <b>${brl(media)}</b></p></div>
        <div class="seg" role="group" aria-label="O que mostrar">
          <button type="button" data-action="hist-modo" data-modo="total" class="${histModo === "total" ? "is-active" : ""}">Total</button>
          <button type="button" data-action="hist-modo" data-modo="minha" class="${histModo === "minha" ? "is-active" : ""}">Minha parte</button>
        </div></div>
      <div class="card__body">${graficoBarras(pontos, media)}</div>
    </div>
    <section class="grid-2">
      <div class="card"><div class="card__head"><h2>Fechamentos anteriores</h2></div>
        <div class="table-wrap"><table class="tabela-compacta">
          <thead><tr><th>Fechamento</th><th class="r">Total</th><th class="r">Minha parte</th><th class="r">Falta receber</th></tr></thead>
          <tbody>${[...passados].reverse().map((R) => `<tr class="${R.c === ciclo ? "linha-atual" : ""}">
            <td><a class="inline-link" href="#/fechamento?c=${R.c}">${curtoCiclo(R.c)}</a></td><td class="r num">${brl(R.total)}</td><td class="r num">${brl(R.minha)}</td>
            <td class="r num ${R.aReceber > 0.009 && R.c < cicloHoje() ? "gain" : ""}">${brl(R.aReceber)}</td></tr>`).join("")}</tbody>
        </table></div></div>
      <div class="card"><div class="card__head"><div><h2>Já comprometido</h2><p>Parcelas e despesas fixas que já vão cair nos próximos fechamentos</p></div></div>
        <div class="table-wrap"><table class="tabela-compacta">
          <thead><tr><th>Fechamento</th><th class="r">Total</th><th class="r">Minha parte</th></tr></thead>
          <tbody>${futuros.map((R) => `<tr><td><a class="inline-link" href="#/fechamento?c=${R.c}">${curtoCiclo(R.c)}</a> <small class="muted">${R.itens.length} itens</small></td>
            <td class="r num">${brl(R.total)}</td><td class="r num">${brl(R.minha)}</td></tr>`).join("")}</tbody>
        </table></div></div>
    </section>`;
  $("#view").insertAdjacentHTML("beforeend", cartaoDivida());
  ligarGrafico();
}

/** Gráfico de barras de uma série (SVG) com linha de média e dica ao passar o mouse. */
function graficoBarras(pontos, media) {
  const W = 720, H = 260, ml = 64, mr = 12, mt = 14, mb = 30;
  const max = Math.max(media, ...pontos.map((p) => p.valor), 1);
  const passo = Math.pow(10, Math.floor(Math.log10(max)));
  const topoY = Math.ceil(max / passo) * passo;
  const y = (v) => mt + (H - mt - mb) * (1 - Math.max(0, v) / topoY);
  const banda = (W - ml - mr) / pontos.length;
  const bw = Math.min(36, banda * 0.62);
  const linhas = [0, 0.25, 0.5, 0.75, 1].map((f) => topoY * f);
  const fmtEixo = (v) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `R$ ${Math.round(v)}`);
  const barras = pontos.map((p, i) => {
    const x = ml + banda * i + (banda - bw) / 2;
    const y0 = y(0), y1 = y(p.valor), h = y0 - y1;
    const rr = Math.min(4, h, bw / 2);
    const d = h > 0 ? `M${x},${y0} V${y1 + rr} Q${x},${y1} ${x + rr},${y1} H${x + bw - rr} Q${x + bw},${y1} ${x + bw},${y1 + rr} V${y0} Z` : "";
    return `<g class="bar ${p.atual ? "bar--atual" : ""}" data-i="${i}">
      <rect class="bar__hit" x="${ml + banda * i}" y="${mt}" width="${banda}" height="${H - mt - mb}" />
      ${d ? `<path class="bar__fill" d="${d}" />` : ""}
      <text class="bar__rot" x="${x + bw / 2}" y="${H - 10}" text-anchor="middle">${p.rotulo}</text></g>`;
  }).join("");
  return `<div class="chart chart--barras" data-pontos='${esc(JSON.stringify(pontos.map((p, i) => ({ dica: p.dica, x: (ml + banda * i + banda / 2) / W, y: y(p.valor) / H }))))}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras por fechamento">
      <g class="grid">${linhas.map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" />`).join("")}</g>
      <g class="axis">${linhas.map((v) => `<text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${fmtEixo(v)}</text>`).join("")}</g>
      ${barras}
      ${media > 0 ? `<line class="ref" x1="${ml}" x2="${W - mr}" y1="${y(media)}" y2="${y(media)}" /><text class="ref-label" x="${W - mr}" y="${y(media) - 6}" text-anchor="end">média</text>` : ""}
    </svg>
    <div class="tooltip"></div>
  </div>`;
}

function ligarGrafico() {
  $$(".chart--barras").forEach((ch) => {
    const pts = JSON.parse(ch.dataset.pontos);
    const tip = $(".tooltip", ch);
    $$(".bar", ch).forEach((g) => {
      const mostrar = () => {
        const p = pts[+g.dataset.i];
        tip.innerHTML = p.dica;
        tip.style.left = p.x * 100 + "%";
        tip.style.top = p.y * 100 + "%";
        ch.classList.add("is-hover");
        $$(".bar", ch).forEach((o) => o.classList.toggle("is-hot", o === g));
      };
      g.addEventListener("mouseenter", mostrar);
      g.addEventListener("click", mostrar);
    });
    ch.addEventListener("mouseleave", () => { ch.classList.remove("is-hover"); $$(".bar", ch).forEach((o) => o.classList.remove("is-hot")); });
  });
}
