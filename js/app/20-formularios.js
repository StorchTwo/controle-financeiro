// Formulários de gasto, despesa fixa, pessoa, pagamento, cobrança e 'cobrar todos'.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Formulário: lançamento
// ==========================================================
function opcoesCiclo(sel, atual, vazio = false) {
  const base = cicloHoje();
  const lista = [];
  for (let k = -12; k <= 12; k++) lista.push(addCiclo(base, k));
  if (atual && !lista.includes(atual)) lista.push(atual);
  lista.sort();
  sel.innerHTML = (vazio ? `<option value="">Sem data de fim</option>` : "") +
    lista.map((c) => `<option value="${c}">${nomeCiclo(c)}</option>`).join("");
  sel.value = atual || (vazio ? "" : base);
}

function pickerPessoas(cont, selecionados) {
  cont.innerHTML = pessoasAtivas().map((p) => `
    <label class="pick cor-${esc(p.cor)}"><input type="checkbox" value="${p.id}" ${selecionados.includes(p.id) ? "checked" : ""} /><i></i>${esc(p.nome)}</label>`).join("")
    || `<p class="hint">Cadastre pessoas em Ajustes.</p>`;
}
const pegos = (cont) => $$("input:checked", cont).map((i) => i.value);

/** Preenche um <select> de cartões (ativos + o atual, mesmo se cancelado) */
function opcoesCartao(sel, atual, rotuloSem = "Sem cartão (Pix, dinheiro, débito)") {
  const lista = cartoesAtivos();
  const k = cartao(atual);
  if (k && !lista.includes(k)) lista.push(k);
  sel.innerHTML = lista.map((x) => `<option value="${x.id}">${ehBeneficio(x) ? `🍽️ ${esc(nomeCartao(x))} — benefício` : `💳 ${esc(nomeCartao(x))} — fecha dia ${x.fechamento} · vence dia ${x.vencimento}`}</option>`).join("") + `<option value="">${rotuloSem}</option>`;
  sel.value = k ? k.id : "";
}

/** Botões "Gasto de: Thomas Issac" (nomes acompanhados) */
function pickerPara(atual) {
  const nomes = listaAcompanhar();
  if (atual && !nomes.includes(atual)) nomes.push(atual);
  $("#lancParaCampo").hidden = !nomes.length;
  $("#lancPara").innerHTML = nomes.map((n) => `<label class="para-chip"><input type="checkbox" name="para" value="${esc(n)}" ${n === atual ? "checked" : ""} /><span>👶 ${esc(n)}</span></label>`).join("");
}
const paraEscolhido = () => { const i = $("#lancPara input:checked"); return i ? i.value : ""; };

function opcoesParcelas(sel, n) {
  const max = Math.max(24, n || 1);
  sel.innerHTML = Array.from({ length: max }, (_, i) => `<option value="${i + 1}">${i === 0 ? "À vista (1×)" : `${i + 1}×`}</option>`).join("");
  sel.value = String(n || 1);
}

function abrirLanc(l = null, extra = {}) {
  const f = $("#formLanc");
  f.reset();
  const novo = !l;
  const me = eu();
  const ultimoCartao = localStorage.getItem("cf_ultimo_cartao");
  l = l || { data: ciclo === cicloHoje() ? hojeIso() : `${ciclo}-01`, participantes: me ? me.id : "", parcelas: 1, parcelaInicial: 1, categoria: "",
    cartaoId: cartao(ultimoCartao) && cartao(ultimoCartao).ativo ? ultimoCartao : (cartoesAtivos()[0] || {}).id || "", ...extra };
  if (novo && extra.casa) { l.casa = true; l.categoria = "casa"; l.participantes = moradores().map((p) => p.id).join(","); }
  $("#dlgLancTitle").textContent = novo ? "Novo gasto" : "Editar gasto";
  f.id.value = l.id || "";
  f.descricao.value = l.descricao || "";
  f.valor.value = l.valor ? valorInput(Math.abs(l.valor)) : "";
  f.credito.checked = (l.valor || 0) < 0;
  f.data.value = l.data || "";
  opcoesCartao(f.cartaoId, l.cartaoId);
  opcoesParcelas(f.parcelas, l.parcelas);
  f.pagas.value = Math.max(0, (l.parcelaInicial || 1) - 1);
  // Fatura: a gravada (edição) ou a calculada pela data + cartão (novo)
  const cicloCalc = l.ciclo || (l.data ? cicloDaData(l.data, l.cartaoId) : ciclo);
  opcoesCiclo(f.ciclo, cicloCalc);
  f.dataset.cicloManual = l.ciclo && l.data && l.ciclo !== cicloDaData(l.data, l.cartaoId) ? "1" : "";
  f.dataset.catManual = l.categoria ? "1" : "";
  f.categoria.value = l.categoria || "outros";
  f.casa.checked = !!l.casa;
  f.obs.value = l.obs || "";
  pickerPessoas($("#lancPessoas"), ids(l.participantes));
  pickerPara(l.para || "");
  $("#btnExcluirLanc").hidden = novo;
  $("#btnLancEmprestimo").hidden = novo;
  $("#btnLancRepetir").hidden = novo;
  // Abre "Mais opções" se o gasto usa alguma delas
  $("#lancMais").open = !novo && (l.casa || (l.valor || 0) < 0 || l.parcelaInicial > 1 || !!l.obs || f.dataset.cicloManual === "1");
  resumoLanc();
  $("#dlgLanc").showModal();
  if (novo) setTimeout(() => f.descricao.focus(), 50);
}

