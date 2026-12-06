// ==========================================================
// Store — dados e autenticação do Controle Financeiro.
// Modo "local":  dados no navegador (localStorage), protegidos por senha local.
// Modo "sheets": dados na Planilha Google via Apps Script, com senha validada
//                no servidor. Nada fica salvo no navegador além da sessão
//                (e, sem internet, a fila do que ainda não chegou na planilha).
// ==========================================================

const Store = (() => {
  const KEY_DATA = "cf_dados_v1";
  const KEY_CFG = "cf_config_v1";
  const KEY_SESSAO = "cf_sessao_v1";       // sessionStorage
  const KEY_SENHA_LOCAL = "cf_senha_local_v1";
  const KEY_LOCAL_OK = "cf_local_ok_v1";   // sessionStorage
  const KEY_LEMBRAR = "cf_lembrar_ate_v1"; // localStorage: "lembrar neste aparelho" (só modo navegador)

  // Cole aqui a URL do App da Web (termina em /exec) para que todo aparelho abra direto no login.
  const URL_PADRAO = "https://script.google.com/macros/s/AKfycbwRrCwmYX_NqoCacdiCWBjnHTD039aQ9YCmYZZZdii9QJHssioqu5ChEQIWgTQvYNQ/exec";

  const TABELAS = ["pessoas", "lancamentos", "fixas", "pagamentos", "ciclos", "ajustes", "linhas", "valores", "cartoes", "metas", "aportes", "emprestimos", "investimentos"];
  const vazio = () => ({ pessoas: [], lancamentos: [], fixas: [], pagamentos: [], ciclos: [], ajustes: [], linhas: [], valores: [], cartoes: [], metas: [], aportes: [], emprestimos: [], investimentos: [] });

  let data = vazio();
  let cfg = { modo: URL_PADRAO ? "sheets" : "local", url: URL_PADRAO };
  let sessao = null; // { sessao: token }

  // ---------- utilidades ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const agora = () => new Date().toISOString();
  const num = (v) => (v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
  const bool = (v, padrao = false) => (v === undefined || v === null || v === "" ? padrao : v === true || v === "true" || v === "TRUE");
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const int = (v, padrao) => { const n = parseInt(v, 10); return isNaN(n) ? padrao : n; };

  const NORM = {
    pessoas: (p) => ({
      id: str(p.id),
      nome: str(p.nome).trim(),
      telefone: str(p.telefone),
      grupo: p.grupo === "outros" ? "outros" : "casa", // casa = coluna própria no fechamento; outros = coluna "Outros"
      morador: bool(p.morador),                          // entra na divisão das contas da casa
      voce: bool(p.voce),                                // o dono do cartão / do sistema
      cor: str(p.cor) || "azul",
      ativo: bool(p.ativo, true),
      ordem: int(p.ordem, 99),
      linkToken: str(p.linkToken),             // link de consulta (só leitura) do extrato da pessoa
      criadoEm: p.criadoEm || agora(),
    }),
    lancamentos: (l) => ({
      id: str(l.id),
      ciclo: str(l.ciclo).slice(0, 7),         // AAAA-MM = mês do fechamento
      data: str(l.data).slice(0, 10),
      descricao: str(l.descricao).trim(),
      valor: num(l.valor) || 0,                 // valor de UMA parcela (negativo = crédito/desconto)
      categoria: str(l.categoria) || "outros",
      participantes: str(l.participantes),      // ids separados por vírgula (divisão em partes iguais)
      casa: bool(l.casa),                       // aparece em "Contas da casa"
      parcelas: Math.max(1, int(l.parcelas, 1)),
      parcelaInicial: Math.max(1, int(l.parcelaInicial, 1)),
      forma: str(l.forma),
      obs: str(l.obs),
      cartaoId: str(l.cartaoId),                // "" = sem cartão (Pix, dinheiro, débito)
      criadoEm: l.criadoEm || agora(),
      para: str(l.para).trim(),                 // gasto de quem acompanho (ex.: "Thomas Issac")
    }),
    fixas: (f) => ({
      id: str(f.id),
      descricao: str(f.descricao).trim(),
      valor: num(f.valor) || 0,
      categoria: str(f.categoria) || "assinaturas",
      participantes: str(f.participantes),
      casa: bool(f.casa),
      inicio: str(f.inicio).slice(0, 7),
      fim: str(f.fim).slice(0, 7),
      pulos: str(f.pulos),                      // ciclos em que não entra, separados por vírgula
      ativo: bool(f.ativo, true),
      cartaoId: str(f.cartaoId),
      reajustes: str(f.reajustes),              // novos valores: "AAAA-MM:valor,…" (vale daquele mês em diante)
      criadoEm: f.criadoEm || agora(),
      para: str(f.para).trim(),
    }),
    pagamentos: (g) => ({
      id: str(g.id),
      ciclo: str(g.ciclo).slice(0, 7),
      pessoaId: str(g.pessoaId),
      valor: num(g.valor) || 0,
      data: str(g.data).slice(0, 10),
      obs: str(g.obs),
      criadoEm: g.criadoEm || agora(),
    }),
    ciclos: (c) => ({
      id: str(c.id).slice(0, 7),
      renda: num(c.renda),
      obs: str(c.obs),
      fechado: bool(c.fechado),
      faturasPagas: str(c.faturasPagas),        // ids dos cartões com a fatura do mês já paga
      anoPagos: str(c.anoPagos),                // ids das linhas do Ano (fixas/variáveis) já pagas no mês
    }),
    // Dinheiro emprestado a alguém e o que já voltou
    emprestimos: (e) => ({
      id: str(e.id),
      nome: str(e.nome).trim(),                 // para quem emprestei
      pessoaId: str(e.pessoaId),                // se for uma pessoa cadastrada (WhatsApp)
      valor: Math.abs(num(e.valor) || 0),
      data: str(e.data).slice(0, 10),
      prevista: str(e.prevista).slice(0, 10),   // quando deve devolver (opcional)
      devolucoes: str(e.devolucoes),            // "AAAA-MM-DD:valor,…"
      obs: str(e.obs),
      criadoEm: e.criadoEm || agora(),
    }),
    // Patrimônio: contas, investimentos, FGTS…
    investimentos: (i) => ({
      id: str(i.id),
      nome: str(i.nome).trim(),
      tipo: ["conta", "poupanca", "investimento", "fgts", "reserva", "outro"].includes(i.tipo) ? i.tipo : "investimento",
      instituicao: str(i.instituicao).trim(),
      saldo: num(i.saldo) || 0,
      historico: str(i.historico),              // saldo de cada mês: "AAAA-MM:valor,…"
      atualizadoEm: str(i.atualizadoEm).slice(0, 10),
      cor: /^#[0-9a-f]{6}$/i.test(str(i.cor)) ? str(i.cor) : "#0f766e",
      ativo: bool(i.ativo, true),
      obs: str(i.obs),
      criadoEm: i.criadoEm || agora(),
    }),
    // Metas de economia (reserva, viagem…) e o que foi guardado em cada mês
    metas: (m) => ({
      id: str(m.id),
      nome: str(m.nome).trim(),
      alvo: num(m.alvo) || 0,
      prazo: str(m.prazo).slice(0, 7),          // AAAA-MM (opcional)
      inicial: num(m.inicial) || 0,             // quanto já tinha guardado ao criar
      cor: /^#[0-9a-f]{6}$/i.test(str(m.cor)) ? str(m.cor) : "#15803d",
      ativo: bool(m.ativo, true),
      criadoEm: m.criadoEm || agora(),
    }),
    aportes: (a) => ({
      id: str(a.id),
      metaId: str(a.metaId),
      mes: str(a.mes).slice(0, 7),
      valor: num(a.valor) || 0,                 // negativo = retirada
      obs: str(a.obs),
      criadoEm: a.criadoEm || agora(),
    }),
    // Cartões de crédito: cada um com seu dia de fechamento e de vencimento
    cartoes: (c) => ({
      id: str(c.id),
      nome: str(c.nome).trim(),
      titular: str(c.titular).trim(),
      fechamento: Math.min(31, Math.max(1, int(c.fechamento, 10))),
      vencimento: Math.min(31, Math.max(1, int(c.vencimento, 17))),
      cor: /^#[0-9a-f]{6}$/i.test(str(c.cor)) ? str(c.cor) : "#1d4ed8",
      ativo: bool(c.ativo, true),
      ordem: int(c.ordem, 99),
      criadoEm: c.criadoEm || agora(),
      limite: num(c.limite),                    // limite do cartão de crédito
      tipo: c.tipo === "beneficio" ? "beneficio" : "credito", // benefício = vale-alimentação/refeição (Sodexo…)
      saldoMensal: num(c.saldoMensal),          // benefício: quanto a empresa credita por mês
    }),
    ajustes: (a) => ({
      id: "geral",
      diaFechamento: Math.min(28, Math.max(1, int(a.diaFechamento, 10))),
      pix: str(a.pix),
      rendaPadrao: num(a.rendaPadrao),
      limites: str(a.limites),                 // "mercado:900,alimentacao:400"
      regraFatura: str(a.regraFatura),         // "vencimento" = gastos do cartão contam no mês em que a fatura vence
      acompanhar: str(a.acompanhar),           // nomes acompanhados (ex.: "Thomas Issac"); "-" = nenhum
    }),
    // Controle anual: cada linha da planilha (Salário, Aluguel, Nubank…)
    linhas: (l) => ({
      id: str(l.id),
      tipo: ["receita", "fixa", "variavel"].includes(l.tipo) ? l.tipo : "variavel",
      nome: str(l.nome).trim(),
      detalhe: str(l.detalhe),                 // ex.: "fecha 05 · vence 12"
      cor: /^#[0-9a-f]{6}$/i.test(str(l.cor)) ? str(l.cor) : "",
      origem: str(l.origem),                   // "" manual | "fech-total" | "fech-minha" | "pag:<pessoaId>" | "cartao:<id>"
      valorFixo: num(l.valorFixo),             // repete todo mês (ex.: salário), a partir de fixoDesde
      fixoDesde: str(l.fixoDesde).slice(0, 7),
      ordem: int(l.ordem, 99),
      ativo: bool(l.ativo, true),
      criadoEm: l.criadoEm || agora(),
    }),
    // Valor de uma linha num mês. id = "<linhaId>_<AAAA-MM>"
    valores: (v) => ({
      id: str(v.id),
      linhaId: str(v.linhaId),
      mes: str(v.mes).slice(0, 7),
      valor: num(v.valor) || 0,
    }),
  };

  function normalizar(d) {
    const n = vazio();
    TABELAS.forEach((t) => { n[t] = (d[t] || []).filter((o) => o && o.id).map(NORM[t]); });
    return n;
  }

  const nuvem = () => cfg.modo === "sheets";

  function salvarCache() {
    if (!nuvem()) localStorage.setItem(KEY_DATA, JSON.stringify(data));
  }
  function lerCacheLocal() {
    try { return normalizar(JSON.parse(localStorage.getItem(KEY_DATA)) || {}); } catch { return vazio(); }
  }

  // ---------- Google Apps Script ----------
  class ErroAuth extends Error { constructor(msg) { super(msg); this.code = "AUTH"; } }
  class ErroRede extends Error { constructor(msg) { super(msg); this.code = "REDE"; } }

  // ---------- Fila offline (modo planilha) ----------
  // Sem internet, o que você salva/exclui fica numa fila neste aparelho e é enviado
  // sozinho quando a conexão volta. A fila é apagada assim que tudo chega na planilha.
  const KEY_FILA = "cf_fila_v1";
  const lerFila = () => { try { return JSON.parse(localStorage.getItem(KEY_FILA)) || []; } catch { return []; } };
  const gravarFila = (f) => { if (f.length) localStorage.setItem(KEY_FILA, JSON.stringify(f)); else localStorage.removeItem(KEY_FILA); avisarFila(); };
  const avisarFila = () => window.dispatchEvent(new CustomEvent("cf-fila", { detail: lerFila().length }));
  function enfileirar(action, payload) { const f = lerFila(); f.push({ action, payload }); gravarFila(f); }
  /** Reaplica nos dados carregados o que ainda está na fila (para não "sumir" ao recarregar). */
  function aplicarFila() {
    for (const { action, payload: p } of lerFila()) {
      if (!data[p.tabela]) continue;
      if (action === "upsert") { const i = data[p.tabela].findIndex((x) => x.id === p.obj.id); if (i >= 0) data[p.tabela][i] = p.obj; else data[p.tabela].push(p.obj); }
      else if (action === "delete") data[p.tabela] = data[p.tabela].filter((o) => o.id !== p.id);
      else if (action === "deleteMany") { const s = new Set(p.ids); data[p.tabela] = data[p.tabela].filter((o) => !s.has(o.id)); }
    }
  }
  let enviando = false;
  async function enviarFila() {
    if (enviando || !nuvem() || !sessao) return 0;
    enviando = true;
    let n = 0;
    try {
      let f = lerFila();
      while (f.length) {
        await api(f[0].action, f[0].payload);
        f = lerFila().slice(1);
        gravarFila(f);
        n++;
      }
    } catch { /* continua na fila; tenta de novo depois */ } finally { enviando = false; }
    return n;
  }
  /** Grava na planilha; sem internet, guarda na fila e segue. */
  async function gravarNuvem(action, payload) {
    if (lerFila().length) { enfileirar(action, payload); enviarFila(); return; } // mantém a ordem
    try { await api(action, payload); } catch (e) { if (e.code !== "REDE") throw e; enfileirar(action, payload); }
  }

  async function api(action, payload, url = cfg.url) {
    if (!url) throw new Error("Endereço da planilha não configurado.");
    let res;
    try {
      // text/plain evita a verificação CORS (preflight), que o Apps Script não suporta.
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ sessao: sessao ? sessao.sessao : null, action, payload }),
        redirect: "follow",
      });
    } catch {
      throw new ErroRede("Sem conexão com a planilha. Verifique a internet.");
    }
    if (!res.ok) throw new Error(`Falha de comunicação (${res.status}).`);
    let json;
    try { json = await res.json(); } catch {
      throw new Error("Resposta inválida. Confira se a URL termina em /exec e se a implantação está com acesso para 'Qualquer pessoa'.");
    }
    if (!json.ok) {
      if (json.code === "AUTH") { limparSessao(); throw new ErroAuth(json.error || "Sessão expirada. Entre novamente."); }
      throw new Error(json.error || "Erro no servidor.");
    }
    return json.data;
  }

  function limparSessao() { sessao = null; sessionStorage.removeItem(KEY_SESSAO); }

  // ---------- Senha local (PBKDF2) ----------
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  async function pbkdf2(senha, saltB64, iter) {
    if (!(window.crypto && crypto.subtle)) {
      throw new Error("Este navegador não permite criptografia neste endereço. Abra pelo Live Server (localhost) ou por HTTPS.");
    }
    const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
    const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, chave, 256);
    return b64(bits);
  }

  // ---------- API pública ----------
  return {
    uid,
    ErroAuth,
    TABELAS,
    get config() { return { ...cfg }; },
    get modo() { return cfg.modo; },
    get dados() { return data; },
    get ajustes() { return data.ajustes[0] || NORM.ajustes({ id: "geral" }); },

    carregarConfig() {
      try {
        const salvo = JSON.parse(localStorage.getItem(KEY_CFG));
        if (salvo) cfg = { modo: salvo.modo === "sheets" ? "sheets" : "local", url: salvo.url || URL_PADRAO };
      } catch { /* mantém padrão */ }
      try { sessao = JSON.parse(sessionStorage.getItem(KEY_SESSAO)); } catch { sessao = null; }
      return this.config;
    },

    salvarConfig(novo) {
      const mudou = (novo.modo && novo.modo !== cfg.modo) || (novo.url !== undefined && novo.url !== cfg.url);
      cfg = { ...cfg, ...novo };
      localStorage.setItem(KEY_CFG, JSON.stringify({ modo: cfg.modo, url: cfg.url }));
      if (mudou) { limparSessao(); sessionStorage.removeItem(KEY_LOCAL_OK); data = vazio(); }
    },

    // ======== Autenticação ========
    autenticado() {
      if (nuvem()) return !!(sessao && sessao.sessao);
      if (!this.temSenhaLocal()) return false;
      if (sessionStorage.getItem(KEY_LOCAL_OK) === "1") return true;
      if (Number(localStorage.getItem(KEY_LEMBRAR) || 0) > Date.now()) { sessionStorage.setItem(KEY_LOCAL_OK, "1"); return true; }
      return false;
    },
    /** Modo navegador: não pede a senha neste aparelho por N dias. */
    lembrar(dias) {
      if (dias) localStorage.setItem(KEY_LEMBRAR, String(Date.now() + dias * 86400000));
      else localStorage.removeItem(KEY_LEMBRAR);
    },
    get lembrando() { return !nuvem() && Number(localStorage.getItem(KEY_LEMBRAR) || 0) > Date.now(); },
    async login(senha) {
      const r = await api("login", { senha });
      sessao = { sessao: r.sessao };
      sessionStorage.setItem(KEY_SESSAO, JSON.stringify(sessao));
    },
    async logout() {
      if (nuvem() && sessao) { try { await api("logout"); } catch { /* já expirou */ } }
      limparSessao();
      sessionStorage.removeItem(KEY_LOCAL_OK);
      localStorage.removeItem(KEY_LEMBRAR);
      data = vazio();
    },
    async trocarSenha(atual, nova) {
      if (nuvem()) return api("trocarSenha", { atual, nova });
      if (!(await this.conferirSenhaLocal(atual))) throw new Error("Senha atual incorreta.");
      await this.criarSenhaLocal(nova);
    },
    temSenhaLocal() { return !!localStorage.getItem(KEY_SENHA_LOCAL); },
    async criarSenhaLocal(senha) {
      const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
      const iter = 150000;
      const hash = await pbkdf2(senha, salt, iter);
      localStorage.setItem(KEY_SENHA_LOCAL, JSON.stringify({ salt, iter, hash }));
      sessionStorage.setItem(KEY_LOCAL_OK, "1");
    },
    async conferirSenhaLocal(senha) {
      const s = JSON.parse(localStorage.getItem(KEY_SENHA_LOCAL) || "null");
      if (!s) return false;
      return (await pbkdf2(senha, s.salt, s.iter)) === s.hash;
    },
    async entrarLocal(senha) {
      if (!(await this.conferirSenhaLocal(senha))) throw new Error("Senha incorreta.");
      sessionStorage.setItem(KEY_LOCAL_OK, "1");
    },
    apagarTudoLocal() {
      localStorage.removeItem(KEY_SENHA_LOCAL);
      localStorage.removeItem(KEY_DATA);
      localStorage.removeItem(KEY_LEMBRAR);
      sessionStorage.removeItem(KEY_LOCAL_OK);
      data = vazio();
    },
    dadosLocaisSalvos() { return lerCacheLocal(); },

    // ======== Dados ========
    async carregar() {
      if (nuvem()) await enviarFila();
      data = nuvem() ? normalizar(await api("list")) : lerCacheLocal();
      if (nuvem()) aplicarFila();
    },
    /** Quantas alterações estão esperando internet para ir à planilha. */
    get pendentes() { return nuvem() ? lerFila().length : 0; },
    sincronizar: () => enviarFila(),

    get(tabela, id) { return data[tabela].find((o) => o.id === id) || null; },

    async salvar(tabela, entrada) {
      const existente = entrada.id ? this.get(tabela, entrada.id) : null;
      const o = NORM[tabela]({ ...existente, ...entrada, id: entrada.id || uid(), criadoEm: existente ? existente.criadoEm : agora() });
      if (nuvem()) await gravarNuvem("upsert", { tabela, obj: o });
      const i = data[tabela].findIndex((x) => x.id === o.id);
      if (i >= 0) data[tabela][i] = o; else data[tabela].push(o);
      salvarCache();
      return o;
    },

    async excluir(tabela, id) {
      if (nuvem()) await gravarNuvem("delete", { tabela, id });
      data[tabela] = data[tabela].filter((o) => o.id !== id);
      salvarCache();
    },

    async excluirVarios(tabela, lista) {
      if (!lista.length) return;
      if (nuvem()) await gravarNuvem("deleteMany", { tabela, ids: lista });
      const set = new Set(lista);
      data[tabela] = data[tabela].filter((o) => !set.has(o.id));
      salvarCache();
    },

    /** Grava vários registros de uma vez (exemplo da planilha, importação). Não apaga nada. */
    async anexar(novo) {
      const n = normalizar(novo);
      if (nuvem()) await api("anexar", n);
      TABELAS.forEach((t) => {
        n[t].forEach((o) => {
          const i = data[t].findIndex((x) => x.id === o.id);
          if (i >= 0) data[t][i] = o; else data[t].push(o);
        });
      });
      salvarCache();
    },

    /** Substitui todos os dados (restaurar backup). */
    async substituirTudo(novo) {
      const n = normalizar(novo);
      if (nuvem()) await api("replaceAll", n);
      data = n;
      salvarCache();
    },

    exportar() { return JSON.parse(JSON.stringify(data)); },

    // ======== Links de consulta (modo planilha) ========
    get nuvem() { return nuvem(); },
    get urlApi() { return cfg.url; },
    /** Publica os extratos (token → dados) para os links das pessoas; remove os tokens desativados. */
    publicarExtratos(lista, remover = []) { return api("publicarExtratos", { lista, remover }); },
    /** Página pública: lê um extrato pelo token (não precisa de login). */
    async lerExtrato(url, token) {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "extrato", payload: { token } }), redirect: "follow" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Link inválido.");
      return json.data;
    },
  };
})();
