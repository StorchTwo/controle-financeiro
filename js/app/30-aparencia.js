// Tema claro / escuro.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Tema claro / escuro à escolha
// Liga ou desliga as regras "@media (prefers-color-scheme: dark)" das folhas de estilo.
// ==========================================================
function aplicarTema(t = localStorage.getItem("cf_tema") || "auto") {
  for (const folha of document.styleSheets) {
    let regras;
    try { regras = folha.cssRules; } catch { continue; } // fontes do Google (outro domínio)
    for (const r of regras) {
      if (!(r instanceof CSSMediaRule)) continue;
      if (!r.__original) {
        if (!/prefers-color-scheme:\s*dark/.test(r.media.mediaText)) continue;
        r.__original = r.media.mediaText;
      }
      r.media.mediaText = t === "escuro" ? "all" : t === "claro" ? "not all" : r.__original;
    }
  }
  document.documentElement.dataset.tema = t;
}
