// Relatório de saúde e educação para o Imposto de Renda.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Relatório para o Imposto de Renda (saúde e educação)
// ==========================================================
const RE_DEDUZ_SAUDE = /m[eé]dic|consulta|exame|dentist|odonto|hospital|cl[ií]nica|laborat|psic[oó]|psiquiat|fisio|fono|plano de sa[uú]de|unimed|amil|hapvida|sulam[eé]rica|pneumolog|cardiolog|dermatolog|ortoped|pediatr|ginecol|oftalm|terapi|cirurg|nutricion|raio[- ]?x|ultrassom|resson[aâ]ncia|tomograf/i;
const RE_DEDUZ_EDU = /faculdade|escola|col[eé]gio|universidade|creche|mensalidade escolar|p[oó]s[- ]gradua|mestrado|doutorado|ensino|t[eé]cnico/i;
const irIncluir = new Map(); // id do item → incluído? (escolha da pessoa na tela)

function itensIR(a) {
  const me = eu();
  const out = [];
  for (const m of mesesDoAno(a)) {
    for (const i of itensDoCiclo(m)) {
      if (i.categoria !== "saude" && i.categoria !== "educacao") continue;
      if (me && !i.ids.includes(me.id)) continue;
      const parte = me ? i.parte : i.valor;
      if (parte <= 0) continue;
      const provavel = (i.categoria === "saude" ? RE_DEDUZ_SAUDE : RE_DEDUZ_EDU).test(i.descricao);
      const chave = `${i.tipo}:${i.id}:${m}`;
      out.push({ chave, mes: m, i, parte: r2(parte), provavel, incluir: irIncluir.has(chave) ? irIncluir.get(chave) : provavel });
    }
  }
  return out;
}

function telaIR() {
  const a = ano;
  topo(`<a href="#/ano?a=${a}">‹ Ano</a> · Despesas de saúde e educação para a declaração`, `Imposto de Renda ${a}`, `
    <div class="ciclo-nav" role="group" aria-label="Mudar ano">
      <button type="button" class="icon-btn" data-ano-ir="-1" aria-label="Ano anterior">‹</button>
      <span class="ciclo-nav__label">${a}</span>
      <button type="button" class="icon-btn" data-ano-ir="1" aria-label="Próximo ano">›</button>
    </div>
    <button type="button" class="btn btn--ghost" data-action="imprimir">Imprimir / PDF</button>`);
  const itens = itensIR(a);
  const grupo = (cat) => itens.filter((x) => x.i.categoria === cat);
  const total = (lista) => r2(soma(lista.filter((x) => x.incluir), (x) => x.parte));
  const tabela = (cat, titulo, ic) => {
    const L = grupo(cat);
    return `<div class="card">
      <div class="card__head"><div><h2>${ic} ${titulo}</h2><p>${L.length} itens · marcados: <b class="num">${brl(total(L))}</b></p></div></div>
      ${L.length ? `<div class="table-wrap"><table class="tabela-compacta">
        <thead><tr><th class="so-tela">Entra?</th><th>Mês</th><th>Descrição</th><th class="r">Valor total</th><th class="r">Sua parte</th></tr></thead>
        <tbody>${L.map((x) => `<tr class="${x.incluir ? "" : "is-off nao-imprime"}">
          <td class="so-tela"><input type="checkbox" data-ir="${esc(x.chave)}" ${x.incluir ? "checked" : ""} aria-label="Incluir ${esc(x.i.descricao)}" /></td>
          <td>${curtoCiclo(x.mes)}</td>
          <td>${esc(x.i.descricao)} ${x.i.parcela ? `<span class="tag">${x.i.parcela}</span>` : ""}${x.provavel ? "" : ` <span class="tag tag--casa so-tela">geralmente não deduz</span>`}</td>
          <td class="r num muted">${brl(x.i.valor)}</td><td class="r num"><b>${brl(x.parte)}</b></td></tr>`).join("")}</tbody>
        <tfoot><tr><td class="so-tela"></td><td colspan="3"><b>Total marcado</b></td><td class="r num"><b>${brl(total(L))}</b></td></tr></tfoot>
      </table></div>` : `<div class="card__body"><p class="muted">Nenhum gasto de ${titulo.toLowerCase()} lançado em ${a}.</p></div>`}
    </div>`;
  };
  $("#view").innerHTML = `
    <section class="kpis">
      <div class="card kpi"><span>💊 Saúde (marcados)</span><b class="num">${brl(total(grupo("saude")))}</b></div>
      <div class="card kpi"><span>🎓 Educação (marcados)</span><b class="num">${brl(total(grupo("educacao")))}</b></div>
      <div class="card kpi kpi--destaque"><span>Total para conferir na declaração</span><b class="num">${brl(total(itens))}</b><small>${eu() ? `só a parte de ${esc(eu().nome)}` : ""}</small></div>
    </section>
    <p class="note">Já vêm marcados os gastos que <b>costumam</b> ser dedutíveis (médicos, dentista, exames, hospital, plano de saúde, escola, faculdade). Academia, remédios de farmácia, suplementos e cursos livres <b>geralmente não</b> entram. Isto não é orientação fiscal: confira as regras da Receita do ano e guarde os recibos com o CPF/CNPJ de quem prestou o serviço. A educação tem limite anual por pessoa.</p>
    ${tabela("saude", "Saúde", "💊")}
    ${tabela("educacao", "Educação", "🎓")}`;
  $$("[data-ir]").forEach((cb) => cb.addEventListener("change", () => { irIncluir.set(cb.dataset.ir, cb.checked); telaIR(); }));
}