/** Recalcula a fatura pela data e pelo cartão (se a pessoa não escolheu outra à mão). */
function recalcularCicloLanc() {
  const f = $("#formLanc");
  if (f.dataset.cicloManual === "1" || !f.data.value) return;
  const pagas = Math.max(0, parseInt(f.pagas.value, 10) || 0);
  // Compra antiga: a data é da 1ª parcela; a fatura de agora é a da parcela "pagas + 1"
  opcoesCiclo(f.ciclo, addCiclo(cicloDaData(f.data.value, f.cartaoId.value), pagas));
}

function resumoLanc() {
  const f = $("#formLanc");
  const v = parseValor(f.valor.value) || 0;
  const n = Math.max(1, parseInt(f.parcelas.value, 10) || 1);
  const k = Math.min(n, Math.max(0, parseInt(f.pagas.value, 10) || 0) + 1);
  const quem = pegos($("#lancPessoas"));
  const kc = cartao(f.cartaoId.value);
  $("#lblValor").textContent = n > 1 ? "Valor de cada parcela (R$) *" : "Valor (R$) *";
  const partes = [];
  if (kc && !ehBeneficio(kc) && f.ciclo.value) {
    const venc = vencimentoFatura(kc, f.ciclo.value), fecha = fechamentoFatura(kc, f.ciclo.value);
    const d = f.data.value;
    const jaFechou = d && f.dataset.cicloManual !== "1" && +d.slice(8) >= Math.min(kc.fechamento, diasNoMes(d.slice(0, 7)));
    partes.push(`💳 Fatura do <b>${esc(kc.nome)}</b> que fecha em <b>${dataCurta(fecha)}</b> e vence em <b>${dataBr(venc)}</b>.${jaFechou && Math.max(0, parseInt(f.pagas.value, 10) || 0) === 0 ? ` Como a compra foi no dia ${kc.fechamento} ou depois, a fatura do mês já tinha fechado.` : ""}`);
  }
  if (v) {
    const mesTxt = `<b>${MESES[+f.ciclo.value.slice(5) - 1]}</b>`;
    const onde = kc && ehBeneficio(kc) ? `no benefício <b>${esc(kc.nome)}</b> de ${mesTxt}` : `no fechamento de ${mesTxt}`;
    if (n > 1) partes.push(`${n}× de ${brl(v)} = <b>${brl(v * n)}</b>. Parcela ${k}/${n} entra ${onde}; a última, em <b>${curtoCiclo(addCiclo(f.ciclo.value, n - k))}</b>.`);
    else partes.push(`Entra ${onde}.`);
    if (quem.length > 1) partes.push(`Cada um dos ${quem.length} paga <b>${brl(v / quem.length)}</b>${n > 1 ? " por mês" : ""}.`);
    else if (quem.length === 1 && !(eu() && quem[0] === eu().id)) partes.push(`Tudo na conta de <b>${esc(nomePessoa(quem[0]))}</b>.`);
    if (f.credito.checked) partes.push("Como é crédito, o valor <b>abate</b> do total.");
  }
  if (paraEscolhido()) partes.push(`👶 Soma nos gastos de <b>${esc(paraEscolhido())}</b>.`);
  const el = $("#lancResumo");
  el.innerHTML = partes.join(" ");
  el.hidden = !partes.length;
  const extras = [`${iconeCat(f.categoria.value)} ${nomeCat(f.categoria.value)}`];
  if (f.casa.checked) extras.push("conta da casa");
  if (k > 1) extras.push(`já pagou ${k - 1}`);
  if (f.credito.checked) extras.push("crédito");
  $("#lancMaisResumo").textContent = "· " + extras.join(" · ");
}

