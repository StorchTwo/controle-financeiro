// Navegação entre telas (#/inicio, #/fechamento…), topo da página, abas e faixa de faturas.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Roteamento
// ==========================================================
function rota(aplicarCiclo = true) {
  const h = location.hash.replace(/^#\/?/, "");
  const [caminho, qs] = h.split("?");
  const partes = caminho.split("/").filter(Boolean);
  const q = new URLSearchParams(qs || "");
  if (aplicarCiclo && /^\d{4}-\d{2}$/.test(q.get("c") || "")) ciclo = q.get("c");
  if (aplicarCiclo && /^\d{4}$/.test(q.get("a") || "")) ano = +q.get("a");
  return { nome: partes[0] || "inicio", id: partes[1] || "" };
}

// Cada tela "mora" num dos 4 itens do menu
const MENU_DE = { inicio: "inicio", fechamento: "fechamento", lancamentos: "fechamento", pessoa: "fechamento", historico: "fechamento", relatorio: "fechamento", ano: "ano", meses: "meses", ajustes: "ajustes", fixas: "ajustes", metas: "inicio", ir: "ano",
  painel: "painel", investimentos: "investimentos", emprestimos: "investimentos", acompanhar: "inicio", agenda: "inicio" };

function render() {
  if (document.body.classList.contains("is-locked")) return;
  const r = rota();
  $$(".menu a").forEach((a) => a.classList.toggle("is-active", a.dataset.route === (MENU_DE[r.nome] || "inicio")));
  $("#meCiclo").textContent = `${cartoesAtivos().length} cartões`;
  document.body.classList.toggle("is-privado", privado);
  const telas = { inicio: telaInicio, fechamento: telaFechamento, lancamentos: telaLancamentos, pessoa: telaPessoa, fixas: telaFixas, historico: telaHistorico, ajustes: telaAjustes, ano: telaAno, meses: telaMeses, metas: telaMetas, ir: telaIR,
    relatorio: telaRelatorio, painel: telaPainel, investimentos: telaInvestimentos, emprestimos: telaEmprestimos, acompanhar: telaAcompanhar, agenda: telaAgenda };
  (telas[r.nome] || telaInicio)(r.id);
  atualizarDescricoes();
  agendarExtratos();
}

function topo(eyebrow, titulo, acoes = "") {
  $("#pageEyebrow").innerHTML = eyebrow;
  $("#pageTitle").textContent = titulo;
  $("#pageActions").innerHTML = acoes + `<button type="button" class="icon-btn" data-action="buscar" title="Buscar gasto por nome ou valor" aria-label="Buscar"><svg viewBox="0 0 24 24" aria-hidden="true" class="ic-busca"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button><button type="button" class="icon-btn icon-btn--olho" data-action="privado" title="${privado ? "Mostrar valores" : "Esconder valores"}" aria-label="${privado ? "Mostrar valores" : "Esconder valores"}" aria-pressed="${privado}">${privado ? "🙈" : "👁"}</button>`;
  document.title = `${titulo} — Controle Financeiro`;
}

/** Abas do Fechamento: Pessoas | Lançamentos | Histórico */
function abasFechamento(atual) {
  const a = (id, href, txt) => `<a href="${href}" role="tab" aria-selected="${atual === id}" class="${atual === id ? "is-active" : ""}">${txt}</a>`;
  return `<nav class="abas" role="tablist" aria-label="Seções do fechamento">
    ${a("pessoas", `#/fechamento?c=${ciclo}`, "Por pessoa")}${a("lancamentos", `#/lancamentos?c=${ciclo}`, "Lançamentos")}${a("historico", `#/historico?c=${ciclo}`, "Histórico")}${a("relatorio", `#/relatorio?c=${ciclo}`, "📊 Relatório")}
  </nav>`;
}

/** Faixa com as faturas do mês (uma por cartão), com o botão de marcar a fatura como paga */
function faixaFaturas(R, linkar = true) {
  const ks = cartoesAtivos().filter((k) => (R.faturas.get(k.id) || 0) !== 0 || filtros.cartao === k.id);
  const sem = R.faturas.get("") || 0;
  if (!ks.length && !sem) return "";
  return `<div class="faturas">${ks.map((k) => {
    const v = R.faturas.get(k.id) || 0;
    const tag = linkar ? "a" : "div";
    const attrs = linkar ? `href="#/lancamentos?c=${R.c}" data-filtro-cartao="${k.id}"` : "";
    if (ehBeneficio(k)) {
      const lim = k.saldoMensal || 0;
      return `<div class="fatura fatura--beneficio ${filtros.cartao === k.id ? "is-active" : ""}" style="--k:${k.cor}">
        <${tag} class="fatura__link" ${attrs}><span class="fatura__nome"><i></i>🍽️ ${esc(nomeCartao(k))}</span>
        <b class="num">${brl(v)}</b>
        <small>benefício${lim ? ` · sobra <b>${brl(lim - v)}</b> de ${brl(lim)}` : ""}</small></${tag}></div>`;
    }
    const venc = vencimentoFatura(k, R.c);
    const paga = faturaPaga(k, R.c);
    const d = diasAte(venc);
    const aviso = paga ? "" : v <= 0 ? "" : d < 0 ? `<span class="badge badge--late">venceu</span>` : d <= 3 ? `<span class="badge badge--warn">vence em ${d === 0 ? "hoje" : d + "d"}</span>` : "";
    return `<div class="fatura ${paga ? "is-paga" : ""} ${filtros.cartao === k.id ? "is-active" : ""}" style="--k:${k.cor}">
      <${tag} class="fatura__link" ${attrs}><span class="fatura__nome"><i></i>${esc(nomeCartao(k))}</span>
      <b class="num">${brl(v)}</b>
      <small>vence ${dataCurta(venc)} ${aviso}</small></${tag}>
      ${v > 0 || paga ? `<button type="button" class="fatura__pagar" data-action="fatura-paga" data-id="${k.id}" data-c="${R.c}" title="${paga ? "Marcar como não paga" : "Marcar a fatura como paga"}">${paga ? "✓ Fatura paga" : "Marcar como paga"}</button>` : ""}
    </div>`;
  }).join("")}
  ${sem ? `<div class="fatura fatura--sem"><${linkar ? "a" : "div"} class="fatura__link" ${linkar ? `href="#/lancamentos?c=${R.c}" data-filtro-cartao="sem"` : ""}><span class="fatura__nome"><i></i>Sem cartão</span><b class="num">${brl(sem)}</b><small>Pix, dinheiro, débito</small></${linkar ? "a" : "div"}></div>` : ""}
  </div>`;
}

const navCiclo = () => `
  <div class="ciclo-nav" role="group" aria-label="Mudar fechamento">
    <button type="button" class="icon-btn" data-ciclo="-1" aria-label="Fechamento anterior">‹</button>
    <button type="button" class="ciclo-nav__label" data-action="ciclo-hoje" title="Voltar ao fechamento atual">${curtoCiclo(ciclo)}</button>
    <button type="button" class="icon-btn" data-ciclo="1" aria-label="Próximo fechamento">›</button>
  </div>`;
