// Telas de Ajustes e Despesas fixas, e cadastro de cartões.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Tela: Despesas fixas
// ==========================================================
function telaFixas() {
  topo(`<a href="#/ajustes">‹ Ajustes</a> · Entram sozinhas em todo fechamento`, "Despesas fixas", `<button type="button" class="btn btn--primary" data-action="nova-fixa">+ Nova fixa</button>`);
  const hoje = cicloHoje();
  const fixas = [...D().fixas].sort((a, b) => (b.ativo - a.ativo) || valorFixaEm(b, hoje) - valorFixaEm(a, hoje));
  const ativas = fixas.filter((f) => f.ativo && (!f.fim || f.fim >= cicloHoje()));
  const porPessoa = new Map();
  ativas.forEach((f) => {
    const l = ids(f.participantes).filter((id) => pessoa(id));
    const quem = l.length ? l : eu() ? [eu().id] : [];
    quem.forEach((id) => porPessoa.set(id, (porPessoa.get(id) || 0) + valorFixaEm(f, hoje) / quem.length));
  });
  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi"><span>Total fixo por mês</span><b class="num">${brl(soma(ativas, (f) => valorFixaEm(f, hoje)))}</b><small>${ativas.length} ativas</small></div>
      ${[...porPessoa.entries()].map(([id, v]) => `<div class="card kpi"><span>${esc(nomePessoa(id))}</span><b class="num">${brl(v)}</b><small>por mês</small></div>`).join("")}
    </section>
    <div class="card">
      ${fixas.length ? `<div class="table-wrap"><table class="table-cards">
        <thead><tr><th>Descrição</th><th>Categoria</th><th>Quem paga</th><th>Período</th><th class="r">Valor hoje</th><th></th></tr></thead>
        <tbody>${fixas.map((f) => { const q = ids(f.participantes); return `
          <tr class="clickable ${f.ativo ? "" : "is-off"}" data-edit="fixa" data-id="${f.id}">
            <td class="c-full"><b>${esc(f.descricao)}</b> ${f.casa ? `<span class="tag tag--casa">casa</span>` : ""} ${f.ativo ? "" : `<span class="badge badge--off">cancelada</span>`}</td>
            <td data-label="Categoria">${esc(nomeCat(f.categoria))}</td>
            <td data-label="Quem paga">${esc((q.length ? q : eu() ? [eu().id] : []).map(nomePessoa).join(", "))}</td>
            <td data-label="Período">desde ${curtoCiclo(f.inicio || cicloHoje())}${f.fim ? ` até ${curtoCiclo(f.fim)}` : ""}</td>
            <td data-label="Valor hoje" class="r num"><b>${brl(valorFixaEm(f, hoje))}</b>${(() => {
            const prox = reajustesDe(f).find((r) => r.mes > hoje);
            const antes = reajustesDe(f).filter((r) => r.mes <= hoje).length;
            return (prox ? `<br><small class="tag tag--fixa">→ ${brl(prox.valor)} em ${curtoCiclo(prox.mes)}</small>` : "") + (antes && !prox ? `<br><small class="muted">${antes} ${antes === 1 ? "aumento" : "aumentos"} no histórico</small>` : "");
          })()}</td>
          <td class="r c-acao">${f.ativo ? `<button type="button" class="btn btn--ghost btn--sm" data-action="reajuste-fixa" data-id="${f.id}" title="Mudar o valor daqui pra frente">Novo valor</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div>
      <p class="hint fixas-dica">Aumentou o preço? Use <b>Novo valor</b>: você escolhe a partir de qual mês vale, e os meses anteriores continuam com o valor antigo.</p>`
      : `<div class="empty"><div class="empty__icon">🔁</div><h3>Nenhuma despesa fixa</h3><p>Cadastre assinaturas (Netflix, Disney, YouTube), aluguel, internet… Elas entram sozinhas em todo fechamento, sem precisar lançar de novo.</p>
          <div class="row"><button type="button" class="btn btn--primary" data-action="nova-fixa">+ Nova fixa</button></div></div>`}
    </div>`;
}

// ==========================================================
// Tela: Ajustes
// ==========================================================
function telaAjustes() {
  topo("Pessoas, cartões, despesas fixas e dados", "Ajustes");
  const a = Store.ajustes;
  const todas = [...D().pessoas].sort((x, y) => (y.ativo - x.ativo) || (y.voce - x.voce) || (x.grupo === "casa" ? 0 : 1) - (y.grupo === "casa" ? 0 : 1) || x.ordem - y.ordem || x.nome.localeCompare(y.nome));
  const ks = [...D().cartoes].sort((x, y) => (y.ativo - x.ativo) || x.ordem - y.ordem || x.nome.localeCompare(y.nome));
  const fixasAtivas = D().fixas.filter((f) => f.ativo && (!f.fim || f.fim >= cicloHoje()));
  $("#view").innerHTML = `
    <section class="settings">
      <div class="stack">
        <div class="card">
          <div class="card__head"><div><h2>Cartões</h2><p>Cada um com seu dia de fechamento e vencimento</p></div><button type="button" class="btn btn--primary btn--sm" data-action="novo-cartao">+ Cartão</button></div>
          <div class="card__body"><div class="list">
            ${ks.map((k) => { const u = k.ativo ? usoCartao(k) : null; return `<button type="button" class="list__item list__item--btn ${k.ativo ? "" : "is-off"}" data-action="editar-cartao" data-id="${k.id}" style="--k:${k.cor}">
              <span class="kbolha"></span>
              <span class="grow"><b>${ehBeneficio(k) ? "🍽️ " : ""}${esc(nomeCartao(k))}</b><small>${esc(detalheCartao(k))}</small>
                ${u && u.limite ? `<span class="limite-cartao ${u.pct > 90 ? "is-ruim" : u.pct > 70 ? "is-atencao" : ""}"><span class="medidor medidor--sm"><i style="width:${Math.min(100, u.pct)}%"></i></span><small>${ehBeneficio(k) ? "usado no mês" : "usado"} ${brl(u.usado)} de ${brl(u.limite)} · <b>disponível ${brl(u.livre)}</b></small></span>` : ""}</span>
              <span class="muted">✎</span></button>`; }).join("") || `<p class="muted">Nenhum cartão. Cadastre para que cada compra caia sozinha na fatura certa.</p>`}
          </div></div>
        </div>
        <div class="card">
          <div class="card__head"><div><h2>Pessoas</h2><p>Quem divide gastos com você</p></div><button type="button" class="btn btn--primary btn--sm" data-action="nova-pessoa">+ Pessoa</button></div>
          <div class="card__body"><div class="list">
            ${todas.map((p) => `<button type="button" class="list__item list__item--btn ${p.ativo ? "" : "is-off"}" data-action="editar-pessoa" data-id="${p.id}">
              <span class="avatar cor-${esc(p.cor)} avatar--cor">${esc(iniciais(p.nome))}</span>
              <span class="grow"><b>${esc(p.nome)}${p.voce ? " (você)" : ""}</b><small>${p.grupo === "casa" ? "Coluna própria" : "Em Outros"}${p.morador ? " · divide a casa" : ""}${p.telefone ? " · " + esc(p.telefone) : ""}${p.ativo ? "" : " · inativa"}</small></span>
              <span class="muted">✎</span></button>`).join("") || `<p class="muted">Nenhuma pessoa cadastrada.</p>`}
          </div></div>
        </div>
      </div>
      <div class="stack">
        <a class="card atalho" href="#/fixas">
          <span class="atalho__ic">🔁</span>
          <span class="grow"><b>Despesas fixas</b><small>${fixasAtivas.length} ativas · ${brl(soma(fixasAtivas, (f) => f.valor))} por mês (assinaturas, aluguel…)</small></span>
          <span class="muted">›</span>
        </a>
        <div class="card">
          <div class="card__head"><h2>Aparência e controle</h2></div>
          <div class="card__body stack">
            <div class="f"><span>Tema</span>
              <div class="seg" role="group" aria-label="Tema">${[["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([v, n]) => `<button type="button" data-action="tema" data-tema="${v}" class="${(localStorage.getItem("cf_tema") || "auto") === v ? "is-active" : ""}">${n}</button>`).join("")}</div></div>
            <div class="row-btns"><button type="button" class="btn btn--ghost" data-action="apresentacao">▶ Ver apresentação</button><button type="button" class="btn btn--ghost" data-action="limites">Limites por categoria${lerLimites().size ? ` (${lerLimites().size})` : ""}</button></div>
          </div>
        </div>
        <form class="card" id="formAjustes">
          <div class="card__head"><h2>Cobrança</h2></div>
          <div class="card__body stack">
            <label class="f"><span>Chave Pix (vai na mensagem do WhatsApp)</span><input name="pix" value="${esc(a.pix)}" placeholder="CPF, e-mail, telefone ou chave aleatória" autocomplete="off" /></label>
            <div><button class="btn btn--primary">Salvar</button></div>
          </div>
        </form>
        <form class="card" id="formAcompanhar">
          <div class="card__head"><div><h2>👶 Acompanhar gastos de</h2><p>Ex.: seu filho. No novo gasto aparece um botão com o nome, e tudo soma mês a mês e no ano.</p></div></div>
          <div class="card__body stack">
            <label class="f"><span>Nomes (separe com vírgula)</span><input name="acompanhar" value="${esc(listaAcompanhar().join(", "))}" placeholder="Ex.: Thomas Issac" autocomplete="off" /></label>
            <div class="row-btns"><button class="btn btn--primary">Salvar</button>${listaAcompanhar().map((n) => `<a class="btn btn--ghost" href="#/acompanhar?n=${encodeURIComponent(n)}">Ver gastos de ${esc(n.split(" ")[0])}</a>`).join("")}</div>
          </div>
        </form>
        <div class="card">
          <div class="card__head"><h2>Dados e backup</h2></div>
          <div class="card__body stack">
            <div class="row-btns">
              <button type="button" class="btn btn--ghost" data-action="exportar-json">Baixar backup</button>
              <button type="button" class="btn btn--ghost" data-action="importar-json">Restaurar backup</button>
              <button type="button" class="btn btn--ghost" data-action="exportar-tudo-csv">Todos os lançamentos (CSV)</button>
            </div>
            <div class="row-btns"><button type="button" class="btn btn--ghost" data-action="exemplo">Carregar exemplo do fechamento</button>
              <button type="button" class="btn btn--ghost" data-action="exemplo-ano" data-valores="1">Carregar exemplo do ano</button></div>
            <p class="hint">O backup é um arquivo .json com tudo. O CSV abre no Excel.</p>
          </div>
        </div>
        <div class="card">
          <div class="card__head"><h2>Conexão e segurança</h2></div>
          <div class="card__body stack">
            ${Store.lembrando ? `<p class="note">🔓 Este aparelho não pede a senha até ${new Date(Number(localStorage.getItem("cf_lembrar_ate_v1"))).toLocaleDateString("pt-BR")}. <button type="button" class="link" data-action="esquecer-aparelho">Voltar a pedir a senha</button></p>` : ""}
            <p class="note">Os dados estão ${Store.modo === "sheets" ? "na sua <strong>Planilha Google</strong>." : "<strong>só neste navegador</strong>. Para usar no celular e no computador com os mesmos dados, conecte a Planilha Google (veja o LEIA-ME)."}</p>
            <div class="row-btns">
              <button type="button" class="btn btn--ghost" data-action="trocar-senha">Trocar senha</button>
              <button type="button" class="btn btn--ghost" data-action="conexao">Alterar conexão</button>
              <button type="button" class="btn btn--ghost" data-action="sair">Sair</button>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  $("#formAjustes").addEventListener("submit", async (e) => {
    e.preventDefault();
    await tarefa(() => Store.salvar("ajustes", { ...Store.ajustes, id: "geral", pix: e.target.pix.value.trim() }), "Salvo.");
  });
  $("#formAcompanhar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nomes = e.target.acompanhar.value.split(",").map((x) => x.trim()).filter(Boolean);
    await tarefa(() => Store.salvar("ajustes", { ...Store.ajustes, id: "geral", acompanhar: nomes.length ? nomes.join(",") : "-" }), "Salvo.");
    render();
  });
}

// ==========================================================
// Cartões
// ==========================================================
function abrirCartao(k = null) {
  const f = $("#formCartao");
  f.reset();
  k = k || { fechamento: "", vencimento: "", cor: "#1d4ed8", ativo: true, tipo: "credito" };
  $("#dlgCartaoTitle").textContent = k.id ? "Editar cartão" : "Novo cartão";
  f.id.value = k.id || "";
  f.nome.value = k.nome || "";
  f.titular.value = k.titular || "";
  f.fechamento.value = k.fechamento || "";
  f.vencimento.value = k.vencimento || "";
  f.limite.value = k.limite ? valorInput(k.limite) : "";
  f.saldoMensal.value = k.saldoMensal ? valorInput(k.saldoMensal) : "";
  tipoCartaoForm(k.tipo || (/sodexo|pluxee|alelo|\bvr\b|\bva\b|ticket|flash|caju|benef/i.test(k.nome || "") ? "beneficio" : "credito"));
  f.cor.value = k.cor || "#1d4ed8";
  f.ativo.value = String(k.ativo !== false);
  $("#btnExcluirCartao").hidden = !k.id;
  $("#dlgCartao").showModal();
  if (!k.id) setTimeout(() => f.nome.focus(), 50);
}

/** Mostra os campos de cartão de crédito ou de benefício */
function tipoCartaoForm(tipo) {
  const f = $("#formCartao");
  f.tipo.value = tipo;
  $$("[data-tipo-cartao]", f).forEach((b) => b.classList.toggle("is-active", b.dataset.tipoCartao === tipo));
  $$(".so-credito", f).forEach((el) => { el.hidden = tipo !== "credito"; });
  $$(".so-beneficio", f).forEach((el) => { el.hidden = tipo !== "beneficio"; });
}

async function salvarCartao(e) {
  e.preventDefault();
  const f = e.target;
  const beneficio = f.tipo.value === "beneficio";
  let fe = parseInt(f.fechamento.value, 10), ve = parseInt(f.vencimento.value, 10);
  if (!f.nome.value.trim()) return toast("Informe o nome do cartão.", true);
  if (beneficio) { fe = fe || 1; ve = ve || 1; }
  else if (!(fe >= 1 && fe <= 31) || !(ve >= 1 && ve <= 31)) return toast("Informe os dias de fechamento e vencimento (1 a 31).", true);
  const existe = f.id.value ? cartao(f.id.value) : null;
  const novo = { ...(existe || {}), id: f.id.value || undefined, nome: f.nome.value.trim(), titular: f.titular.value.trim(),
    fechamento: fe, vencimento: ve, cor: f.cor.value, ativo: f.ativo.value === "true", ordem: existe ? existe.ordem : D().cartoes.length + 1,
    tipo: beneficio ? "beneficio" : "credito", limite: beneficio ? null : parseValor(f.limite.value), saldoMensal: beneficio ? parseValor(f.saldoMensal.value) : null };
  // Mudou os dias ou o tipo? Os gastos deste mês em diante vão para a fatura certa (os meses passados ficam como estão)
  const mudar = [];
  if (existe && (existe.fechamento !== fe || existe.vencimento !== ve || existe.tipo !== novo.tipo)) {
    const hoje = cicloHoje();
    for (const l of D().lancamentos.filter((x) => x.cartaoId === existe.id && x.data && x.ciclo >= hoje)) {
      if (l.ciclo !== addCiclo(cicloDaData(l.data, existe.id), l.parcelaInicial - 1)) continue; // escolhida à mão
      mudar.push(l);
    }
  }
  await tarefa(async () => {
    const k = await Store.salvar("cartoes", novo);
    if (mudar.length) {
      const atual = mudar.map((l) => ({ ...l, ciclo: addCiclo(cicloDaData(l.data, k.id), l.parcelaInicial - 1) })).filter((l, i) => l.ciclo !== mudar[i].ciclo);
      if (atual.length) await Store.anexar({ lancamentos: atual });
    }
    await ligarCartaoAoAno(k);
  }, "Cartão salvo.");
  $("#dlgCartao").close();
  render();
}

// ==========================================================
// Ano espelha os cartões de Ajustes: cada cartão tem sua linha em
// "Saída: despesas variáveis", com o mesmo nome, cor, dias e ordem.
// ==========================================================
const detalheCartao = (k) => (ehBeneficio(k) ? `benefício${k.saldoMensal ? ` · ${brl(k.saldoMensal)}/mês` : ""}` : `fecha dia ${k.fechamento} · vence dia ${k.vencimento}${k.limite ? ` · limite ${brl(k.limite)}` : ""}`) + (k.ativo ? "" : " · cancelado");
const nomeBase = (n) => chaveNome(String(n || "").split(/\s+[-–(]/)[0]);

/** Lista as linhas que precisam mudar para o Ano ficar igual aos cartões (não grava nada). */
function mudancasCartoesAno() {
  const linhas = D().linhas;
  const comValores = new Set(D().valores.map((v) => v.linhaId));
  const cartoes = [...D().cartoes].sort((a, b) => (b.ativo - a.ativo) || a.ordem - b.ordem || a.nome.localeCompare(b.nome));
  const usadas = new Set(), mudar = [];
  let ordem = 0;
  for (const k of cartoes) {
    let l = linhas.find((x) => x.origem === `cartao:${k.id}`);
    // Linha antiga com o mesmo começo de nome (ex.: "Bradesco" ↔ "Bradesco (Outras pessoas)")
    if (!l && k.ativo) l = linhas.find((x) => x.tipo === "variavel" && !x.origem && !usadas.has(x.id) && nomeBase(x.nome) === nomeBase(k.nome));
    if (!l && !k.ativo) continue;
    const novo = { ...(l || { id: Store.uid(), tipo: "variavel", ativo: true }), tipo: "variavel", origem: `cartao:${k.id}`,
      nome: nomeCartao(k), detalhe: detalheCartao(k), cor: k.cor || "", ordem: ++ordem };
    if (l && !l.origem) novo.ativo = true;
    usadas.add(novo.id);
    if (!l || ["tipo", "origem", "nome", "detalhe", "cor", "ordem", "ativo"].some((c) => l[c] !== novo[c])) mudar.push(novo);
  }
  // Demais linhas de despesas variáveis vêm depois dos cartões.
  // Linha de cartão que não existe mais em Ajustes e está vazia sai do Ano.
  for (const l of linhas.filter((x) => x.tipo === "variavel" && !usadas.has(x.id)).sort((a, b) => a.ordem - b.ordem)) {
    const ordemNova = ++ordem;
    const cartaoSumiu = l.ativo && !l.origem && /fecha (dia )?\d+ · vence/.test(l.detalhe || "") && !comValores.has(l.id);
    if (cartaoSumiu) mudar.push({ ...l, ativo: false, ordem: ordemNova });
    else if (l.ordem !== ordemNova) mudar.push({ ...l, ordem: ordemNova });
  }
  return mudar;
}

/** Grava as mudanças, se houver. Devolve true quando mudou algo. */
async function sincronizarCartoesAno() {
  const mudar = mudancasCartoesAno();
  if (!mudar.length) return false;
  await Store.anexar({ linhas: mudar });
  return true;
}
/** Chamado ao salvar um cartão. */
const ligarCartaoAoAno = () => sincronizarCartoesAno();

// ==========================================================
// Novo valor de uma despesa fixa (aumento ou redução)
// Vale do mês escolhido em diante; os meses anteriores continuam com o valor antigo.
// ==========================================================
function abrirReajuste(fixaId) {
  const fx = Store.get("fixas", fixaId);
  if (!fx) return;
  const f = $("#formReajuste");
  f.reset();
  f.fixaId.value = fixaId;
  const hoje = cicloHoje();
  // Só meses de agora em diante: o que já passou nunca muda
  const inicio = fx.inicio > hoje ? fx.inicio : hoje;
  f.mes.innerHTML = Array.from({ length: 25 }, (_, i) => addCiclo(inicio, i))
    .map((c) => `<option value="${c}">${nomeCiclo(c)}${c === hoje ? " (este mês)" : c === addCiclo(hoje, 1) ? " (próximo mês)" : ""}</option>`).join("");
  f.mes.value = inicio === hoje ? addCiclo(hoje, 1) : inicio;
  $("#dlgReajusteTitle").textContent = `Novo valor — ${fx.descricao}`;
  $("#reajusteInfo").innerHTML = `Valor de hoje: <b class="num">${brl(valorFixaEm(fx, hoje))}</b>`;
  desenharHistoricoReajuste(fx);
  resumoReajuste();
  $("#dlgReajuste").showModal();
  setTimeout(() => f.valor.focus(), 50);
}

function desenharHistoricoReajuste(fx) {
  const hoje = cicloHoje();
  const lista = [{ mes: fx.inicio, valor: fx.valor, original: true }, ...reajustesDe(fx)];
  $("#reajusteHistorico").innerHTML = `
    <h3 class="subtitulo">Histórico de valores</h3>
    <div class="list">${lista.map((r) => `
      <div class="list__item">
        <div class="grow"><b class="num">${brl(r.valor)}</b><small>${r.original ? "valor inicial, " : ""}desde ${nomeCiclo(r.mes)}${r.mes > hoje ? " · ainda vai começar" : ""}</small></div>
        ${!r.original && r.mes >= hoje ? `<button type="button" class="icon-btn" data-action="excluir-reajuste" data-id="${fx.id}" data-mes="${r.mes}" aria-label="Desfazer o valor de ${nomeCiclo(r.mes)}" title="Desfazer">✕</button>` : ""}
      </div>`).join("")}</div>
    <p class="hint">Valores de meses que já passaram ficam guardados e não podem ser apagados aqui.</p>`;
}

function resumoReajuste() {
  const f = $("#formReajuste");
  const fx = Store.get("fixas", f.fixaId.value);
  const v = parseValor(f.valor.value);
  const el = $("#reajusteResumo");
  if (!fx || !v || !f.mes.value) { el.hidden = true; return; }
  const antes = valorFixaEm(fx, addCiclo(f.mes.value, -1));
  const dif = v - antes;
  el.hidden = false;
  el.innerHTML = `Até <b>${nomeCiclo(addCiclo(f.mes.value, -1))}</b>: ${brl(antes)} (não muda).<br>A partir de <b>${nomeCiclo(f.mes.value)}</b>: <b>${brl(v)}</b> ${dif ? `(${dif > 0 ? "+" : "−"}${brl(Math.abs(dif))} por mês)` : "(mesmo valor)"}.`;
}

async function salvarReajuste(e) {
  e.preventDefault();
  const f = e.target;
  const fx = Store.get("fixas", f.fixaId.value);
  const v = parseValor(f.valor.value);
  if (!fx) return;
  if (!v || v <= 0) return toast("Informe o novo valor.", true);
  const mes = f.mes.value;
  // Troca (ou cria) o valor daquele mês; os outros reajustes continuam
  const lista = reajustesDe(fx).filter((r) => r.mes !== mes);
  lista.push({ mes, valor: v });
  lista.sort((a, b) => a.mes.localeCompare(b.mes));
  await tarefa(() => Store.salvar("fixas", { ...fx, reajustes: lista.map((r) => `${r.mes}:${r2(r.valor)}`).join(",") }),
    `${fx.descricao}: ${brl(v)} a partir de ${curtoCiclo(mes)}. Os meses anteriores não mudaram.`);
  $("#dlgReajuste").close();
  render();
}

async function excluirReajuste(fixaId, mes) {
  const fx = Store.get("fixas", fixaId);
  if (!fx || mes < cicloHoje()) return;
  const lista = reajustesDe(fx).filter((r) => r.mes !== mes);
  await tarefa(() => Store.salvar("fixas", { ...fx, reajustes: lista.map((r) => `${r.mes}:${r2(r.valor)}`).join(",") }), "Novo valor desfeito.");
  const atual = Store.get("fixas", fixaId);
  desenharHistoricoReajuste(atual);
  $("#reajusteInfo").innerHTML = `Valor de hoje: <b class="num">${brl(valorFixaEm(atual, cicloHoje()))}</b>`;
  resumoReajuste();
  render();
}