async function salvarLanc(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  const n = Math.max(1, parseInt(f.parcelas.value, 10) || 1);
  const k = Math.max(0, parseInt(f.pagas.value, 10) || 0) + 1;
  const quem = pegos($("#lancPessoas"));
  if (!f.descricao.value.trim()) return toast("Diga o que foi o gasto.", true);
  if (!v || v <= 0) return toast("Informe um valor maior que zero.", true);
  if (k > n) { $("#lancMais").open = true; return toast(`Já pagou ${k - 1} de ${n} parcelas? Então não sobra nenhuma.`, true); }
  if (!quem.length) return toast("Escolha quem paga.", true);
  const antigo = f.id.value ? Store.get("lancamentos", f.id.value) : null;
  const obj = {
    id: f.id.value || undefined, descricao: f.descricao.value.trim(), valor: f.credito.checked ? -v : v,
    data: f.data.value, ciclo: f.ciclo.value, categoria: f.categoria.value, participantes: quem.join(","),
    casa: f.casa.checked, parcelas: n, parcelaInicial: k, cartaoId: f.cartaoId.value, forma: antigo ? antigo.forma : "", obs: f.obs.value.trim(),
    para: paraEscolhido(),
  };
  localStorage.setItem("cf_ultimo_cartao", f.cartaoId.value);
  await tarefa(() => Store.salvar("lancamentos", obj), f.id.value ? "Gasto atualizado." : `Gasto lançado em ${curtoCiclo(obj.ciclo)}.`);
  $("#dlgLanc").close();
  render();
}

// ==========================================================
// Formulário: despesa fixa
// ==========================================================
function abrirFixa(fx = null) {
  const f = $("#formFixa");
  f.reset();
  const novo = !fx;
  const me = eu();
  fx = fx || { participantes: me ? me.id : "", categoria: "assinaturas", inicio: ciclo, ativo: true };
  $("#dlgFixaTitle").textContent = novo ? "Nova despesa fixa" : "Editar despesa fixa";
  f.id.value = fx.id || "";
  f.descricao.value = fx.descricao || "";
  f.valor.value = fx.valor ? valorInput(fx.id ? valorFixaEm(fx, cicloHoje()) : fx.valor) : "";
  f.categoria.value = fx.categoria;
  f.casa.checked = !!fx.casa;
  opcoesCartao(f.cartaoId, fx.cartaoId, "Não é no cartão (boleto, Pix…)");
  opcoesCiclo(f.inicio, fx.inicio || ciclo);
  opcoesCiclo(f.fim, fx.fim || "", true);
  f.ativo.value = String(fx.ativo !== false);
  pickerPessoas($("#fixaPessoas"), ids(fx.participantes));
  const nomesPara = listaAcompanhar();
  if (fx.para && !nomesPara.includes(fx.para)) nomesPara.push(fx.para);
  f.para.innerHTML = `<option value="">Ninguém (não acompanhar)</option>` + nomesPara.map((n) => `<option value="${esc(n)}">👶 ${esc(n)}</option>`).join("");
  f.para.value = fx.para || "";
  $("#btnExcluirFixa").hidden = novo;
  $("#btnReajusteFixa").hidden = novo || !fx.ativo;
  $("#dlgFixa").showModal();
}

