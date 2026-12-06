// Tela de login (modo navegador ou Planilha Google) e saída automática por inatividade.
// A senha é só de números: teclado numérico na tela (funciona também com o teclado do computador).
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Login
// ==========================================================
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
const TECLADO = `<div class="pin-teclado" role="group" aria-label="Teclado numérico">
  ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="pin-tecla" data-pin="${n}">${n}</button>`).join("")}
  <button type="button" class="pin-tecla pin-tecla--acao" data-pin="apagar" aria-label="Apagar">⌫</button>
  <button type="button" class="pin-tecla" data-pin="0">0</button>
  <button type="submit" class="pin-tecla pin-tecla--ok" aria-label="Entrar">➜</button>
</div>`;

function mostrarAuth(msg = "") {
  document.body.classList.add("is-locked");
  $("#authCfg").hidden = true;
  $("#authPainel").hidden = false;
  const local = Store.modo === "local";
  $("#authModo").textContent = local ? "Dados neste navegador" : "Dados na Planilha Google";
  const form = $("#authForm");
  const m = $("#authMsg");
  m.textContent = msg; m.classList.remove("is-ok");
  if (local && !Store.temSenhaLocal()) {
    $("#authTitle").textContent = "Criar senha";
    $("#authSub").textContent = "Crie uma senha só de números (de 4 a 12) para proteger seus dados neste navegador.";
    form.innerHTML = `
      <label class="f"><span>Senha (só números)</span><input type="password" name="senha" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="new-password" class="input-pin" required /></label>
      <label class="f"><span>Repita a senha</span><input type="password" name="confirma" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="new-password" class="input-pin" required /></label>
      <label class="check"><input type="checkbox" name="lembrar" /><span>Lembrar neste aparelho por 30 dias</span></label>
      <button class="btn btn--primary btn--block">Criar e entrar</button>`;
  } else {
    $("#authTitle").textContent = `${saudacao()}! 👋`;
    $("#authSub").textContent = local ? "Digite sua senha numérica para abrir suas finanças." : "Digite sua senha numérica da planilha.";
    form.innerHTML = `
      <input type="password" name="senha" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="current-password" class="pin-oculto" aria-label="Senha (só números)" />
      <div class="pin-pontos" aria-hidden="true">${"<i></i>".repeat(6)}</div>
      ${TECLADO}
      ${local ? `<label class="check"><input type="checkbox" name="lembrar" /><span>Lembrar neste aparelho por 30 dias</span></label>` : ""}
      ${local ? `<button type="button" class="link" id="authEsqueci">Esqueci a senha</button>` : ""}`;
    desenharPontos();
  }
  setTimeout(() => { const i = $("input", form); if (i && !window.matchMedia("(pointer: coarse)").matches) i.focus(); }, 50);
}

/** Bolinhas que mostram quantos números já foram digitados. */
function desenharPontos() {
  const f = $("#authForm");
  const caixa = $(".pin-pontos", f);
  if (!caixa) return;
  const n = f.senha.value.length;
  const total = Math.max(6, n);
  caixa.innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("");
}

function teclaPin(e) {
  const b = e.target.closest("[data-pin]");
  if (!b) return;
  const f = $("#authForm");
  const v = f.senha.value;
  if (b.dataset.pin === "apagar") f.senha.value = v.slice(0, -1);
  else if (v.length < 12) f.senha.value = v + b.dataset.pin;
  $("#authMsg").textContent = "";
  desenharPontos();
}

async function enviarAuth(e) {
  e.preventDefault();
  const f = e.target;
  const senha = f.senha.value;
  const m = $("#authMsg");
  m.textContent = "";
  const btns = $$("button", f);
  btns.forEach((b) => { b.disabled = true; });
  f.classList.add("is-enviando");
  try {
    if (!/^\d+$/.test(senha)) throw new Error("A senha tem só números.");
    if (Store.modo === "local") {
      if (!Store.temSenhaLocal()) {
        if (!/^\d{4,12}$/.test(senha)) throw new Error("Use de 4 a 12 números.");
        if (senha !== f.confirma.value) throw new Error("As senhas não conferem.");
        await Store.criarSenhaLocal(senha);
      } else {
        await Store.entrarLocal(senha);
      }
      if (f.lembrar && f.lembrar.checked) Store.lembrar(30);
    } else {
      await Store.login(senha);
    }
    await entrar();
  } catch (err) {
    m.textContent = err.message;
    if (f.senha && $(".pin-pontos", f)) { f.senha.value = ""; desenharPontos(); f.classList.add("is-erro"); setTimeout(() => f.classList.remove("is-erro"), 500); }
  } finally {
    btns.forEach((b) => { b.disabled = false; });
    f.classList.remove("is-enviando");
  }
}

async function entrar() {
  loading(true);
  try {
    await Store.carregar();
  } catch (e) {
    loading(false);
    mostrarAuth(e.message);
    return;
  }
  loading(false);
  document.body.classList.remove("is-locked");
  ciclo = ciclo || cicloHoje();
  mostrarSync();
  await migrarRegraFatura();
  render();
  apresentacaoSePrimeiraVez();
}

/** Rodapé do menu: onde estão os dados e se há algo esperando internet. */
function mostrarSync() {
  const sync = $("#syncStatus");
  const n = Store.pendentes;
  sync.classList.toggle("is-cloud", Store.modo === "sheets" && !n);
  sync.classList.toggle("is-pendente", n > 0);
  $(".sync__text", sync).textContent = n ? `${n} ${n === 1 ? "alteração esperando" : "alterações esperando"} internet` : Store.modo === "sheets" ? "Planilha Google" : "Neste navegador";
  sync.title = n ? "Sem internet: o que você lançou está guardado neste aparelho e vai para a planilha sozinho quando a conexão voltar." : "";
}
window.addEventListener("cf-fila", mostrarSync);
async function sincronizarAgora() {
  if (!Store.pendentes || !navigator.onLine) return;
  const antes = Store.pendentes;
  await Store.sincronizar();
  if (Store.pendentes < antes) { toast(Store.pendentes ? "Parte das alterações já foi para a planilha." : "Tudo enviado para a planilha ✓"); }
  mostrarSync();
}
window.addEventListener("online", sincronizarAgora);
setInterval(sincronizarAgora, 60 * 1000);

async function sair() {
  await Store.logout();
  mostrarAuth();
}

// Sai sozinho após 30 minutos sem uso
let ultimoUso = Date.now();
["click", "keydown", "touchstart"].forEach((ev) => document.addEventListener(ev, () => { ultimoUso = Date.now(); }, { passive: true }));
setInterval(() => {
  if (!document.body.classList.contains("is-locked") && !Store.lembrando && Date.now() - ultimoUso > 30 * 60 * 1000) {
    sair().then(() => { $("#authMsg").textContent = "Sessão encerrada por inatividade."; });
  }
}, 60 * 1000);
