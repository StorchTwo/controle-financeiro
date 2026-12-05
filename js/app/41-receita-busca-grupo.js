// Nova receita (vai direto para o Ano), busca em todos os gastos e mensagem para o grupo do WhatsApp.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Nova receita
// ==========================================================
const linhasReceitaManuais = () => linhasAtivas("receita").filter((l) => !l.origem);

function abrirReceita() {
  const f = $("#formReceita");
  f.reset();
  const ls = linhasReceitaManuais();
  $("#receitaLinha").innerHTML = ls.map((l) => `<option value="${l.id}">${esc(l.nome)}</option>`).join("") + `<option value="novo">+ Nova receita…</option>`;
  f.linhaId.value = ls.length ? ls[0].id : "novo";
  opcoesCiclo(f.mes, cicloHoje());
  resumoReceita();
  $("#dlgReceita").showModal();
  setTimeout(() => (f.linhaId.value === "novo" ? f.nome : f.valor).focus(), 50);
}

function resumoReceita() {
  const f = $("#formReceita");
  const novo = f.linhaId.value === "novo";
  $("#receitaNomeCampo").hidden = !novo;
  const l = novo ? null : Store.get("linhas", f.linhaId.value);
  const atual = l ? Store.get("valores", `${l.id}_${f.mes.value}`) : null;
  const fixo = l ? valorFixoEm(l, f.mes.value) : null;
  const ja = atual ? atual.valor : fixo;
  $("#receitaSomarCampo").hidden = !ja;
  $("#receitaSomarTxt").innerHTML = ja ? `Somar aos <b>${brl(ja)}</b> que já estão em ${MESES[+f.mes.value.slice(5) - 1]} (desmarque para substituir)` : "";
  const v = parseValor(f.valor.value) || 0;
  const el = $("#receitaResumo");
  el.hidden = !v;
  const final = ja && f.somar.checked ? ja + v : v;
  el.innerHTML = v ? `${esc(l ? l.nome : f.nome.value || "Nova receita")} de <b>${nomeCiclo(f.mes.value)}</b> fica <b>${brl(final)}</b> na planilha do Ano.` : "";
}

async function salvarReceita(e) {
  e.preventDefault();
  const f = e.target;
  const v = parseValor(f.valor.value);
  if (!v || v <= 0) return toast("Informe o valor.", true);
  const mes = f.mes.value;
  await tarefa(async () => {
    let l;
    if (f.linhaId.value === "novo") {
      const nome = f.nome.value.trim();
      if (!nome) throw new Error("Dê um nome para a receita.");
      l = D().linhas.find((x) => x.tipo === "receita" && chaveNome(x.nome) === chaveNome(nome));
      if (!l) l = await Store.salvar("linhas", { tipo: "receita", nome, origem: "", ativo: true, ordem: Math.max(0, ...D().linhas.filter((x) => x.tipo === "receita").map((x) => x.ordem)) + 1 });
      else if (!l.ativo) l = await Store.salvar("linhas", { ...l, ativo: true });
    } else l = Store.get("linhas", f.linhaId.value);
    const atual = Store.get("valores", `${l.id}_${mes}`);
    const ja = atual ? atual.valor : valorFixoEm(l, mes);
    const final = r2(ja && f.somar.checked && !$("#receitaSomarCampo").hidden ? ja + v : v);
    await Store.salvar("valores", { id: `${l.id}_${mes}`, linhaId: l.id, mes, valor: final });
  }, `Receita lançada em ${curtoCiclo(mes)} (já está no Ano).`);
  $("#dlgReceita").close();
  render();
}

// ==========================================================
// Busca em tudo (nome do produto ou valor)
// ==========================================================
function abrirBusca() {
  $("#buscaTexto").value = "";
  desenharBusca();
  $("#dlgBusca").showModal();
  setTimeout(() => $("#buscaTexto").focus(), 50);
}

