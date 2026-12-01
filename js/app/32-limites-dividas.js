// Limites por categoria e quanto ainda devo em parcelas.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Limites por categoria
// ==========================================================
function lerLimites() {
  const m = new Map();
  ids(Store.ajustes.limites).forEach((par) => { const [c, v] = par.split(":"); if (c && +v > 0) m.set(c, +v); });
  return m;
}
function abrirLimites() {
  const L = lerLimites();
  $("#limitesCampos").innerHTML = CATEGORIAS.map(([id, n, ic]) => `
    <label class="f"><span>${ic} ${n}</span><input name="lim_${id}" class="input-valor" inputmode="decimal" autocomplete="off" placeholder="sem limite" value="${L.has(id) ? valorInput(L.get(id)) : ""}" /></label>`).join("");
  $("#dlgLimites").showModal();
}
async function salvarLimites(e) {
  e.preventDefault();
  const pares = CATEGORIAS.map(([id]) => [id, parseValor(e.target[`lim_${id}`].value)]).filter(([, v]) => v > 0).map(([id, v]) => `${id}:${v}`);
  await tarefa(() => Store.salvar("ajustes", { ...Store.ajustes, id: "geral", limites: pares.join(",") }), "Limites salvos.");
  $("#dlgLimites").close();
  render();
}

// ==========================================================
// Quanto ainda devo em parcelas (meses depois do atual)
// ==========================================================
function dividaParcelada() {
  const hoje = cicloHoje();
  const me = eu();
  const porMes = Array(12).fill(0);
  const porCartao = new Map();
  const itens = [];
  let total = 0, minha = 0;
  for (const l of D().lancamentos) {
    if (l.parcelas <= 1 || l.valor <= 0) continue;
    const fim = addCiclo(l.ciclo, l.parcelas - l.parcelaInicial);
    if (fim <= hoje) continue;
    const inicio = l.ciclo > hoje ? l.ciclo : addCiclo(hoje, 1);
    const faltam = diffCiclos(inicio, fim) + 1;
    const valor = r2(faltam * l.valor);
    for (let m = inicio; m <= fim; m = addCiclo(m, 1)) { const i = diffCiclos(hoje, m) - 1; if (i < 12) porMes[i] += l.valor; }
    const quem = ids(l.participantes).filter((id) => pessoa(id));
    const parteEu = me && (quem.length ? quem.includes(me.id) : true) ? valor / (quem.length || 1) : 0;
    total += valor; minha += parteEu;
    porCartao.set(l.cartaoId || "", (porCartao.get(l.cartaoId || "") || 0) + valor);
    itens.push({ l, faltam, valor, fim, parteEu });
  }
  itens.sort((a, b) => b.fim.localeCompare(a.fim) || b.valor - a.valor);
  const ultimoFim = itens.length ? itens[0].fim : null;
  return { total: r2(total), minha: r2(minha), porMes: porMes.map(r2), porCartao, itens, ultimoFim };
}

function cartaoDivida() {
  const Dv = dividaParcelada();
  if (!Dv.itens.length) return `<div class="card"><div class="card__head"><div><h2>Quanto ainda devo em parcelas</h2><p>Nenhuma parcela para os próximos meses 🎉</p></div></div><div class="card__body"></div></div>`;
  const hoje = cicloHoje();
  const pontos = Dv.porMes.map((v, i) => { const c = addCiclo(hoje, i + 1); return { rotulo: curtoCiclo(c), valor: v, atual: false, dica: `${nomeCiclo(c)}<br>Parcelas: <b>${brl(v)}</b>` }; });
  return `
    <div class="card">
      <div class="card__head"><div><h2>Quanto ainda devo em parcelas</h2><p>Parcelas que ainda vão cair depois de ${MESES[+hoje.slice(5) - 1]} · tudo termina em <b>${nomeCiclo(Dv.ultimoFim)}</b></p></div></div>
      <div class="card__body stack">
        <div class="profile">
          <div><span>Total parcelado a vencer</span><b class="num">${brl(Dv.total)}</b><small>${Dv.itens.length} compras parceladas</small></div>
          <div><span>Minha parte</span><b class="num">${brl(Dv.minha)}</b><small>o resto é dos outros</small></div>
          ${[...Dv.porCartao.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([kid, v]) => `<div><span>${esc(kid && cartao(kid) ? nomeCartao(cartao(kid)) : "Sem cartão")}</span><b class="num">${brl(v)}</b><small>a vencer</small></div>`).join("")}
        </div>
        <div><h3 class="subtitulo">Parcelas por mês (próximos 12)</h3>${graficoBarras(pontos, 0)}</div>
        <div class="table-wrap"><table class="tabela-compacta">
          <thead><tr><th>Compra</th><th>Cartão</th><th class="r">Parcela</th><th class="r">Faltam</th><th>Termina</th><th class="r">Restante</th></tr></thead>
          <tbody>${Dv.itens.map((x) => `<tr class="clickable" data-edit="lanc" data-id="${x.l.id}">
            <td>${iconeCat(x.l.categoria)} ${esc(x.l.descricao)}</td>
            <td>${cartao(x.l.cartaoId) ? `<span class="kchip" style="--k:${cartao(x.l.cartaoId).cor}"><i></i>${esc(cartao(x.l.cartaoId).nome)}</span>` : "—"}</td>
            <td class="r num">${brl(x.l.valor)}</td><td class="r num">${x.faltam}×</td><td>${curtoCiclo(x.fim)}</td><td class="r num"><b>${brl(x.valor)}</b></td></tr>`).join("")}</tbody>
        </table></div>
      </div>
    </div>`;
}