async function salvarFixa(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  const quem = pegos($("#fixaPessoas"));
  if (!f.descricao.value.trim()) return toast("Informe a descrição.", true);
  if (!v || v <= 0) return toast("Informe um valor maior que zero.", true);
  if (!quem.length) return toast("Escolha quem paga.", true);
  if (f.fim.value && f.fim.value < f.inicio.value) return toast("O fim não pode ser antes do início.", true);
  const antiga = f.id.value ? Store.get("fixas", f.id.value) : null;
  const dados = { descricao: f.descricao.value.trim(), valor: v, categoria: f.categoria.value, participantes: quem.join(","),
    casa: f.casa.checked, inicio: f.inicio.value, fim: f.fim.value, ativo: f.ativo.value === "true", cartaoId: f.cartaoId.value, para: f.para.value };
  const hoje = cicloHoje();
  // Mudou o valor de uma fixa que já existia antes? Vira um "novo valor" a partir deste mês:
  // os meses que já passaram continuam com o valor antigo.
  if (antiga && antiga.inicio < hoje && dados.inicio === antiga.inicio && v !== valorFixaEm(antiga, hoje) && antiga.participantes === dados.participantes) {
    const lista = reajustesDe(antiga).filter((r) => r.mes !== hoje);
    lista.push({ mes: hoje, valor: v });
    lista.sort((a, b) => a.mes.localeCompare(b.mes));
    await tarefa(() => Store.salvar("fixas", { ...antiga, ...dados, valor: antiga.valor, reajustes: lista.map((r) => `${r.mes}:${r2(r.valor)}`).join(",") }),
      `Novo valor vale a partir de ${curtoCiclo(hoje)}. Os meses anteriores ficaram como estavam.`);
    $("#dlgFixa").close();
    render();
    return;
  }
  // Mudou quem paga numa fixa antiga? Encerra a antiga no mês anterior e cria outra,
  // para não alterar a divisão dos fechamentos que já passaram.
  if (antiga && (antiga.valor !== v || antiga.participantes !== dados.participantes) && antiga.inicio < hoje && dados.inicio === antiga.inicio) {
    dados.valor = v;
    await tarefa(async () => {
      await Store.salvar("fixas", { ...antiga, fim: addCiclo(hoje, -1) });
      await Store.salvar("fixas", { ...dados, inicio: hoje, pulos: antiga.pulos, reajustes: reajustesDe(antiga).filter((r) => r.mes > hoje).map((r) => `${r.mes}:${r.valor}`).join(",") });
    }, `Valor novo vale a partir de ${curtoCiclo(hoje)}. Os meses anteriores ficaram como estavam.`);
  } else {
    await tarefa(() => Store.salvar("fixas", { ...(antiga || {}), ...dados, id: f.id.value || undefined }), "Despesa fixa salva.");
  }
  $("#dlgFixa").close();
  render();
}

// ==========================================================
// Formulário: pessoa
// ==========================================================
function abrirPessoa(p = null) {
  const f = $("#formPessoa");
  f.reset();
  p = p || { grupo: "casa", cor: CORES[D().pessoas.length % CORES.length][0], ativo: true };
  $("#dlgPessoaTitle").textContent = p.id ? "Editar pessoa" : "Nova pessoa";
  f.id.value = p.id || "";
  f.nome.value = p.nome || "";
  f.telefone.value = p.telefone || "";
  f.grupo.value = p.grupo;
  f.morador.checked = !!p.morador;
  f.voce.checked = !!p.voce;
  f.ativo.value = String(p.ativo !== false);
  $("#pessoaCores").innerHTML = CORES.map(([id, n]) => `<label class="cor cor-${id}" title="${n}"><input type="radio" name="cor" value="${id}" ${p.cor === id ? "checked" : ""} /><i></i><span class="sr">${n}</span></label>`).join("");
  $("#dlgPessoa").showModal();
}

async function salvarPessoa(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.nome.value.trim()) return toast("Informe o nome.", true);
  const voce = f.voce.checked;
  const obj = { id: f.id.value || undefined, nome: f.nome.value.trim(), telefone: f.telefone.value.trim(), grupo: f.grupo.value,
    morador: f.morador.checked, voce, cor: (f.cor && f.cor.value) || "azul", ativo: f.ativo.value === "true",
    ordem: f.id.value ? (pessoa(f.id.value) || {}).ordem : D().pessoas.length + 1 };
  await tarefa(async () => {
    const salva = await Store.salvar("pessoas", obj);
    if (voce) for (const o of D().pessoas.filter((x) => x.voce && x.id !== salva.id)) await Store.salvar("pessoas", { ...o, voce: false });
  }, "Pessoa salva.");
  $("#dlgPessoa").close();
  render();
}

// ==========================================================
// Pagamentos, cobrança, renda
// ==========================================================
function abrirPag(pessoaId) {
  const r = resumo(ciclo).pp.get(pessoaId);
  const f = $("#formPag");
  f.reset();
  f.pessoaId.value = pessoaId;
  f.ciclo.value = ciclo;
  f.valor.value = r && r.falta > 0 ? valorInput(r.falta) : "";
  f.data.value = hojeIso();
  $("#pagInfo").innerHTML = `${esc(nomePessoa(pessoaId))} · fechamento ${curtoCiclo(ciclo)}<br>Total ${brl(r ? r.total : 0)} · já recebido ${brl(r ? r.pago : 0)}`;
  $("#dlgPag").showModal();
}

