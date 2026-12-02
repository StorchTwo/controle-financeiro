// Apresentação de primeiro uso: telas que passam com o dedo, as setas do teclado ou os botões.
// Aparece sozinha no primeiro acesso e depois em Ajustes → Ver apresentação.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

const CHAVE_APRESENTACAO = "cf_apresentacao_v1";

/** Telas da apresentação: ilustração (HTML com os próprios elementos do app), título e texto. */
function telasApresentacao() {
  return [
    {
      cor: "#1d4ed8",
      arte: `
        <div class="ta-hero">
          <img src="icones/icone.svg" alt="" width="88" height="88" />
          <span class="ta-chip ta-chip--a">💳 Fatura Nubank <b>R$ 344,26</b></span>
          <span class="ta-chip ta-chip--b">🤝 Bruno te deve <b>R$ 870,67</b></span>
          <span class="ta-chip ta-chip--c">🎯 Reserva <b>15%</b></span>
        </div>`,
      titulo: "Seu dinheiro organizado, sem planilha quebrada",
      texto: "Lance cada gasto uma vez. O sistema monta o fechamento do mês, divide as contas e mostra quanto sobra.",
    },
    {
      cor: "#820ad1",
      arte: `
        <div class="ta-fluxo">
          <div class="ta-caixa"><small>Compra no dia</small><b>06/12</b><span class="ta-k" style="--k:#820ad1">Nubank · fecha dia 5</span></div>
          <span class="ta-seta" aria-hidden="true">→</span>
          <div class="ta-caixa ta-caixa--destaque"><small>Entra na fatura de</small><b>Janeiro</b><span class="muted">vence 12/01</span></div>
        </div>`,
      titulo: "Cada compra cai na fatura certa",
      texto: "Cadastre seus cartões com o dia de fechamento e de vencimento. Pela data da compra, o sistema sabe em que fatura ela entra.",
    },
    {
      cor: "#15803d",
      arte: `
        <div class="ta-divide">
          <div class="ta-recibo"><span>🛒 Mercado do mês</span><b>R$ 600,00</b></div>
          <div class="ta-pessoas">
            <span class="ta-p cor-verde"><i>V</i>R$ 200</span>
            <span class="ta-p cor-azul"><i>B</i>R$ 200</span>
            <span class="ta-p cor-laranja"><i>C</i>R$ 200</span>
          </div>
        </div>`,
      titulo: "Diga quem paga, e pronto",
      texto: "Marque as pessoas e o valor é dividido em partes iguais. Aluguel, luz e mercado vão para o quadro \"Contas da casa\".",
    },
    {
      cor: "#a16207",
      arte: `
        <div class="ta-linha-tempo">
          <div><small>dez</small><span class="tag">1/3</span><b>R$ 120</b></div>
          <div><small>jan</small><span class="tag">2/3</span><b>R$ 120</b></div>
          <div><small>fev</small><span class="tag">3/3</span><b>R$ 120</b></div>
          <p class="ta-fixa"><span class="tag tag--fixa">fixa</span> 📺 Netflix · todo mês, sem lançar de novo</p>
        </div>`,
      titulo: "Parcelas e assinaturas entram sozinhas",
      texto: "Lançou em 3×? As próximas parcelas aparecem nos meses seguintes. Despesas fixas entram em todo fechamento.",
    },
    {
      cor: "#128c4b",
      arte: `
        <div class="ta-zap">
          <div class="ta-balao">
            <b>Oi, Bruno! Segue o fechamento de dezembro:</b>
            <span>• Mercado ÷3 ………… R$ 200,00</span>
            <span>• Carrinho (1/2) ÷2 … R$ 200,00</span>
            <b>Total: R$ 870,67</b>
            <span class="muted">Pix: sua-chave · 🔗 ver extrato</span>
          </div>
        </div>`,
      titulo: "Cobre sem precisar fazer conta",
      texto: "Um toque abre o WhatsApp com a lista de cada pessoa e o seu Pix. Ela ainda pode acompanhar tudo por um link só dela.",
    },
    {
      cor: "#0f766e",
      arte: `
        <div class="ta-ano">
          <div class="ta-barras" aria-hidden="true">${[30, 45, 38, 60, 52, 70, 48, 66, 58, 75, 90, 82].map((h, i) => `<i style="height:${h}%" class="${i === 10 ? "on" : ""}"></i>`).join("")}</div>
          <div class="ta-ano__info"><small>Sobra de novembro</small><b>R$ 3.960,83</b><span class="medidor"><i style="width:24%"></i></span></div>
        </div>`,
      titulo: "O ano inteiro numa planilha só",
      texto: "Receitas, fixas e cartões mês a mês, com balanço e acumulado. Também tem metas de economia e o relatório do Imposto de Renda.",
    },
    {
      cor: "#1d4ed8",
      final: true,
      arte: `
        <ol class="ta-passos">
          <li><span>1</span><div><b>Cadastre seus cartões</b><small>Ajustes → Cartões</small></div></li>
          <li><span>2</span><div><b>Cadastre quem divide com você</b><small>Ajustes → Pessoas</small></div></li>
          <li><span>3</span><div><b>Lance ou importe os gastos</b><small>+ Novo gasto, ou importe a fatura do banco</small></div></li>
        </ol>`,
      titulo: "Vamos começar?",
      texto: "Três passos e o seu primeiro fechamento está pronto. Você pode rever esta apresentação em Ajustes.",
    },
  ];
}

