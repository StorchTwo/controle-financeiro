/**
 * ==========================================================
 * Controle Financeiro — API em Google Apps Script
 * ==========================================================
 * Cole este arquivo em: Planilha Google → Extensões → Apps Script.
 *
 * 1. Execute a função `configurar` uma vez (menu ▶ Executar).
 *    Ela cria as abas e uma SENHA PROVISÓRIA (veja em "Registro de execução").
 *    Troque-a depois em Ajustes → Trocar senha.
 * 2. Implantar → Nova implantação → Tipo: App da Web
 *      Executar como: Eu
 *      Quem pode acessar: Qualquer pessoa
 * 3. Copie a URL (termina em /exec) e cole no sistema.
 *
 * Esqueceu a senha? Execute `redefinirSenha`.
 * Backup semanal no Drive: execute `instalarBackup` uma vez.
 *
 * Sempre que alterar este código: Implantar → Gerenciar implantações
 * → editar (lápis) → Versão: "Nova versão" → Implantar.
 */

const ABAS = {
  // Novas colunas sempre no FINAL da lista (a planilha existente é atualizada sozinha).
  pessoas:     { nome: 'Pessoas',     colunas: ['id', 'nome', 'telefone', 'grupo', 'morador', 'voce', 'cor', 'ativo', 'ordem', 'criadoEm', 'linkToken'] },
  lancamentos: { nome: 'Lancamentos', colunas: ['id', 'ciclo', 'data', 'descricao', 'valor', 'categoria', 'participantes', 'casa', 'parcelas', 'parcelaInicial', 'forma', 'obs', 'criadoEm', 'cartaoId', 'para'] },
  fixas:       { nome: 'Fixas',       colunas: ['id', 'descricao', 'valor', 'categoria', 'participantes', 'casa', 'inicio', 'fim', 'pulos', 'ativo', 'criadoEm', 'cartaoId', 'reajustes', 'para'] },
  pagamentos:  { nome: 'Pagamentos',  colunas: ['id', 'ciclo', 'pessoaId', 'valor', 'data', 'obs', 'criadoEm'] },
  ciclos:      { nome: 'Ciclos',      colunas: ['id', 'renda', 'obs', 'fechado', 'faturasPagas', 'anoPagos'] },
  metas:       { nome: 'Metas',       colunas: ['id', 'nome', 'alvo', 'prazo', 'inicial', 'cor', 'ativo', 'criadoEm'] },
  aportes:     { nome: 'Aportes',     colunas: ['id', 'metaId', 'mes', 'valor', 'obs', 'criadoEm'] },
  cartoes:     { nome: 'Cartoes',     colunas: ['id', 'nome', 'titular', 'fechamento', 'vencimento', 'cor', 'ativo', 'ordem', 'criadoEm', 'limite', 'tipo', 'saldoMensal'] },
  ajustes:     { nome: 'Ajustes',     colunas: ['id', 'diaFechamento', 'pix', 'rendaPadrao', 'limites', 'regraFatura', 'acompanhar'] },
  linhas:      { nome: 'AnoLinhas',   colunas: ['id', 'tipo', 'nome', 'detalhe', 'cor', 'origem', 'ordem', 'ativo', 'criadoEm', 'valorFixo', 'fixoDesde'] },
  valores:     { nome: 'AnoValores',  colunas: ['id', 'linhaId', 'mes', 'valor'] },
  emprestimos: { nome: 'Emprestimos', colunas: ['id', 'nome', 'pessoaId', 'valor', 'data', 'prevista', 'devolucoes', 'obs', 'criadoEm'] },
  investimentos: { nome: 'Investimentos', colunas: ['id', 'nome', 'tipo', 'instituicao', 'saldo', 'historico', 'atualizadoEm', 'cor', 'ativo', 'obs', 'criadoEm'] },
};

const COLUNAS_NUMERICAS = ['valor', 'parcelas', 'parcelaInicial', 'ordem', 'renda', 'diaFechamento', 'rendaPadrao', 'fechamento', 'vencimento', 'valorFixo', 'alvo', 'inicial', 'limite', 'saldoMensal', 'saldo'];