function desenharBusca() {
  const q = $("#buscaTexto").value.trim();
  const out = $("#buscaResultados");
  if (q.length < 2) { out.innerHTML = `<p class="hint">Digite parte do nome (ex.: "tênis", "mercado") ou um valor (ex.: "89,90" ou "150"). Toque no resultado para corrigir quem paga, o cartão ou o valor.</p>`; return; }
  const txt = chaveNome(q);
  const num = /^[\d.,\sR$]+$/.test(q) ? parseValor(q) : null;
  const bateValor = (v) => num !== null && (Math.abs(Math.abs(v) - num) < 0.005 || brl(Math.abs(v)).replace(/\s/g, " ").includes(q.replace(/^R\$\s*/, "")));
  const res = [];
  for (const l of D().lancamentos) {
    const total = l.valor * l.parcelas;
    const ok = (num === null && (chaveNome(l.descricao).includes(txt) || chaveNome(l.obs).includes(txt) || ids(l.participantes).some((id) => chaveNome(nomePessoa(id)).includes(txt))))
      || bateValor(l.valor) || (l.parcelas > 1 && bateValor(total));
    if (ok) res.push({ tipo: "lanc", o: l, data: l.data || l.ciclo, total });
  }
  for (const fx of D().fixas) {
    if ((num === null && chaveNome(fx.descricao).includes(txt)) || bateValor(fx.valor)) res.push({ tipo: "fixa", o: fx, data: fx.inicio });
  }
  for (const em of D().emprestimos) {
    if ((num === null && chaveNome(em.nome + " " + em.obs).includes(txt)) || bateValor(em.valor)) res.push({ tipo: "emp", o: em, data: em.data });
  }
  res.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  out.innerHTML = res.length ? `<p class="muted">${res.length} ${res.length === 1 ? "resultado" : "resultados"}${res.length > 60 ? " (mostrando 60)" : ""}</p>
    <div class="list busca-lista">${res.slice(0, 60).map((x) => {
      if (x.tipo === "emp") return `<button type="button" class="list__item list__item--btn" data-busca="emp" data-id="${x.o.id}"><span class="desc__ic">🤝</span>
        <span class="grow"><b>Empréstimo para ${esc(x.o.nome)}</b><small>${dataBr(x.o.data)}</small></span><b class="num">${brl(x.o.valor)}</b></button>`;
      const l = x.o, k = cartao(l.cartaoId);
      const quem = (ids(l.participantes).length ? ids(l.participantes) : eu() ? [eu().id] : []).map(nomePessoa).join(", ");
      return `<button type="button" class="list__item list__item--btn" data-busca="${x.tipo}" data-id="${l.id}"><span class="desc__ic">${iconeCat(l.categoria)}</span>
        <span class="grow"><b>${esc(l.descricao)}${x.tipo === "fixa" ? ` <span class="tag tag--fixa">fixa</span>` : l.parcelas > 1 ? ` <span class="tag">${l.parcelas}×</span>` : ""}</b>
        <small>${x.tipo === "fixa" ? `desde ${curtoCiclo(l.inicio)}` : `${l.data ? dataBr(l.data) + " · " : ""}fechamento ${curtoCiclo(l.ciclo)}`}${k ? ` · ${esc(k.nome)}` : ""} · <b>quem paga:</b> ${esc(quem)}${l.para ? ` · 👶 ${esc(l.para)}` : ""}</small></span>
        <span class="r"><b class="num ${l.valor < 0 ? "loss" : ""}">${brl(l.valor)}</b>${x.tipo === "lanc" && l.parcelas > 1 ? `<small class="muted">total ${brl(x.total)}</small>` : ""}</span></button>`;
    }).join("")}</div>`
    : `<div class="empty"><div class="empty__icon">🔎</div><h3>Nada encontrado</h3><p>Tente outra palavra ou o valor de uma parcela.</p></div>`;
}

// ==========================================================
// Mensagem para o grupo do WhatsApp: as dívidas de todos num lugar só
// ==========================================================
let grupoModo = "resumo";
function textoGrupo(modo) {
  const c = ciclo;
  const R = resumo(c);
  const mes = `${MESES[+c.slice(5) - 1]}/${c.slice(0, 4)}`;
  const pix = Store.ajustes.pix;
  const lista = R.lista.filter((r) => !r.pessoa.voce && (r.total > 0.009 || atrasoDe(r.id) > 0.009)).sort((a, b) => b.total - a.total);
  const linhas = [`📋 *Fechamento de ${mes}*`, `Resumo do que cada um tem para acertar:`, ""];
  let geral = 0;
  for (const r of lista) {
    const atraso = atrasoDe(r.id);
    const falta = Math.max(r.falta, 0);
    geral += falta + atraso;
    const st = falta <= 0.009 && atraso <= 0.009 ? "✅ pago" : "";
    linhas.push(`👤 *${r.pessoa.nome}* — ${brl(r.total)}${st ? ` ${st}` : falta < r.total - 0.009 ? ` (já pagou ${brl(r.pago)}, falta *${brl(falta)}*)` : ""}`);
    if (atraso > 0.009) linhas.push(`   ⚠️ + ${brl(atraso)} de meses anteriores`);
    if (modo === "detalhado" && r.itens.length) {
      for (const gr of gruposWhats(r.itens)) {
        linhas.push(`   ${gr.titulo.replace(/\*/g, "")}`);
        gr.lista.forEach((i) => linhas.push(`   ${linhaWhats(i)}`));
      }
    }
    linhas.push("");
  }
  if (!lista.length) linhas.push("Ninguém tem nada em aberto neste mês. 🎉", "");
  linhas.push("━━━━━━━━━━━━━━", `💰 *Total a receber: ${brl(geral)}*`);
  if (pix) linhas.push(`🔑 Pix: ${pix}`);
  linhas.push("", "Qualquer dúvida, me chama no privado que eu mando o detalhe. 😉");
  return linhas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function abrirGrupo() {
  grupoModo = "resumo";
  $$("[data-grupo-modo]").forEach((b) => b.classList.toggle("is-active", b.dataset.grupoModo === grupoModo));
  $("#grupoTexto").value = textoGrupo(grupoModo);
  $("#dlgGrupoTitle").textContent = `Enviar no grupo — ${nomeCiclo(ciclo)}`;
  $("#dlgGrupo").showModal();
}