let apresentacao = { i: 0, telas: [] };

function abrirApresentacao() {
  apresentacao = { i: 0, telas: telasApresentacao() };
  const dlg = $("#dlgApresentacao");
  $("#apresTrilho").innerHTML = apresentacao.telas.map((t, i) => `
    <section class="ta-tela" style="--t:${t.cor}" role="group" aria-roledescription="tela" aria-label="${i + 1} de ${apresentacao.telas.length}: ${esc(t.titulo)}" ${i ? 'aria-hidden="true"' : ""}>
      <div class="ta-arte">${t.arte}</div>
      <div class="ta-texto">
        <h2>${esc(t.titulo)}</h2>
        <p>${esc(t.texto)}</p>
        ${t.final ? `<div class="ta-final">
          ${D().pessoas.length ? `<button type="button" class="btn btn--primary" data-apres="fim">Ir para o Início</button>`
            : `<button type="button" class="btn btn--primary" data-apres="fim">Começar do zero</button>
               <button type="button" class="btn btn--ghost" data-apres="exemplo">Ver com um exemplo</button>`}
        </div>` : ""}
      </div>
    </section>`).join("");
  $("#apresPontos").innerHTML = apresentacao.telas.map((t, i) => `<button type="button" class="ta-ponto" data-apres-ir="${i}" aria-label="Ir para a tela ${i + 1}"></button>`).join("");
  irApresentacao(0, false);
  dlg.showModal();
  setTimeout(() => $("#apresProximo").focus(), 50);
}

function irApresentacao(i, animar = true) {
  const n = apresentacao.telas.length;
  apresentacao.i = Math.max(0, Math.min(n - 1, i));
  const trilho = $("#apresTrilho");
  trilho.classList.toggle("sem-animacao", !animar);
  trilho.style.transform = `translateX(${-apresentacao.i * 100}%)`;
  $$(".ta-tela", trilho).forEach((s, k) => { s.setAttribute("aria-hidden", String(k !== apresentacao.i)); s.inert = k !== apresentacao.i; });
  $$(".ta-ponto").forEach((p, k) => { p.classList.toggle("is-active", k === apresentacao.i); p.setAttribute("aria-current", k === apresentacao.i ? "step" : "false"); });
  const ultima = apresentacao.i === n - 1;
  $("#apresVoltar").style.visibility = apresentacao.i ? "visible" : "hidden";
  $("#apresProximo").hidden = ultima;
  $("#apresPular").style.visibility = ultima ? "hidden" : "visible";
  $("#dlgApresentacao").style.setProperty("--t", apresentacao.telas[apresentacao.i].cor);
}

function fecharApresentacao() {
  localStorage.setItem(CHAVE_APRESENTACAO, "1");
  const dlg = $("#dlgApresentacao");
  if (dlg.open) dlg.close();
}

/** Primeiro acesso: mostra a apresentação uma vez */
function apresentacaoSePrimeiraVez() {
  if (!localStorage.getItem(CHAVE_APRESENTACAO)) abrirApresentacao();
}

function ligarApresentacao() {
  const dlg = $("#dlgApresentacao");
  $("#apresProximo").addEventListener("click", () => irApresentacao(apresentacao.i + 1));
  $("#apresVoltar").addEventListener("click", () => irApresentacao(apresentacao.i - 1));
  $("#apresPular").addEventListener("click", fecharApresentacao);
  dlg.addEventListener("cancel", () => localStorage.setItem(CHAVE_APRESENTACAO, "1")); // tecla Esc
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); irApresentacao(apresentacao.i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); irApresentacao(apresentacao.i - 1); }
  });
  dlg.addEventListener("click", (e) => {
    const p = e.target.closest("[data-apres-ir]");
    if (p) return irApresentacao(+p.dataset.apresIr);
    const b = e.target.closest("[data-apres]");
    if (!b) return;
    fecharApresentacao();
    if (b.dataset.apres === "exemplo") carregarExemplo();
    else location.hash = "#/inicio";
  });
  // Arrastar com o dedo (ou o mouse)
  const visor = $("#apresVisor");
  let x0 = null, dx = 0;
  visor.addEventListener("pointerdown", (e) => { if (e.target.closest("button, a")) return; x0 = e.clientX; dx = 0; $("#apresTrilho").classList.add("sem-animacao"); });
  visor.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    $("#apresTrilho").style.transform = `translateX(calc(${-apresentacao.i * 100}% + ${dx}px))`;
  });
  const soltar = () => {
    if (x0 === null) return;
    x0 = null;
    const limite = visor.clientWidth * 0.18;
    irApresentacao(apresentacao.i + (dx < -limite ? 1 : dx > limite ? -1 : 0));
  };
  visor.addEventListener("pointerup", soltar);
  visor.addEventListener("pointercancel", soltar);
  visor.addEventListener("pointerleave", soltar);
}