// Extratos publicados para os links de consulta das pessoas (só leitura, sem login).
// Ficam fora de ABAS: nunca vão no "list" nem no backup.
const ABA_EXTRATOS = { nome: 'Extratos', colunas: ['id', 'pessoaId', 'dados', 'atualizadoEm'] };
const SESSAO_SEGUNDOS = 6 * 60 * 60;
const MAX_TENTATIVAS = 5;
const BLOQUEIO_SEGUNDOS = 15 * 60;
const ITERACOES_HASH = 300;
const PASTA_BACKUP = 'Controle Financeiro - Backups';
const MANTER_BACKUPS = 8;

// ==========================================================
// Funções para executar manualmente no editor
// ==========================================================
function configurar() {
  Object.keys(ABAS).forEach(function (k) { obterAba_(k); });
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('hash')) {
    Logger.log('Já configurado. Para gerar outra senha, execute redefinirSenha.');
    return;
  }
  redefinirSenha();
}

function redefinirSenha() {
  const senha = gerarSenha_();
  definirSenha_(senha);
  Logger.log('SENHA PROVISÓRIA: ' + senha + '  (troque em Ajustes → Trocar senha)');
}

function instalarBackup() {
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === 'backupSemanal'; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(3).create();
  fazerBackup_();
  Logger.log('Backup semanal ativado (segundas, ~3h).');
}

function backupSemanal() { fazerBackup_(); }

