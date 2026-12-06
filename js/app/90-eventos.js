// Liga os botões e formulários, e inicia o sistema. Deve ser o ÚLTIMO arquivo carregado.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Eventos
// ==========================================================
function ligarEventos() {
  window.addEventListener("hashchange", render);
  $("#authForm").addEventListener("submit", enviarAuth);
  $("#authCfgBtn").addEventListener("click", mostrarConexao);
  $("#authCfgVoltar").addEventListener("click", () => mostrarAuth());
  // Senha numérica: teclado na tela, só números, teclado do computador
  $("#authForm").addEventListener("click", teclaPin);
  $("#authForm").addEventListener("input", (e) => {
    if (e.target.type !== "password") return;
    const limpo = e.target.value.replace(/\D/g, "").slice(0, 12);
    if (limpo !== e.target.value) e.target.value = limpo;
    desenharPontos();
  });
  document.addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("is-locked") || $("#authPainel").hidden) return;
    const f = $("#authForm");
    if (!f.senha || !$(".pin-pontos", f) || document.activeElement === f.senha || e.target.closest("dialog")) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); if (f.senha.value.length < 12) f.senha.value += e.key; desenharPontos(); }
    else if (e.key === "Backspace") { e.preventDefault(); f.senha.value = f.senha.value.slice(0, -1); desenharPontos(); }
    else if (e.key === "Enter") { e.preventDefault(); f.requestSubmit(); }
  });
  // Valores em dinheiro: vírgula e ponto automáticos
  document.addEventListener("input", (e) => { if (e.target.classList && e.target.classList.contains("input-valor")) mascaraValor(e.target); });
  $$(".input-valor").forEach((i) => { i.setAttribute("inputmode", "numeric"); });

  $("#authForm").addEventListener("click", async (e) => {
    if (e.target.id !== "authEsqueci") return;
    const ok = await confirmar("Apagar dados deste navegador?", "Sem a senha não é possível abrir os dados locais. Você pode apagar tudo e começar de novo (restaurando um backup, se tiver).", "Apagar tudo");
    if (ok) { Store.apagarTudoLocal(); mostrarAuth("Dados apagados. Crie uma nova senha."); }
  });

  $$(".sel-categoria").forEach((s) => { s.innerHTML = CATEGORIAS.map(([id, n, ic]) => `<option value="${id}">${ic} ${n}</option>`).join(""); });
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) d.close(); }));

  // Lançamento
  const fl = $("#formLanc");
  fl.addEventListener("submit", salvarLanc);
  fl.addEventListener("input", (e) => {
    if (e.target.name === "descricao") return;
    resumoLanc();
  });
  fl.descricao.addEventListener("change", sugerirPelaDescricao);
  ["data", "cartaoId", "pagas"].forEach((n) => fl[n].addEventListener("change", () => { recalcularCicloLanc(); resumoLanc(); }));
  fl.ciclo.addEventListener("change", () => { fl.dataset.cicloManual = "1"; });
  fl.categoria.addEventListener("change", () => { fl.dataset.catManual = "1"; });
  fl.casa.addEventListener("change", () => {
    if (fl.casa.checked && moradores().length) { pickerPessoas($("#lancPessoas"), moradores().map((p) => p.id)); if (fl.categoria.value === "outros") fl.categoria.value = "casa"; }
    resumoLanc();
  });
  fl.addEventListener("change", resumoLanc);
  $$("[data-pick]", fl).forEach((b) => b.addEventListener("click", () => {
    const lista = b.dataset.pick === "eu" ? (eu() ? [eu().id] : []) : moradores().map((p) => p.id);
    pickerPessoas($("#lancPessoas"), lista);
    if (b.dataset.pick === "casa") fl.casa.checked = true;
    resumoLanc();
  }));
  $("#btnExcluirLanc").addEventListener("click", async () => {
    const l = Store.get("lancamentos", fl.id.value);
    if (!l) return;
    $("#dlgLanc").close();
    const ok = await confirmar("Excluir gasto?", l.parcelas > 1 ? `"${l.descricao}" tem ${l.parcelas} parcelas. Todas serão removidas de todos os fechamentos.` : `"${l.descricao}" será removido.`);
    if (!ok) return;
    await tarefa(() => Store.excluir("lancamentos", l.id), "Gasto excluído.");
    render();
  });

  // Fixa
  $("#formFixa").addEventListener("submit", salvarFixa);
  $("#btnExcluirFixa").addEventListener("click", async () => {
    const fx = Store.get("fixas", $("#formFixa").id.value);
    if (!fx) return;
    $("#dlgFixa").close();
    const ok = await confirmar("Excluir despesa fixa?", `"${fx.descricao}" some de TODOS os fechamentos, inclusive os passados. Para parar só daqui pra frente, edite e marque "Cancelada" ou escolha um mês de fim.`);
    if (!ok) return;
    await tarefa(() => Store.excluir("fixas", fx.id), "Despesa fixa excluída.");
    render();
  });

  $("#lancPara").addEventListener("change", (e) => {
    // Só um nome por gasto; marca a categoria Filhos se ainda estava em Outros
    $$("#lancPara input").forEach((i) => { if (i !== e.target) i.checked = false; });
    if (e.target.checked && fl.categoria.value === "outros" && fl.dataset.catManual !== "1") fl.categoria.value = "filhos";
    resumoLanc();
  });
  $("#btnLancEmprestimo").addEventListener("click", gastoParaEmprestimo);

  $("#formPessoa").addEventListener("submit", salvarPessoa);
  $("#formCartao").addEventListener("submit", salvarCartao);
  $$("[data-tipo-cartao]").forEach((b) => b.addEventListener("click", () => tipoCartaoForm(b.dataset.tipoCartao)));
  // Empréstimos, investimentos, receita, busca, grupo
  $("#formEmprestimo").addEventListener("submit", salvarEmprestimo);
  $("#btnExcluirEmprestimo").addEventListener("click", async () => {
    const em = Store.get("emprestimos", $("#formEmprestimo").id.value);
    if (!em) return;
    $("#dlgEmprestimo").close();
    if (!(await confirmar("Excluir empréstimo?", `O empréstimo para ${em.nome} (${brl(em.valor)}) e as devoluções dele serão apagados.`))) return;
    await tarefa(() => Store.excluir("emprestimos", em.id), "Empréstimo excluído.");
    render();
  });
  $("#formDevolucao").addEventListener("submit", salvarDevolucao);
  $("#formInvest").addEventListener("submit", salvarInvest);
  $("#btnExcluirInvest").addEventListener("click", async () => {
    const i = Store.get("investimentos", $("#formInvest").id.value);
    if (!i) return;
    $("#dlgInvest").close();
    if (!(await confirmar("Excluir?", `"${i.nome}" e o histórico de saldos serão apagados. Para só tirar do total, edite e escolha "Encerrado".`))) return;
    await tarefa(() => Store.excluir("investimentos", i.id), "Excluído.");
    render();
  });
  $("#formSaldo").addEventListener("submit", salvarSaldo);
  $("#formReceita").addEventListener("submit", salvarReceita);
  $("#formReceita").addEventListener("input", resumoReceita);
  $("#formReceita").addEventListener("change", resumoReceita);
  $("#buscaTexto").addEventListener("input", desenharBusca);
  $("#formPuxar").addEventListener("submit", salvarPuxar);
  $("#formRapido").addEventListener("submit", continuarRapido);
  $("#rapidoTexto").addEventListener("input", desenharRapido);
  $("#rapidoTexto").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#formRapido").requestSubmit(); } });
  $("#btnRapidoColar").addEventListener("click", colarRapido);
  $("#btnLancRepetir").addEventListener("click", repetirLanc);
  $("#puxarMes").addEventListener("change", () => desenharPuxar(true));
  $("#puxarFiltro").addEventListener("input", () => desenharPuxar());
  $("#puxarLista").addEventListener("change", resumoPuxar);
  $$("[data-grupo-modo]").forEach((b) => b.addEventListener("click", () => {
    grupoModo = b.dataset.grupoModo;
    $$("[data-grupo-modo]").forEach((x) => x.classList.toggle("is-active", x === b));
    $("#grupoTexto").value = textoGrupo(grupoModo);
  }));
  $("#dlgCobrar").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cobrar]");
    if (!b) return;
    const a = b.dataset.cobrar;
    const p = pessoa(cobrarId);
    if (a === "copiar") { try { await navigator.clipboard.writeText($("#cobrarTexto").value); toast("Texto copiado."); } catch { $("#cobrarTexto").select(); } }
    else if (a === "imagem") await gerarImagemPessoa();
    else if (a === "compartilhar") await compartilharImagem(`Cobrança de ${p.nome}`);
    else if (a === "copiar-abrir") await copiarImagemEAbrir();
    else if (a === "copiar-imagem") await copiarImagem();
    else if (a === "baixar") baixarImagem();
    else if (a === "voltar-texto") voltarTexto("cobrar");
    else if (a === "enviar") window.open(linkWhats(p.telefone, $("#cobrarTexto").value), "_blank", "noopener");
  });
  $("#dlgGrupo").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-grupo]");
    if (!b) return;
    const txt = $("#grupoTexto").value;
    if (b.dataset.grupo === "copiar") {
      try { await navigator.clipboard.writeText(txt); toast("Texto copiado. Cole no grupo."); } catch { $("#grupoTexto").select(); }
    } else if (b.dataset.grupo === "imagem") await gerarImagemGrupo();
    else if (b.dataset.grupo === "compartilhar") await compartilharImagemGrupo();
    else if (b.dataset.grupo === "baixar") baixarImagemGrupo();
    else if (b.dataset.grupo === "copiar-imagem") await copiarImagemGrupo();
    else if (b.dataset.grupo === "voltar-texto") voltarTextoGrupo();
    else window.open(linkWhats("", txt), "_blank", "noopener");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || document.body.classList.contains("is-locked") || /input|textarea|select/i.test(e.target.tagName) || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    abrirBusca();
  });
  $("#formReajuste").addEventListener("submit", salvarReajuste);
  $("#formReajuste").addEventListener("input", resumoReajuste);
  $("#formReajuste").addEventListener("change", resumoReajuste);
  $("#btnReajusteFixa").addEventListener("click", () => { const id = $("#formFixa").id.value; $("#dlgFixa").close(); abrirReajuste(id); });
  ligarApresentacao();
  $("#formLimites").addEventListener("submit", salvarLimites);
  $("#formMeta").addEventListener("submit", salvarMeta);
  $("#formMeta").addEventListener("input", resumoMeta);
  $("#formMeta").addEventListener("change", resumoMeta);
  $("#formAporte").addEventListener("submit", salvarAporte);
  $("#btnExcluirMeta").addEventListener("click", async () => {
    const m = Store.get("metas", $("#formMeta").id.value);
    if (!m) return;
    $("#dlgMeta").close();
    const movs = D().aportes.filter((a) => a.metaId === m.id).map((a) => a.id);
    const ok = await confirmar("Excluir meta?", `"${m.nome}" e os ${movs.length} movimentos dela serão apagados. Para só tirar da tela, edite e escolha "Arquivada".`);
    if (!ok) return;
    await tarefa(async () => { await Store.excluirVarios("aportes", movs); await Store.excluir("metas", m.id); }, "Meta excluída.");
    render();
  });
  ligarImportarAno();
  $("#btnExcluirCartao").addEventListener("click", async () => {
    const k = cartao($("#formCartao").id.value);
    if (!k) return;
    const usos = D().lancamentos.filter((l) => l.cartaoId === k.id).length;
    $("#dlgCartao").close();
    if (usos) return toast(`O ${k.nome} tem ${usos} gastos lançados. Para tirá-lo das listas, edite e escolha "Cancelado".`, true);
    const ok = await confirmar("Excluir cartão?", `"${k.nome}" será removido. A linha dele no Ano sai junto (se tiver valores digitados, ela fica, com os valores).`);
    if (!ok) return;
    await tarefa(async () => {
      for (const l of D().linhas.filter((x) => x.origem === "cartao:" + k.id)) {
        if (D().valores.some((v) => v.linhaId === l.id)) await Store.salvar("linhas", { ...l, origem: "" });
        else await Store.excluir("linhas", l.id);
      }
      await Store.excluir("cartoes", k.id);
    }, "Cartão excluído.");
    render();
  });
  ligarImportacao();
  $("#formLinha").addEventListener("submit", salvarLinha);
  $("#formLinha").origem.addEventListener("change", dicaOrigem);
  $("#formLinha").cor.addEventListener("input", () => { $("#formLinha").semCor.checked = false; });
  $("#btnExcluirLinha").addEventListener("click", async () => {
    const l = Store.get("linhas", $("#formLinha").id.value);
    if (!l) return;
    $("#dlgLinha").close();
    const vals = D().valores.filter((v) => v.linhaId === l.id).map((v) => v.id);
    const ok = await confirmar("Excluir linha?", `"${l.nome}" e os ${vals.length} valores dela (de todos os anos) serão apagados. Para só esconder, edite e escolha "Oculta".`);
    if (!ok) return;
    await tarefa(async () => { await Store.excluirVarios("valores", vals); await Store.excluir("linhas", l.id); }, "Linha excluída.");
    render();
  });
  $("#formPag").addEventListener("submit", salvarPag);
  $("#formSenha").addEventListener("submit", salvarSenha);
  $("#arquivoBackup").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) importarJson(f); });

  // Delegação de cliques
  document.addEventListener("click", async (e) => {
    const abrirMes = e.target.closest("[data-mes-abrir]");
    if (abrirMes) {
      const c = abrirMes.dataset.mesAbrir;
      if (mesesAbertos.has(c)) mesesAbertos.delete(c); else mesesAbertos.add(c);
      telaMeses();
      if (mesesAbertos.has(c)) { const el = document.getElementById("mes-" + c); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      return;
    }
    const navMeses = e.target.closest("[data-ano-meses]");
    if (navMeses) { ano += +navMeses.dataset.anoMeses; location.hash = `#/meses?a=${ano}`; return; }
    const navIR = e.target.closest("[data-ano-ir]");
    if (navIR) { ano += +navIR.dataset.anoIr; location.hash = `#/ir?a=${ano}`; return; }
    const navMes = e.target.closest("[data-ano-mes]");
    if (navMes) {
      anoMes += +navMes.dataset.anoMes;
      if (anoMes < 0) { anoMes = 11; ano--; } else if (anoMes > 11) { anoMes = 0; ano++; }
      location.hash = `#/ano?a=${ano}`;
      render();
      return;
    }
    const fl = e.target.closest("[data-fila]");
    if (fl) {
      const d = fila.lista[fila.i];
      if (fl.dataset.fila === "enviar" && d) cobrar(d.id);
      if (fl.dataset.fila === "imagem" && d) await enviarImagemPessoa(d.id);
      fila.i++;
      desenharFila();
      return;
    }
    const navAno = e.target.closest("[data-ano]");
    if (navAno) { ano += +navAno.dataset.ano; location.hash = `#/ano?a=${ano}`; return; }
    const nav = e.target.closest("[data-ciclo]");
    if (nav) { ciclo = addCiclo(ciclo, +nav.dataset.ciclo); trocarCicloNaUrl(); return; }

    const achado = e.target.closest("[data-busca]");
    if (achado) {
      const t = achado.dataset.busca, oid = achado.dataset.id;
      if (achado.closest("dialog")) achado.closest("dialog").close();
      if (t === "emp") { location.hash = "#/emprestimos"; abrirEmprestimo(Store.get("emprestimos", oid)); }
      else if (t === "fixa") abrirFixa(Store.get("fixas", oid));
      else abrirLanc(Store.get("lancamentos", oid));
      return;
    }
    const linha = e.target.closest("[data-edit]");
    if (linha && !e.target.closest("button, a")) {
      if (linha.dataset.edit === "fixa") abrirFixa(Store.get("fixas", linha.dataset.id));
      else abrirLanc(Store.get("lancamentos", linha.dataset.id));
      return;
    }
    const cat = e.target.closest("[data-filtro-cat]");
    if (cat) { filtros.categoria = cat.dataset.filtroCat; filtros.pessoa = ""; filtros.tipo = ""; filtros.busca = ""; filtros.cartao = ""; }
    const fc = e.target.closest("[data-filtro-cartao]");
    if (fc) {
      const naLista = rota(false).nome === "lancamentos";
      const novo = naLista && filtros.cartao === fc.dataset.filtroCartao ? "" : fc.dataset.filtroCartao;
      Object.assign(filtros, { categoria: "", pessoa: "", tipo: "", busca: "", cartao: novo });
      if (naLista) { e.preventDefault(); render(); return; }
    }

    const b = e.target.closest("[data-action]");
    if (!b) return;
    const id = b.dataset.id;
    const pid = b.dataset.pessoa;
    switch (b.dataset.action) {
      case "novo-lancamento":
        if (!D().pessoas.length) { toast("Primeiro informe seu nome ou carregue o exemplo.", true); location.hash = "#/fechamento"; return; }
        abrirLanc(null, b.dataset.casa ? { casa: true } : b.dataset.para ? { para: b.dataset.para, categoria: "filhos" } : {}); break;
      case "nova-receita": abrirReceita(); break;
      case "buscar": abrirBusca(); break;
      case "lancar-rapido": abrirRapido(); break;
      case "organizar-pessoas": organizando = !organizando; render(); break;
      case "mover-pessoa": moverPessoa(b.dataset.id, +b.dataset.dir); break;
      case "grupo-pessoa": mudarGrupoPessoa(b.dataset.id, b.dataset.grupo); break;
      case "agenda-ics": baixarAgendaIcs(); break;
      case "enviar-grupo": abrirGrupo(); break;
      case "desfazer-recebi": desfazerRecebi(pid); break;
      case "novo-emprestimo": abrirEmprestimo(); break;
      case "editar-emprestimo": abrirEmprestimo(Store.get("emprestimos", id)); break;
      case "devolucao": abrirDevolucao(id); break;
      case "desfazer-devolucao": desfazerDevolucao(id, b.dataset.dev); break;
      case "cobrar-emprestimo": cobrarEmprestimo(id); break;
      case "novo-invest": abrirInvest(null, b.dataset.tipo || "investimento"); break;
      case "editar-invest": abrirInvest(Store.get("investimentos", id)); break;
      case "saldo-invest": abrirSaldo(id); break;
      case "exportar-acompanhar": exportarAcompanhar(b.dataset.n); break;
      case "puxar-gastos": abrirPuxar(b.dataset.n); break;
      case "ano-pago": alternarAnoPago(b.dataset.l, b.dataset.m); break;
      case "ano-pagar-mes": alternarMesPago(+b.dataset.i); break;
      case "sair": sair(); break;
      case "ciclo-hoje": ciclo = cicloHoje(); trocarCicloNaUrl(); break;
      case "recebi": abrirPag(pid); break;
      case "whats": abrirCobrar(pid); break;
      case "copiar": copiar(pid); break;
      case "excluir-pag": {
        const ok = await confirmar("Desfazer este pagamento?", "O pagamento voltou ou foi registrado por engano? O valor volta a constar como em aberto.", "Desfazer");
        if (ok) { await tarefa(() => Store.excluir("pagamentos", id), "Pagamento desfeito."); render(); }
        break;
      }
      case "pular-fixa": {
        const fx = Store.get("fixas", id);
        const ok = await confirmar(`Pular ${fx.descricao}?`, `Ela não entra no fechamento de ${curtoCiclo(ciclo)}. Nos outros meses continua normal.`, "Pular este mês");
        if (ok) { await tarefa(() => Store.salvar("fixas", { ...fx, pulos: [...ids(fx.pulos), ciclo].join(",") }), "Pronto."); render(); }
        break;
      }
      case "nova-fixa": abrirFixa(); break;
      case "nova-pessoa": abrirPessoa(); break;
      case "editar-pessoa": abrirPessoa(pessoa(id)); break;
      case "exemplo": carregarExemplo(); break;
      case "exportar-csv": exportarCsvCiclo(); break;
      case "exportar-tudo-csv": exportarCsvTudo(); break;
      case "exportar-json": exportarJson(); break;
      case "importar-json": $("#arquivoBackup").click(); break;
      case "imprimir": window.print(); break;
      case "trocar-senha": trocarSenha(); break;
      case "conexao": mostrarConexao(); break;
      case "hist-modo": histModo = b.dataset.modo; render(); break;
      case "ano-hoje": ano = new Date().getFullYear(); location.hash = `#/ano?a=${ano}`; break;
      case "nova-linha": abrirLinha(null, b.dataset.tipo || "variavel"); break;
      case "editar-linha": if (id.startsWith("fx:")) abrirFixa(Store.get("fixas", id.slice(3))); else abrirLinha(Store.get("linhas", id)); break;
      case "exemplo-ano": exemploAno(!!b.dataset.valores); break;
      case "exportar-ano": exportarCsvAno(); break;
      case "novo-cartao": abrirCartao(); break;
      case "editar-cartao": abrirCartao(cartao(id)); break;
      case "importar-fatura": abrirImportacao(); break;
      case "limpar-filtros": Object.assign(filtros, { busca: "", pessoa: "", categoria: "", tipo: "", cartao: "" }); render(); break;
      case "link-pessoa": abrirLinkPessoa(pid); break;
      case "apresentacao": abrirApresentacao(); break;
      case "reajuste-fixa": abrirReajuste(id); break;
      case "excluir-reajuste": excluirReajuste(id, b.dataset.mes); break;
      case "meses-ano-hoje": ano = new Date().getFullYear(); location.hash = `#/meses?a=${ano}`; break;
      case "meses-limpar": Object.assign(filtrosMeses, { busca: "", pessoa: "", cartao: "", categoria: "" }); telaMeses(); break;
      case "meses-abrir-todos": {
        const comItens = mesesDoAno(ano).filter((c) => itensFiltradosMes(resumo(c)).length);
        mesesAbertos = mesesAbertos.size >= comItens.length && comItens.length ? new Set() : new Set(comItens);
        telaMeses();
        break;
      }
      case "meses-novo": ciclo = b.dataset.c; abrirLanc(); break;
      case "nova-meta": abrirMeta(); break;
      case "editar-meta": abrirMeta(Store.get("metas", id)); break;
      case "guardar-meta": abrirAporte(id); break;
      case "excluir-aporte": {
        const ok = await confirmar("Excluir este movimento?", "O valor sai do total guardado da meta.");
        if (ok) { await tarefa(() => Store.excluir("aportes", id), "Movimento excluído."); render(); }
        break;
      }
      case "importar-ano": abrirImportarAno(); break;
      case "relatorio-ir": location.hash = `#/ir?a=${ano}`; break;
      case "cobrar-todos": abrirFila(ultimosDevedores.map((d) => ({ pessoa: d.r.pessoa, id: d.r.id, total: d.total }))); break;
      case "limites": abrirLimites(); break;
      case "tema": localStorage.setItem("cf_tema", b.dataset.tema); aplicarTema(b.dataset.tema); render(); break;
      case "copiar-mes": copiarMes(+b.dataset.i); break;
      case "esquecer-aparelho": Store.lembrar(0); toast("Pronto. A senha volta a ser pedida."); render(); break;
      case "privado": privado = !privado; localStorage.setItem("cf_privado", privado ? "1" : "0"); render(); break;
      case "fatura-paga": {
        const cc = b.dataset.c || ciclo;
        const c = Store.get("ciclos", cc) || { id: cc };
        const lista = ids(c.faturasPagas);
        const nova = lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
        await tarefa(() => Store.salvar("ciclos", { ...c, id: cc, faturasPagas: nova.join(",") }), lista.includes(id) ? "Marcada como não paga." : `Fatura do ${cartao(id) ? cartao(id).nome : "cartão"} marcada como paga ✓`);
        render();
        break;
      }
    }
  });

  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "formComecar") return;
    e.preventDefault();
    const nome = e.target.nome.value.trim();
    if (!nome) return;
    await tarefa(async () => {
      await Store.salvar("pessoas", { nome, voce: true, morador: true, grupo: "casa", cor: "verde", ordem: 1 });
      if (!D().ajustes.length) await Store.salvar("ajustes", { id: "geral", diaFechamento: 10 });
    }, `Bem-vindo, ${nome}! Cadastre as outras pessoas em Ajustes.`);
    render();
  });
}

function trocarCicloNaUrl() {
  const r = rota(false);
  const base = r.nome === "pessoa" ? `#/pessoa/${r.id}` : `#/${r.nome}`;
  const novo = `${base}?c=${ciclo}`;
  if (location.hash !== novo) location.hash = novo; else render();
}

// ---------- início ----------
aplicarTema();
ligarEventos();
Store.carregarConfig();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
if (Store.autenticado()) entrar(); else mostrarAuth();