async function salvarPag(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  if (!v) return toast("Informe o valor recebido.", true);
  await tarefa(() => Store.salvar("pagamentos", { pessoaId: f.pessoaId.value, ciclo: f.ciclo.value, valor: v, data: f.data.value, obs: f.obs.value.trim() }), "Pagamento registrado.");
  $("#dlgPag").close();
  render();
}

/** Uma linha de item para o WhatsApp: "• Tênis — parcela 2 de 3 (falta 1) · R$ 40,00" */
function linhaWhats(i) {
  const det = [];
  if (i.parcela) { const [k, n] = i.parcela.split("/"); det.push(`parcela ${k} de ${n}${i.faltam > 0 ? ` · falta${i.faltam > 1 ? "m" : ""} ${i.faltam}` : " · última ✅"}`); }
  if (i.ids.length > 1) det.push(`${brl(i.valor)} ÷ ${i.ids.length}`);
  return `• ${i.descricao}${det.length ? ` _(${det.join(" · ")})_` : ""}: *${brl(i.parte)}*`;
}

/** Itens da pessoa separados em grupos (casa, fixas, cada cartão, benefício, sem cartão, créditos) */
function gruposWhats(itens) {
  const g = [];
  const add = (titulo, lista) => { if (lista.length) g.push({ titulo, lista, total: r2(soma(lista, (i) => i.parte)) }); };
  const creditos = itens.filter((i) => i.valor < 0);
  const resto = itens.filter((i) => i.valor >= 0);
  add("🏠 *Contas da casa*", resto.filter((i) => i.casa));
  add("🔁 *Despesas fixas (todo mês)*", resto.filter((i) => !i.casa && i.tipo === "fixa"));
  const cart = resto.filter((i) => !i.casa && i.tipo !== "fixa");
  for (const k of [...D().cartoes].sort((a, b) => a.ordem - b.ordem)) {
    const l = cart.filter((i) => i.cartaoId === k.id);
    add(ehBeneficio(k) ? `🍽️ *${k.nome} (benefício)*` : `💳 *Cartão de crédito — ${nomeCartao(k)}*`, l);
  }
  add("💵 *Pix / dinheiro / débito*", cart.filter((i) => !cartao(i.cartaoId)));
  add("↩️ *Créditos e descontos (abatem do total)*", creditos);
  return g;
}

/** Parcelas que ainda vão cair depois deste fechamento, na parte da pessoa */
function parcelasFuturas(pessoaId, c) {
  return resumo(c).pp.get(pessoaId)?.itens.filter((i) => i.tipo === "lanc" && i.faltam > 0)
    .map((i) => ({ desc: i.descricao, faltam: i.faltam, parte: i.parte, fim: addCiclo(c, i.faltam) })) || [];
}

/** Desfaz o último "Recebi" da pessoa neste fechamento (o pagamento voltou / foi engano). */
async function desfazerRecebi(pessoaId) {
  const lista = D().pagamentos.filter((g) => g.ciclo === ciclo && g.pessoaId === pessoaId)
    .sort((a, b) => (b.data || "").localeCompare(a.data || "") || b.criadoEm.localeCompare(a.criadoEm));
  if (!lista.length) return toast("Nenhum pagamento para desfazer neste mês.", true);
  const g = lista[0];
  const ok = await confirmar(`Desfazer o pagamento de ${nomePessoa(pessoaId)}?`,
    `O valor de ${brl(g.valor)}${g.data ? ` recebido em ${dataBr(g.data)}` : ""} volta a constar como em aberto em ${curtoCiclo(ciclo)}.${lista.length > 1 ? ` (Há ${lista.length} pagamentos neste mês; os outros continuam.)` : ""}`, "Desfazer");
  if (!ok) return;
  await tarefa(() => Store.excluir("pagamentos", g.id), "Pagamento desfeito. O valor voltou a ficar em aberto.");
  render();
}