// ==========================================================
// API
// ==========================================================
function doGet() {
  return resposta_({ ok: true, data: 'API do Controle Financeiro ativa.' });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const p = req.payload || {};

    if (req.action === 'ping') return resposta_({ ok: true, data: { configurado: !!PropertiesService.getScriptProperties().getProperty('hash') } });
    if (req.action === 'login') return resposta_({ ok: true, data: login_(p.senha) });
    // Link de consulta: devolve SÓ o extrato daquela pessoa, pelo token
    if (req.action === 'extrato') return resposta_({ ok: true, data: lerExtrato_(p.token) });

    if (!validarSessao_(req.sessao)) return resposta_({ ok: false, code: 'AUTH', error: 'Sessão expirada. Entre novamente.' });

    if (req.action === 'logout') {
      CacheService.getScriptCache().remove('ses_' + req.sessao);
      return resposta_({ ok: true });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      switch (req.action) {
        case 'list': {
          const d = {};
          Object.keys(ABAS).forEach(function (k) { d[k] = ler_(k); });
          return resposta_({ ok: true, data: d });
        }
        case 'upsert':
          exigirTabela_(p.tabela);
          if (!p.obj || !p.obj.id) throw new Error('Registro sem id.');
          gravar_(p.tabela, p.obj);
          return resposta_({ ok: true });
        case 'delete':
          exigirTabela_(p.tabela);
          if (!p.id) throw new Error('Registro sem id.');
          apagarOnde_(p.tabela, function (o) { return String(o.id) === String(p.id); });
          return resposta_({ ok: true });
        case 'deleteMany': {
          exigirTabela_(p.tabela);
          const alvo = {};
          (p.ids || []).forEach(function (i) { alvo[String(i)] = true; });
          apagarOnde_(p.tabela, function (o) { return alvo[String(o.id)] === true; });
          return resposta_({ ok: true });
        }
        case 'anexar':
          Object.keys(ABAS).forEach(function (k) { (p[k] || []).forEach(function (o) { if (o && o.id) gravar_(k, o); }); });
          return resposta_({ ok: true });
        case 'replaceAll':
          Object.keys(ABAS).forEach(function (k) { substituir_(k, p[k] || []); });
          return resposta_({ ok: true });
        case 'publicarExtratos':
          publicarExtratos_(p.lista || [], p.remover || []);
          return resposta_({ ok: true });
        case 'trocarSenha':
          trocarSenha_(p.atual, p.nova);
          return resposta_({ ok: true });
        default:
          throw new Error('Ação desconhecida: ' + req.action);
      }
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return resposta_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// ==========================================================
// Senha e sessão
// ==========================================================
function login_(senha) {
  senha = String(senha || '');
  if (!senha) throw new Error('Informe a senha.');
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('hash')) throw new Error('Execute a função "configurar" no Apps Script primeiro.');
  const cache = CacheService.getScriptCache();
  const tentativas = Number(cache.get('tentativas') || 0);
  if (tentativas >= MAX_TENTATIVAS) throw new Error('Muitas tentativas incorretas. Aguarde 15 minutos.');
  if (hash_(senha, props.getProperty('salt')) !== props.getProperty('hash')) {
    cache.put('tentativas', String(tentativas + 1), BLOQUEIO_SEGUNDOS);
    Utilities.sleep(600);
    throw new Error('Senha incorreta.');
  }
  cache.remove('tentativas');
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache.put('ses_' + token, '1', SESSAO_SEGUNDOS);
  return { sessao: token };
}

function validarSessao_(token) {
  if (!token) return false;
  const cache = CacheService.getScriptCache();
  if (!cache.get('ses_' + token)) return false;
  cache.put('ses_' + token, '1', SESSAO_SEGUNDOS); // expiração deslizante
  return true;
}

function trocarSenha_(atual, nova) {
  const props = PropertiesService.getScriptProperties();
  if (hash_(String(atual || ''), props.getProperty('salt')) !== props.getProperty('hash')) throw new Error('Senha atual incorreta.');
  nova = String(nova || '');
  if (!/^\d{6,12}$/.test(nova)) throw new Error('A senha deve ter de 6 a 12 números.');
  if (pinFraco_(nova)) throw new Error('Senha muito fácil (ex.: 123456, 111111).');
  definirSenha_(nova);
}

function definirSenha_(senha) {
  const salt = Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperties({ salt: salt, hash: hash_(senha, salt) });
}

function pinFraco_(s) {
  if (/^(\d)\1+$/.test(s)) return true;
  return '01234567890123456789'.indexOf(s) >= 0 || '98765432109876543210'.indexOf(s) >= 0;
}

function hash_(senha, salt) {
  let h = salt + '|' + senha;
  for (let i = 0; i < ITERACOES_HASH; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  }
  return h;
}

function gerarSenha_() {
  let s;
  do {
    s = '';
    for (let i = 0; i < 8; i++) s += String(Math.floor(Math.random() * 10));
  } while (pinFraco_(s));
  return s;
}

// ==========================================================
// Extratos (links de consulta)
// ==========================================================
function abaExtratos_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(ABA_EXTRATOS.nome);
  if (!aba) {
    aba = ss.insertSheet(ABA_EXTRATOS.nome);
    aba.getRange(1, 1, 1, ABA_EXTRATOS.colunas.length).setValues([ABA_EXTRATOS.colunas]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.getRange(1, 1, aba.getMaxRows(), ABA_EXTRATOS.colunas.length).setNumberFormat('@');
  }
  return aba;
}

function publicarExtratos_(lista, remover) {
  const aba = abaExtratos_();
  const n = ABA_EXTRATOS.colunas.length;
  const ultima = aba.getLastRow();
  const linhas = ultima >= 2 ? aba.getRange(2, 1, ultima - 1, n).getValues() : [];
  const fora = {};
  remover.forEach(function (t) { fora[String(t)] = true; });
  const porId = {};
  linhas.forEach(function (l) { if (l[0] !== '' && !fora[String(l[0])]) porId[String(l[0])] = l; });
  const agora = new Date().toISOString();
  lista.forEach(function (e) {
    const id = String(e.id || '');
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return;
    const dados = String(e.dados || '');
    if (dados.length > 45000) throw new Error('Extrato muito grande.');
    porId[id] = [id, String(e.pessoaId || ''), dados, agora];
  });
  const novas = Object.keys(porId).map(function (k) { return porId[k]; });
  if (ultima >= 2) aba.getRange(2, 1, ultima - 1, n).clearContent();
  if (novas.length) aba.getRange(2, 1, novas.length, n).setNumberFormat('@').setValues(novas);
}

function lerExtrato_(token) {
  token = String(token || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) throw new Error('Link inválido.');
  const aba = abaExtratos_();
  const ultima = aba.getLastRow();
  if (ultima >= 2) {
    const linhas = aba.getRange(2, 1, ultima - 1, ABA_EXTRATOS.colunas.length).getValues();
    for (let i = 0; i < linhas.length; i++) {
      if (String(linhas[i][0]) === token) return { dados: JSON.parse(linhas[i][2]), atualizadoEm: String(linhas[i][3]) };
    }
  }
  Utilities.sleep(400);
  throw new Error('Este link foi desativado ou não existe. Peça um novo link.');
}

// ==========================================================
// Backup
// ==========================================================
function fazerBackup_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pastas = DriveApp.getFoldersByName(PASTA_BACKUP);
  const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_BACKUP);
  const nome = 'Backup ' + ss.getName() + ' ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH-mm');
  DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta);
  const arquivos = [];
  const it = pasta.getFiles();
  while (it.hasNext()) arquivos.push(it.next());
  arquivos.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  arquivos.slice(MANTER_BACKUPS).forEach(function (f) { f.setTrashed(true); });
}

