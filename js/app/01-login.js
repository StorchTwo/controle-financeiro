// Tela de login (modo navegador ou Planilha Google) e saída automática por inatividade.
// Parte do Controle Financeiro — os arquivos de js/app/ são carregados em ordem pelo index.html.
"use strict";

// ==========================================================
// Login
// ==========================================================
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
    $("#authSub").textContent = "Proteja seus dados neste navegador. Você vai usar essa senha para abrir o sistema.";
    form.innerHTML = `
      <label class="f"><span>Senha (mínimo 4 caracteres)</span><input type="password" name="senha" autocomplete="new-password" required /></label>
      <label class="f"><span>Repita a senha</span><input type="password" name="confirma" autocomplete="new-password" required /></label>
      <label class="check"><input type="checkbox" name="lembrar" /><span>Lembrar neste aparelho por 30 dias</span></label>
      <button class="btn btn--primary btn--block">Criar e entrar</button>`;
  } else {
    $("#authTitle").textContent = "Entrar";
    $("#authSub").textContent = local ? "Digite a senha deste navegador." : "Digite a senha da sua planilha.";
    form.innerHTML = `
      <label class="f"><span>Senha</span><input type="password" name="senha" autocomplete="current-password" required /></label>
      ${local ? `<label class="check"><input type="checkbox" name="lembrar" /><span>Lembrar neste aparelho por 30 dias</span></label>` : ""}
      <button class="btn btn--primary btn--block">Entrar</button>
      ${local ? `<button type="button" class="link" id="authEsqueci">Esqueci a senha</button>` : ""}`;
  }
  setTimeout(() => { const i = $("input", form); if (i) i.focus(); }, 50);
}

async function enviarAuth(e) {
  e.preventDefault();
  const f = e.target;
  const senha = f.senha.value;
  const m = $("#authMsg");
  m.textContent = "";
  const btn = $("button.btn", f);
  btn.disabled = true;
  try {
    if (Store.modo === "local") {
      if (!Store.temSenhaLocal()) {
        if (senha.length < 4) throw new Error("Use pelo menos 4 caracteres.");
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
  } finally {
    btn.disabled = false;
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
  const sync = $("#syncStatus");
  sync.classList.toggle("is-cloud", Store.modo === "sheets");
  $(".sync__text", sync).textContent = Store.modo === "sheets" ? "Planilha Google" : "Neste navegador";
  render();
  apresentacaoSePrimeiraVez();
}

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
