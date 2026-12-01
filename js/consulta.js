// ==========================================================
// Página pública do extrato (link de consulta enviado para a pessoa).
// Só leitura. Duas formas de link:
//   consulta.html?api=<url do App da Web>&t=<token>  → sempre atualizado (modo planilha)
//   consulta.html#d=<dados compactados>               → "foto" do momento (modo navegador)
// ==========================================================
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const brl = (v) => BRL.format(Math.round((v || 0) * 100) / 100 || 0);
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const nomeMes = (c) => `${MESES[+c.slice(5) - 1]} de ${c.slice(0, 4)}`;
  const quando = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); };

  function b64urlParaBytes(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  }

  async function descompactar(s) {
    const bytes = b64urlParaBytes(s);
    const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return JSON.parse(await new Response(fluxo).text());
  }

  function erro(msg) {
    $("#extrato").innerHTML = `<div class="card envio__card"><div class="envio__centro"><div class="empty__icon">🔒</div><h1>Não foi possível abrir</h1><p class="muted">${esc(msg)}</p></div></div>`;
  }

  function desenhar(d, atualizadoEm, aoVivo) {
    document.title = `Extrato de ${d.nome}`;
    const meses = d.meses || [];
    // "Falta pagar" = mês atual + atrasados (o próximo mês aparece, mas ainda não venceu)
    const falta = meses.filter((m) => !m.futuro).reduce((s, m) => s + Math.max(0, m.falta), 0);
    $("#extrato").innerHTML = `
      <header class="envio__topo">
        <img class="brand__logo" src="icones/icone.svg" alt="" width="48" height="48" />
        <div><b>Extrato de ${esc(d.nome)}</b><small>Gastos divididos com ${esc(d.dono || "você")}</small></div>
      </header>
      <section class="card envio__card extrato__resumo">
        <span class="muted">${falta > 0.009 ? "Falta pagar" : "Tudo pago"}</span>
        <b class="extrato__total num ${falta > 0.009 ? "" : "loss"}">${falta > 0.009 ? brl(falta) : "✓ " + brl(0)}</b>
        ${d.pix && falta > 0.009 ? `
          <div class="extrato__pix"><span>Pix: <b>${esc(d.pix)}</b></span>
            <button type="button" class="btn btn--primary btn--sm" id="copiarPix">Copiar chave</button></div>` : ""}
        <small class="muted">${aoVivo ? "Atualizado" : "Foto gerada"} em ${esc(quando(atualizadoEm || d.geradoEm))}${aoVivo ? "" : " — pode ter mudado depois. Peça um link novo se precisar."}</small>
      </section>
      ${meses.map((m) => `
        <section class="card extrato__mes">
          <div class="card__head"><div><h2>${esc(nomeMes(m.c).charAt(0).toUpperCase() + nomeMes(m.c).slice(1))}</h2>
            <p>${m.itens.length} ${m.itens.length === 1 ? "item" : "itens"}${m.pago > 0 ? ` · pago ${brl(m.pago)}` : ""}</p></div>
            <span class="badge ${m.falta <= 0.009 ? "badge--ok" : m.atrasado ? "badge--late" : "badge--warn"}">${m.falta <= 0.009 ? "Pago" : m.atrasado ? "Atrasado" : m.futuro ? "Próximo mês" : "Em aberto"}</span></div>
          <div class="table-wrap"><table class="tabela-compacta">
            <tbody>${m.itens.map((i) => `<tr>
              <td>${esc(i.d)}${i.p ? ` <span class="tag">${esc(i.p)}</span>` : ""}${i.n > 1 ? `<br><small class="muted">${brl(i.v)} ÷ ${i.n}</small>` : ""}</td>
              <td class="r num ${i.x < 0 ? "loss" : ""}"><b>${brl(i.x)}</b></td></tr>`).join("")}</tbody>
            <tfoot><tr><td><b>Total</b></td><td class="r num"><b>${brl(m.total)}</b></td></tr>
              ${m.pago > 0 ? `<tr><td>Já pago</td><td class="r num">− ${brl(m.pago)}</td></tr><tr><td><b>Falta</b></td><td class="r num"><b>${brl(Math.max(0, m.falta))}</b></td></tr>` : ""}</tfoot>
          </table></div>
        </section>`).join("") || `<div class="card envio__card"><p class="muted">Nenhum gasto em aberto. 🎉</p></div>`}
      <p class="hint" style="text-align:center">Esta página é só para consulta. Dúvidas? Fale com ${esc(d.dono || "quem te enviou o link")}.</p>`;
    const b = $("#copiarPix");
    if (b) b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(d.pix); b.textContent = "Copiada ✓"; } catch { b.textContent = d.pix; }
    });
  }

  async function iniciar() {
    try {
      const hash = new URLSearchParams(location.hash.slice(1));
      if (hash.get("d")) return desenhar(await descompactar(hash.get("d")), null, false);
      const q = new URLSearchParams(location.search);
      const api = q.get("api"), t = q.get("t");
      if (!api || !t || !/^https:\/\/script\.google(usercontent)?\.com\//.test(api)) return erro("Link incompleto. Peça o link novamente.");
      const res = await fetch(api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "extrato", payload: { token: t } }), redirect: "follow" });
      const json = await res.json();
      if (!json.ok) return erro(json.error || "Link inválido.");
      desenhar(json.data.dados, json.data.atualizadoEm, true);
    } catch (e) {
      erro("Não consegui carregar o extrato. Verifique a internet e tente de novo.");
    }
  }
  iniciar();
})();