// ==========================================================
// Planilha
// ==========================================================
function resposta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function exigirTabela_(t) {
  if (!ABAS[t]) throw new Error('Tabela inválida.');
}

function obterAba_(chave) {
  const def = ABAS[chave];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(def.nome);
  if (!aba) {
    aba = ss.insertSheet(def.nome);
    aba.getRange(1, 1, 1, def.colunas.length).setValues([def.colunas]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.getRange(1, 1, aba.getMaxRows(), def.colunas.length).setNumberFormat('@');
  } else if (aba.getLastColumn() < def.colunas.length) {
    const inicio = aba.getLastColumn() + 1;
    const novas = def.colunas.slice(inicio - 1);
    if (aba.getMaxColumns() < def.colunas.length) aba.insertColumnsAfter(aba.getMaxColumns(), def.colunas.length - aba.getMaxColumns());
    aba.getRange(1, inicio, 1, novas.length).setValues([novas]).setFontWeight('bold');
    aba.getRange(1, inicio, aba.getMaxRows(), novas.length).setNumberFormat('@');
  }
  return aba;
}

function valorParaJson_(col, v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (v === '' || v === null) return COLUNAS_NUMERICAS.indexOf(col) >= 0 ? null : '';
  if (COLUNAS_NUMERICAS.indexOf(col) >= 0) {
    const n = Number(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
  }
  return String(v);
}

function ler_(chave) {
  const def = ABAS[chave];
  const aba = obterAba_(chave);
  const ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, def.colunas.length).getValues()
    .filter(function (l) { return l[0] !== ''; })
    .map(function (l) {
      const o = {};
      def.colunas.forEach(function (c, i) { o[c] = valorParaJson_(c, l[i]); });
      return o;
    });
}

function linha_(def, obj) {
  return def.colunas.map(function (c) {
    const v = obj[c];
    return v === null || v === undefined ? '' : String(v);
  });
}

function gravar_(chave, obj) {
  const def = ABAS[chave];
  const aba = obterAba_(chave);
  const ultima = aba.getLastRow();
  const linha = linha_(def, obj);
  if (ultima >= 2) {
    const ids = aba.getRange(2, 1, ultima - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(obj.id)) {
        aba.getRange(i + 2, 1, 1, linha.length).setValues([linha]);
        return;
      }
    }
  }
  aba.getRange(ultima + 1, 1, 1, linha.length).setNumberFormat('@').setValues([linha]);
}

function apagarOnde_(chave, condicao) {
  const def = ABAS[chave];
  const aba = obterAba_(chave);
  const ultima = aba.getLastRow();
  if (ultima < 2) return;
  const valores = aba.getRange(2, 1, ultima - 1, def.colunas.length).getValues();
  for (let i = valores.length - 1; i >= 0; i--) {
    const o = {};
    def.colunas.forEach(function (c, j) { o[c] = valores[i][j]; });
    if (condicao(o)) aba.deleteRow(i + 2);
  }
}

function substituir_(chave, lista) {
  const def = ABAS[chave];
  const aba = obterAba_(chave);
  const ultima = aba.getLastRow();
  if (ultima >= 2) aba.getRange(2, 1, ultima - 1, def.colunas.length).clearContent();
  if (!lista.length) return;
  const linhas = lista.map(function (o) { return linha_(def, o); });
  aba.getRange(2, 1, linhas.length, def.colunas.length).setNumberFormat('@').setValues(linhas);
}
