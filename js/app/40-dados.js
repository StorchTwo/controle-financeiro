// Backup, exportar/importar, exemplos fictícios e ajudas diversas.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Backup: lembrete (modo navegador)
// ==========================================================
const diasSemBackup = () => { const t = Number(localStorage.getItem("cf_ultimo_backup") || 0); return t ? Math.floor((Date.now() - t) / 86400000) : null; };

// ==========================================================
// Exportar / importar
// ==========================================================
function baixar(nome, conteudo, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCel = (v) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csvNum = (v) => r2(v).toFixed(2).replace(".", ",");
const csv = (linhas) => "﻿" + linhas.map((l) => l.map(csvCel).join(";")).join("\r\n");

function exportarCsvCiclo() {
  const R = resumo(ciclo);
  const linhas = [["Pessoa", "Descrição", "Categoria", "Parcela", "Conta da casa", "Valor total", "Parte da pessoa"]];
  R.lista.forEach((r) => r.itens.forEach((i) => linhas.push([r.pessoa.nome, i.descricao, nomeCat(i.categoria), i.parcela || (i.tipo === "fixa" ? "fixa" : ""), i.casa ? "sim" : "", csvNum(i.valor), csvNum(i.parte)])));
  linhas.push([]);
  linhas.push(["Resumo", "", "", "", "", "Total", "Recebido"]);
  R.lista.filter((r) => r.total || r.pago).forEach((r) => linhas.push([r.pessoa.nome, "", "", "", "", csvNum(r.total), csvNum(r.pago)]));
  baixar(`fechamento-${ciclo}.csv`, csv(linhas), "text/csv;charset=utf-8");
}

function exportarCsvTudo() {
  const linhas = [["Fatura inicial", "Data", "Descrição", "Categoria", "Cartão", "Valor (parcela)", "Parcelas", "Parcela inicial", "Quem paga", "Conta da casa", "Observação", "Gasto de"]];
  [...D().lancamentos].sort((a, b) => a.ciclo.localeCompare(b.ciclo)).forEach((l) => linhas.push([
    l.ciclo, dataBr(l.data), l.descricao, nomeCat(l.categoria), cartao(l.cartaoId) ? nomeCartao(cartao(l.cartaoId)) : "", csvNum(l.valor), l.parcelas, l.parcelaInicial,
    ids(l.participantes).map(nomePessoa).join(", "), l.casa ? "sim" : "", l.obs, l.para]));
  baixar(`lancamentos-${hojeIso()}.csv`, csv(linhas), "text/csv;charset=utf-8");
}

function exportarJson() {
  localStorage.setItem("cf_ultimo_backup", String(Date.now()));
  baixar(`backup-financas-${hojeIso()}.json`, JSON.stringify({ app: "controle-financeiro", versao: 1, geradoEm: new Date().toISOString(), ...Store.exportar() }, null, 2), "application/json");
}

async function importarJson(file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { return toast("Arquivo inválido.", true); }
  if (!d || !Array.isArray(d.pessoas) || !Array.isArray(d.lancamentos)) return toast("Este arquivo não é um backup do Controle Financeiro.", true);
  const ok = await confirmar("Restaurar backup?", `Isso substitui TODOS os dados atuais por ${d.pessoas.length} pessoas e ${d.lancamentos.length} lançamentos do arquivo.`, "Restaurar");
  if (!ok) return;
  await tarefa(() => Store.substituirTudo(d), "Backup restaurado.");
  render();
}

// ==========================================================
// Exemplo: a planilha "Fechamento de conta do dia 10"
// ==========================================================
async function carregarExemplo() {
  const c = ciclo || cicloHoje();
  const ok = await confirmar("Carregar exemplo?", `Cria pessoas e gastos fictícios no fechamento de ${nomeCiclo(c)}, para você ver como funciona. Pessoas com o mesmo nome são reaproveitadas.`, "Carregar");
  if (!ok) return;
  const novo = { pessoas: [], lancamentos: [], fixas: [] };
  const porNome = (n) => D().pessoas.concat(novo.pessoas).find((p) => p.nome.toLowerCase() === n.toLowerCase());
  const P = (nome, o) => {
    const ex = porNome(nome);
    if (ex) return ex.id;
    const p = { id: Store.uid(), nome, ativo: true, ordem: D().pessoas.length + novo.pessoas.length + 1, ...o };
    novo.pessoas.push(p);
    return p.id;
  };
  const temVoce = !!eu();
  // Exemplo fictício: 3 moradores dividem a casa, a Dora paga a luz e outras pessoas usam o cartão às vezes.
  const vc = temVoce ? eu().id : P("Você", { grupo: "casa", morador: true, voce: true, cor: "verde" });
  const br = P("Bruno", { grupo: "casa", morador: true, cor: "azul" });
  const ca = P("Carla", { grupo: "casa", morador: true, cor: "laranja" });
  const dr = P("Dora", { grupo: "casa", cor: "amarelo" });
  const O = (n) => P(n, { grupo: "outros", cor: "cinza" });
  const casa3 = [vc, br, ca].join(",");
  const L = (descricao, valor, categoria, quem, o = {}) =>
    novo.lancamentos.push({ id: Store.uid(), ciclo: c, descricao, valor, categoria, participantes: Array.isArray(quem) ? quem.join(",") : quem, parcelas: 1, parcelaInicial: 1, ...o });
  const F = (descricao, valor, categoria, quem, o = {}) =>
    novo.fixas.push({ id: Store.uid(), descricao, valor, categoria, participantes: quem, inicio: c, ativo: true, ...o });

  // Contas da casa (÷ 3) — aluguel e internet são despesas fixas
  F("Aluguel", 900, "casa", casa3, { casa: true });
  F("Internet", 120, "casa", casa3, { casa: true });
  L("Água", 90, "casa", casa3, { casa: true });
  L("Gás", 120, "casa", casa3, { casa: true });
  L("Mercado do mês", 600, "mercado", casa3, { casa: true });
  L("Mercado da semana", 210, "mercado", casa3, { casa: true });
  L("Luz", 300, "casa", dr, { casa: true });
  // Só seus
  [["Faculdade", 400, "educacao"], ["Consulta médica", 250, "saude"], ["Seguro do carro", 300, "transporte", 2], ["Pneu", 240, "transporte", 2],
    ["Academia", 100, "saude"], ["Farmácia", 85.5, "saude"], ["Uber", 32.4, "transporte"], ["Lanche", 27, "alimentacao"],
    ["Sorvete", 18, "alimentacao"], ["Ração", 60, "pets"], ["Corte de cabelo", 50, "vestuario"], ["Fraldas", 130, "filhos"],
    ["Presente de aniversário", 150, "outros"], ["Multa", 195, "transporte"], ["Tênis", 120, "vestuario", 3],
  ].forEach(([d, v, cat, n]) => L(d, v, cat, vc, { parcelas: n || 1 }));
  // Assinaturas (despesas fixas)
  F("Netflix", 44.9, "assinaturas", vc);
  F("Spotify", 21.9, "assinaturas", vc);
  F("Plano do celular", 49.99, "assinaturas", vc);
  // Você + Bruno
  L("Carrinho de bebê", 400, "filhos", [vc, br], { parcelas: 2 });
  L("Pizza", 80, "alimentacao", [vc, br]);
  L("Internet móvel", 50, "assinaturas", [vc, br]);
  // Bruno
  L("Streaming", 25.67, "assinaturas", br);
  L("Crédito no cartão", -100, "outros", br, { obs: "crédito" });
  // Outros (usam o cartão às vezes)
  L("Tia Lu", 300, "terceiros", O("Tia Lu"), { parcelas: 3 });
  L("Tia Lu", 80, "terceiros", O("Tia Lu"));
  L("Edu", 450, "terceiros", O("Edu"));
  L("Fábio", 1200, "terceiros", O("Fábio"), { parcelas: 2 });

  await tarefa(() => Store.anexar({ ...novo, ajustes: D().ajustes.length ? [] : [{ id: "geral", diaFechamento: 10 }] }), "Exemplo carregado.");
  ciclo = c;
  location.hash = `#/fechamento?c=${c}`;
  render();
}

// ==========================================================
// Diversos
// ==========================================================
function atualizarDescricoes() {
  const set = new Set(D().lancamentos.map((l) => l.descricao).filter(Boolean));
  $("#listaDescricoes").innerHTML = [...set].slice(0, 300).map((d) => `<option value="${esc(d)}"></option>`).join("");
}

/** Ao escolher uma descrição já usada, sugere categoria, pessoas e "casa" da última vez. */
function sugerirPelaDescricao() {
  const f = $("#formLanc");
  if (f.id.value) return;
  const d = f.descricao.value.trim().toLowerCase();
  if (f.dataset.catManual !== "1") f.categoria.value = adivinharCategoria(d);
  const ult = [...D().lancamentos].reverse().find((l) => l.descricao.toLowerCase() === d);
  if (ult) {
    f.casa.checked = ult.casa;
    pickerPessoas($("#lancPessoas"), ids(ult.participantes));
    if (ult.para) pickerPara(ult.para);
    if (ult.cartaoId && cartao(ult.cartaoId) && cartao(ult.cartaoId).ativo) { f.cartaoId.value = ult.cartaoId; recalcularCicloLanc(); }
  }
  // Citou o nome do Thomas (ou outro acompanhado)? Já marca "Gasto de".
  const p = paraPelaDescricao(d);
  if (p && !paraEscolhido()) { pickerPara(p); if (f.dataset.catManual !== "1" && f.categoria.value === "outros") f.categoria.value = "filhos"; }
  resumoLanc();
}

function trocarSenha() {
  const f = $("#formSenha");
  f.reset();
  $("#senhaMsg").textContent = "";
  $("#dlgSenha").showModal();
}

async function salvarSenha(e) {
  e.preventDefault();
  const f = e.target;
  const msg = $("#senhaMsg");
  msg.textContent = "";
  if (f.nova.value !== f.confirma.value) { msg.textContent = "As senhas não conferem."; return; }
  if (Store.modo === "sheets" ? !/^\d{6,12}$/.test(f.nova.value) : !/^\d{4,12}$/.test(f.nova.value)) {
    msg.textContent = Store.modo === "sheets" ? "Use de 6 a 12 números." : "Use de 4 a 12 números."; return;
  }
  try {
    await tarefa(() => Store.trocarSenha(f.atual.value, f.nova.value), "Senha alterada.");
    $("#dlgSenha").close();
  } catch (err) { msg.textContent = err.message; }
}

function mostrarConexao() {
  document.body.classList.add("is-locked");
  $("#authPainel").hidden = true;
  const f = $("#authCfg");
  f.hidden = false;
  let modo = Store.modo;
  const pintar = () => {
    $$("[data-auth-modo]").forEach((b) => b.classList.toggle("is-active", b.dataset.authModo === modo));
    $("#authCfgUrl").hidden = modo !== "sheets";
    $("#authCfgLocal").hidden = modo !== "local";
  };
  f.url.value = Store.config.url || "";
  $$("[data-auth-modo]").forEach((b) => { b.onclick = () => { modo = b.dataset.authModo; pintar(); }; });
  f.onsubmit = (e) => {
    e.preventDefault();
    const url = f.url.value.trim();
    if (modo === "sheets" && !/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) { $("#authMsg").textContent = "A URL deve começar com https://script.google.com/ e terminar em /exec."; return; }
    Store.salvarConfig({ modo, url: modo === "sheets" ? url : Store.config.url });
    mostrarAuth(modo === "sheets" ? "Conexão salva. Entre com a senha da planilha." : "");
  };
  pintar();
}