function textoCobranca(pessoaId) {
  const r = resumo(ciclo).pp.get(pessoaId);
  const p = pessoa(pessoaId);
  if (!r || !p) return "";
  const pix = Store.ajustes.pix;
  const mes = `${MESES[+ciclo.slice(5) - 1]}/${ciclo.slice(0, 4)}`;
  const linhas = [`Oi, ${p.nome.split(" ")[0]}! 👋`, `Segue o seu fechamento de *${mes}*:`, ""];
  for (const gr of gruposWhats(r.itens)) {
    linhas.push(gr.titulo, ...gr.lista.map(linhaWhats));
    if (gr.lista.length > 1) linhas.push(`   Subtotal: ${brl(gr.total)}`);
    linhas.push("");
  }
  const atraso = atrasoDe(pessoaId);
  linhas.push("━━━━━━━━━━━━━━", `💰 *Total do mês: ${brl(r.total)}*`);
  if (r.pago > 0) linhas.push(`✅ Já recebido: ${brl(r.pago)}`, `👉 *Falta: ${brl(Math.max(r.falta, 0))}*`);
  if (atraso > 0.009) linhas.push(`⚠️ Em aberto de meses anteriores: *${brl(atraso)}*`, `🧾 *Total para acertar: ${brl(Math.max(r.falta, 0) + atraso)}*`);
  const fut = parcelasFuturas(pessoaId, ciclo);
  if (fut.length) {
    linhas.push("", "📅 *Parcelas que ainda vão vir:*");
    fut.forEach((x) => linhas.push(`• ${x.desc}: mais ${x.faltam}× de ${brl(x.parte)} (até ${curtoCiclo(x.fim)})`));
    const prox = resumo(addCiclo(ciclo, 1)).pp.get(pessoaId);
    if (prox && prox.total > 0) linhas.push(`Já previsto para ${MESES[+addCiclo(ciclo, 1).slice(5) - 1]}: ${brl(prox.total)}`);
  }
  if (pix) linhas.push("", `🔑 Pix: ${pix}`);
  if (p.linkToken && Store.nuvem) linhas.push("", `🔗 Veja tudo, item por item: ${linkNuvem(p)}`);
  return linhas.filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n").trim();
}

function cobrar(pessoaId) {
  window.open(linkWhats(pessoa(pessoaId).telefone, textoCobranca(pessoaId)), "_blank", "noopener");
}

/** Quanto a pessoa deve de meses anteriores ao fechamento aberto (até 12 meses) */
function atrasoDe(pid) {
  let t = 0;
  for (let k = 1; k <= 12; k++) { const r = resumo(addCiclo(ciclo, -k)).pp.get(pid); if (r && r.falta > 0) t += r.falta; }
  return r2(t);
}

async function copiar(pessoaId) {
  try { await navigator.clipboard.writeText(textoCobranca(pessoaId)); toast("Texto copiado."); }
  catch { toast("Não foi possível copiar neste navegador.", true); }
}

// ==========================================================
// Cobrar todos (fila do WhatsApp: uma pessoa por vez)
// ==========================================================
let fila = { lista: [], i: 0 };
function abrirFila(lista) {
  fila = { lista, i: 0 };
  desenharFila();
  $("#dlgFila").showModal();
}
function desenharFila() {
  const corpo = $("#filaCorpo");
  const { lista, i } = fila;
  if (i >= lista.length) {
    corpo.innerHTML = `<div class="envio__centro"><div class="empty__icon">✅</div><h3>Pronto!</h3><p class="muted">Você enviou a cobrança para ${lista.length} ${lista.length === 1 ? "pessoa" : "pessoas"}.</p>
      <button type="button" class="btn btn--primary" data-close>Fechar</button></div>`;
    return;
  }
  const d = lista[i];
  corpo.innerHTML = `
    <div class="fila__passos">${lista.map((_, k) => `<i class="${k < i ? "ok" : k === i ? "agora" : ""}"></i>`).join("")}</div>
    <p class="muted">${i + 1} de ${lista.length}</p>
    <div class="list__item"><span class="avatar avatar--cor cor-${esc(d.pessoa.cor)}">${esc(iniciais(d.pessoa.nome))}</span>
      <div class="grow"><b>${esc(d.pessoa.nome)}</b><small>${d.pessoa.telefone ? esc(d.pessoa.telefone) : "sem WhatsApp cadastrado — você escolhe o contato"}</small></div>
      <b class="num">${brl(d.total)}</b></div>
    <div class="row-btns">
      <button type="button" class="btn btn--primary btn--whats-cheio" data-fila="enviar">${ICON_WHATS}<span>Texto para ${esc(d.pessoa.nome.split(" ")[0])}</span></button>
      <button type="button" class="btn btn--ghost" data-fila="imagem" title="No computador: copia a imagem e abre a conversa (Ctrl+V). No celular: escolha o WhatsApp e a pessoa.">🖼 Imagem para ${esc(d.pessoa.nome.split(" ")[0])}</button>
      <button type="button" class="btn btn--ghost" data-fila="pular">Pular</button>
    </div>
    <p class="hint">Depois de enviar, volte para esta tela e siga para a próxima pessoa.</p>`;
}
