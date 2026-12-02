// ==========================================================
// Testes do Controle Financeiro — roda tudo num Chrome sem janela.
//   node testes/rodar.mjs            → todos os cenários
//   node testes/rodar.mjs metas ir   → só os cenários com esses nomes
// Prints das telas ficam em testes/prints/.
// ==========================================================
import { iniciar, confere, contem, resultado } from "./ferramentas.mjs";

const CENARIOS = {
  // ------------------------------------------------------------------
  async fechamento(t) {
    await t.entrarDoZero();
    await t.exemplos();
    await t.ir("#/fechamento?c=2026-12");
    const totais = await t.ev(`Object.fromEntries([...document.querySelectorAll('.pcard')].map(c=>[c.querySelector('.pcard__head b').textContent, c.querySelector('.pcard__total').textContent]))`);
    confere("Bruno paga R$ 870,67 (casa ÷3 + carrinho ÷2 + pizza ÷2 + streaming − crédito)", totais.Bruno, "R$ 870,67");
    confere("Carla paga só a parte da casa: R$ 680,00", totais.Carla, "R$ 680,00");
    confere("Dora paga só a luz: R$ 300,00", totais.Dora, "R$ 300,00");
    confere("Outros somam R$ 2.030,00", totais.Outros, "R$ 2.030,00");
    confere("Soma das pessoas = total do mês", await t.ev(`(()=>{const R=resumo('2026-12'); return Math.abs(R.lista.reduce((s,r)=>s+r.total,0)-R.total)<0.02;})()`), true);
    confere("Total da casa R$ 2.340,00", await t.ev(`[...document.querySelectorAll('tfoot td')].map(td=>td.innerText).find(x=>/2\\.340/.test(x))||''`), contem("2.340,00"));
    await t.shot("fechamento");
    await t.ir("#/fechamento?c=2027-01");
    confere("Janeiro: parcelas e fixas continuam (Bruno R$ 540,00)", await t.ev(`[...document.querySelectorAll('.pcard')].find(c=>/Bruno/.test(c.innerText)).querySelector('.pcard__total').textContent`), "R$ 540,00");
  },

  // ------------------------------------------------------------------
  async ano(t) {
    await t.entrarDoZero();
    await t.exemplos({ fechamento: false, ano: true });
    const somaTipo = (tipo) => t.ev(`(()=>{const ids=new Set(Store.dados.linhas.filter(l=>l.tipo==='${tipo}').map(l=>l.id)); return Math.round(Store.dados.valores.filter(v=>ids.has(v.linhaId)&&v.mes.startsWith('2026')).reduce((s,v)=>s+v.valor,0)*100)/100;})()`);
    const ler = (k) => t.ev(`(document.querySelector('[data-t="${k}"]')||{}).textContent`);
    const brl = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const R = await somaTipo("receita"), F = await somaTipo("fixa"), V = await somaTipo("variavel");
    confere("Total de receitas confere com os valores", await ler("s:receita:ano"), brl(R));
    confere("Total de fixas confere", await ler("s:fixa:ano"), brl(F));
    confere("Total de variáveis confere", await ler("s:variavel:ano"), brl(V));
    confere("Balanço = receitas − fixas − variáveis", await ler("b:ano"), brl(Math.round((R - F - V) * 100) / 100));
    confere("Acumulado de dezembro = balanço do ano", await ler("a:11"), await ler("b:ano"));
    // digitar numa célula
    await t.ev(`(()=>{const id=Store.dados.linhas.find(l=>l.nome==='Dentista').id; const i=document.querySelector('.cel[data-l="'+id+'"][data-m="2026-03"]'); i.value='200'; i.dispatchEvent(new Event('change'));})()`);
    await new Promise((r) => setTimeout(r, 500));
    confere("Digitar Dentista em março muda o total de fixas de março (+200)", await ler("s:fixa:2"), brl(900 + 120 + 30 + 240 + 540 + 400 + 200));
    // colar do Excel
    await t.ev(`(()=>{const id=Store.dados.linhas.find(l=>l.nome==='Digio (Bruno)').id; const i=document.querySelector('.cel[data-l="'+id+'"][data-m="2026-01"]'); const dt=new DataTransfer(); const T=String.fromCharCode(9), N=String.fromCharCode(10); dt.setData('text','R$ 10,00'+T+'20,00'+N+'30,00'+T+'40,00'+N); i.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()`);
    await new Promise((r) => setTimeout(r, 800));
    confere("Colar 2×2 do Excel preenche 4 células", await t.ev(`['Digio (Bruno)','C6 Bank (Bruno)'].map(n=>Store.dados.linhas.find(l=>l.nome===n).id).flatMap(id=>['2026-01','2026-02'].map(m=>(Store.get('valores',id+'_'+m)||{}).valor)).join(',')`), "10,20,30,40");
    // Ano espelha os cartões de Ajustes
    await t.ev(`(async()=>{
      const k=Store.dados.cartoes.find(k=>k.nome==='Nubank'); await Store.salvar('cartoes',{...k,nome:'Nubank Roxo'});
      await Store.salvar('linhas',{tipo:'variavel',nome:'Cartão Velho',detalhe:'fecha 01 · vence 13',origem:'',cor:'',ativo:true,ordem:99});
      await Store.salvar('linhas',{tipo:'variavel',nome:'Sodexo',detalhe:'',origem:'',cor:'',ativo:true,ordem:98});
      await Store.salvar('cartoes',{nome:'Sodexo',titular:'Vale',fechamento:1,vencimento:5,cor:'#22c55e',ativo:true,ordem:50});
    })()`);
    await t.ir("#/ajustes", 300);
    await t.ir("#/ano?a=2026", 1200);
    const nomesVar = () => t.ev(`[...document.querySelectorAll('.sec--variavel .pl-linha span')].map(s=>s.innerText.replace(/\\s+/g,' ')).join('|')`);
    confere("Cartão renomeado em Ajustes muda o nome no Ano (com os dias iguais aos de Ajustes)", await nomesVar(), (v) => v.startsWith("Nubank Roxo fecha dia 5 · vence dia 12|"));
    confere("Cartão novo entra no Ano e aproveita a linha antiga de mesmo nome", await t.ev(`Store.dados.linhas.filter(l=>/^Sodexo/.test(l.nome)&&l.ativo).map(l=>l.nome+'|'+l.origem.startsWith('cartao:')).join(',')`), "Sodexo (Vale)|true");
    confere("Linha de cartão que não existe mais (e vazia) sai do Ano", await nomesVar(), (v) => !v.includes("Cartão Velho"));
    confere("Linhas de cartão na mesma ordem de Ajustes", await t.ev(`(()=>{const ns=[...document.querySelectorAll('.sec--variavel .pl-linha span')].map(s=>s.firstChild.textContent.trim()); const ks=cartoesAtivos().map(nomeCartao); return JSON.stringify(ns.slice(0,ks.length))===JSON.stringify(ks);})()`), true);
    // receita que se repete
    const sal = await t.ev(`Store.dados.linhas.find(l=>l.nome==='Salário').id`);
    await t.clicar(`[data-action=editar-linha][data-id="${sal}"]`, 300);
    await t.ev(`(()=>{const f=document.querySelector('#formLinha'); f.valorFixo.value='3500'; f.fixoDesde.value='2026-12'; f.requestSubmit();})()`);
    await new Promise((r) => setTimeout(r, 800));
    confere("Salário fixo aparece em dezembro (vazio) em itálico", await t.ev(`(()=>{const i=document.querySelector('.cel[data-l="${sal}"][data-m="2026-12"]'); return i.value+'|'+i.classList.contains('cel--fixo');})()`), "3.500,00|true");
    // copiar mês
    await t.ir("#/ano?a=2027", 500);
    await t.clicar(`[data-action=copiar-mes][data-i="0"]`, 300);
    confere("Copiar dezembro para janeiro oferece células vazias", await t.texto("#confirmText"), contem("células vazias de janeiro"));
    await t.clicar("#confirmOk", 800);
    confere("Janeiro/27 recebeu o aluguel de dezembro", await t.ev(`(()=>{const id=Store.dados.linhas.find(l=>l.nome==='Aluguel').id; return (Store.get('valores',id+'_2027-01')||{}).valor;})()`), 900);
    confere("Gráfico do acumulado aparece", await t.ev(`!!document.querySelector('#graficoAcum .chart--linha')`), true);
    await t.shot("ano");
    // celular: um mês por vez
    await t.tela(390, 844, true);
    await t.ir("#/ano?a=2026&celular=1", 800);
    confere("No celular, Ano mostra um mês por vez (sem a tabela larga)", await t.ev(`!!document.querySelector('.mes-nav') && !document.querySelector('table.planilha')`), true);
    await t.shot("ano-celular");
  },

  // ------------------------------------------------------------------
  async cartoes(t) {
    await t.entrarDoZero();
    await t.exemplos({ ano: true });
    confere("Exemplo do ano cria 9 cartões", await t.ev(`Store.dados.cartoes.length`), 9);
    const nub = await t.ev(`Store.dados.cartoes.find(k=>k.nome==='Nubank').id`);
    await t.ir("#/fechamento?c=2026-12");
    await t.clicar(".menu__add", 300);
    await t.ev(`(()=>{const f=document.querySelector('#formLanc'); f.descricao.value='Farmácia Raia'; f.descricao.dispatchEvent(new Event('change')); f.valor.value='90,00'; f.cartaoId.value='${nub}'; f.data.value='2026-12-06'; f.data.dispatchEvent(new Event('change')); f.parcelas.value='3'; f.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    confere("Categoria adivinhada: Saúde", await t.ev(`document.querySelector('#formLanc').categoria.value`), "saude");
    confere("Compra dia 06 no Nubank (fecha dia 5) vai para a fatura de janeiro", await t.ev(`document.querySelector('#formLanc').ciclo.value`), "2027-01");
    await t.shot("form-gasto");
    await t.ev(`document.querySelector('#formLanc').requestSubmit()`);
    await new Promise((r) => setTimeout(r, 700));
    await t.ir("#/ano?a=2027", 700);
    confere("Linha do Nubank no Ano se preenche sozinha (jan, fev, mar)", await t.ev(`[...document.querySelectorAll('.sec--variavel .pl-auto')].map(x=>x.textContent).filter(Boolean).join('|')`), "90,00|90,00|90,00");
  },

  // ------------------------------------------------------------------
  async importarFatura(t) {
    await t.entrarDoZero();
    await t.exemplos({ ano: true });
    const nub = await t.ev(`Store.dados.cartoes.find(k=>k.nome==='Nubank').id`);
    const inter = await t.ev(`Store.dados.cartoes.find(k=>k.nome==='Inter').id`);
    const abrir = async (kid, arq, total = "") => {
      await t.ir("#/lancamentos?c=2026-12", 500);
      await t.clicar("[data-action=importar-fatura]", 300);
      await t.ev(`(()=>{const f=document.querySelector('#formImportar'); f.cartaoId.value='${kid}'; f.totalBanco.value='${total}';})()`);
      await t.arquivo("#formImportar input[name=arquivo]", arq);
    };
    await abrir(nub, "fatura-nubank.csv", "350,00");
    const linhas = await t.ev(`[...document.querySelectorAll('#importarPrevia tbody tr')].map(tr=>tr.children[2].innerText.trim())`);
    confere("Nubank: 5 linhas (o 'Pagamento recebido' é ignorado)", linhas.length, 5);
    confere("Parcela 2/5 reconhecida", linhas.some((l) => /Loja X\s*2\/5/.test(l)), true);
    confere("Estorno vira crédito", linhas.some((l) => /Estorno.*crédito/.test(l)), true);
    confere("Fatura sugerida: dezembro", await t.ev(`document.querySelector('#formImportar').ciclo.value`), "2026-12");
    confere("Conferir com o banco: avisa a diferença", await t.texto("#importarConferir"), contem("Faltam R$ 5,74"));
    await t.ev(`(()=>{const i=document.querySelector('#formImportar').totalBanco; i.value='344,26'; i.dispatchEvent(new Event('input'));})()`);
    confere("Conferir com o banco: bate", await t.texto("#importarConferir"), contem("Bate com o banco"));
    await t.shot("importar-fatura");
    await t.ev(`document.querySelector('#formImportar').requestSubmit()`);
    await new Promise((r) => setTimeout(r, 900));
    await abrir(nub, "fatura-nubank.csv");
    confere("Importar de novo: tudo marcado como já lançado", await t.texto("#importarPrevia .note"), contem("5 já estavam lançadas"));
    await t.ev(`document.querySelector('#dlgImportar').close()`);
    await abrir(inter, "fatura-inter.csv");
    const li = await t.ev(`[...document.querySelectorAll('#importarPrevia tbody tr')].map(tr=>tr.innerText.replace(/\\s+/g,' '))`);
    confere("Inter (Latin-1, ponto e vírgula): 3 linhas", li.length, 3);
    confere("Inter: 'Parcela 3 de 10' e R$ 1.234,56", li.some((l) => /MAGAZINE 3\/10/.test(l) && /1\.234,56/.test(l)), true);
  },

  // ------------------------------------------------------------------
  async inicio(t) {
    await t.entrarDoZero();
    await t.exemplos({ ano: true });
    await t.ir("#/inicio?c=2026-12");
    await t.clicar("[data-action=limites]", 300);
    await t.ev(`(()=>{const f=document.querySelector('#formLimites'); f.lim_mercado.value='700'; f.lim_alimentacao.value='1000'; f.requestSubmit();})()`);
    await new Promise((r) => setTimeout(r, 700));
    confere("Limite do mercado estourado aparece nos avisos", await t.texto(".avisos"), contem("passou do limite"));
    confere("Lembrete de backup aparece (nunca fez backup)", await t.texto(".avisos"), contem("ainda não fez nenhum backup"));
    confere("Resumo das parcelas a vencer no Início", await t.texto(".hero__divida"), contem("Parcelas a vencer"));
    await t.shot("inicio");
    await t.clicar(".avisos [data-action=exportar-json]", 300);
    await t.ir("#/inicio?c=2026-12&r=1", 500);
    confere("Depois do backup o lembrete some", await t.texto(".avisos"), (v) => !/backup/.test(v));
    await t.clicar("[data-action=cobrar-todos]", 300);
    confere("Cobrar todos abre a fila", await t.texto("#filaCorpo"), contem("1 de "));
    await t.clicar("[data-fila=pular]", 200);
    confere("Pular vai para a próxima pessoa", await t.texto("#filaCorpo .muted"), contem("2 de "));
    await t.ev(`document.querySelector('#dlgFila').close()`);
    await t.ir("#/historico?c=2026-12", 700);
    confere("Histórico mostra quanto ainda devo em parcelas", await t.texto(".profile"), contem("Total parcelado a vencer"));
  },

  // ------------------------------------------------------------------
  async previsao(t) {
    await t.entrarDoZero();
    // finge que hoje é 20/12/2026
    await t.ev(`(()=>{ const D0=Date, T=D0.parse('2026-12-20T12:00:00'); window.Date = class extends D0 { constructor(...a){ super(...(a.length?a:[T])); } static now(){ return T; } }; })()`);
    await t.exemplos({ ano: true });
    await t.ev(`(async()=>{ await Store.salvar('lancamentos',{descricao:'Mercado',valor:400,data:'2026-12-10',ciclo:'2026-12',categoria:'mercado',participantes:Store.dados.pessoas.find(p=>p.voce).id,parcelas:1,parcelaInicial:1}); })()`);
    await t.ir("#/inicio?c=2026-12&x=1", 700);
    confere("Previsão: R$ 20/dia, mais ~R$ 220 até o fim do mês", await t.texto(".hero__previsao"), (v) => /R\$ 20,00\/dia/.test(v) && /R\$ 220,00/.test(v));
  },

  // ------------------------------------------------------------------
  async link(t) {
    await t.entrarDoZero();
    await t.exemplos();
    const br = await t.ev(`Store.dados.pessoas.find(p=>p.nome==='Bruno').id`);
    await t.ir(`#/pessoa/${br}?c=2026-12`);
    await t.clicar("[data-action=link-pessoa]", 1200);
    confere("Avisa que pelo Live Server o link só abre neste computador", await t.texto("#linkPessoaCorpo"), contem("publique o site"));
    const url = await t.ev(`document.querySelector('#linkPessoaUrl').value`);
    await t.abrir(url, 1800);
    confere("Página do extrato: falta pagar R$ 870,67", await t.texto(".extrato__resumo"), contem("R$ 870,67"));
    confere("Mostra dezembro e o próximo mês", await t.ev(`[...document.querySelectorAll('.extrato__mes h2')].map(h=>h.textContent).join(', ')`), "Dezembro de 2026, Janeiro de 2027");
    await t.shot("extrato");
  },

  // ------------------------------------------------------------------
  async metas(t) {
    await t.entrarDoZero();
    await t.exemplos();
    await t.ir("#/inicio?c=2026-12");
    await t.clicar("[data-action=nova-meta]", 300);
    await t.ev(`(()=>{const f=document.querySelector('#formMeta'); f.nome.value='Reserva'; f.alvo.value='10.000,00'; f.inicial.value='1.000'; f.prazo.value='2027-11'; f.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    confere("Calcula quanto guardar por mês (R$ 750,00)", await t.texto("#metaResumo"), contem("R$ 750,00 por mês"));
    await t.ev(`document.querySelector('#formMeta').requestSubmit()`);
    await new Promise((r) => setTimeout(r, 700));
    await t.clicar("[data-action=guardar-meta]", 300);
    confere("Sugere guardar R$ 750,00", await t.ev(`document.querySelector('#formAporte').valor.value`), "750,00");
    await t.ev(`(()=>{const f=document.querySelector('#formAporte'); f.valor.value='500'; f.requestSubmit();})()`);
    await new Promise((r) => setTimeout(r, 700));
    confere("Depois de guardar R$ 500: R$ 1.500 de R$ 10.000 e nova meta mensal R$ 708,33", await t.texto(".meta"), (v) => /1\.500,00/.test(v) && /708,33/.test(v));
    await t.ir("#/metas", 500);
    await t.shot("metas");
  },

  // ------------------------------------------------------------------
  async ir(t) {
    await t.entrarDoZero();
    await t.exemplos();
    await t.ev(`ano=2026`);
    await t.ir("#/ir?a=2026", 700);
    const kpis = await t.ev(`[...document.querySelectorAll('.kpi b')].map(b=>b.textContent)`);
    confere("Saúde marcada: só a consulta (R$ 250,00)", kpis[0], "R$ 250,00");
    confere("Educação: faculdade (R$ 400,00)", kpis[1], "R$ 400,00");
    confere("Academia e farmácia vêm desmarcadas", await t.ev(`[...document.querySelectorAll('tbody tr.is-off')].map(t=>t.children[2].innerText.split(' ')[0]).sort().join(',')`), "Academia,Farmácia");
    await t.shot("relatorio-ir");
  },

  // ------------------------------------------------------------------
  async importarPlanilha(t) {
    await t.entrarDoZero();
    await t.exemplos({ fechamento: true });
    await t.ir("#/ano?a=2025", 500);
    await t.clicar("[data-action=importar-ano]", 300);
    await t.arquivo("#formImportarAno input[name=arquivo]", "planilha-controle.xlsx", 1500);
    confere("Escolhe sozinho a aba com os meses", await t.ev(`document.querySelector('#formImportarAno').aba.selectedOptions[0].text`), "Controle 2025");
    confere("Acha 6 linhas e ignora TOTAL/BALANÇO/ACUMULADO", await t.ev(`document.querySelectorAll('#importarAnoPrevia tbody tr').length`), 6);
    confere("Reconhece as seções", await t.ev(`[...document.querySelectorAll('#importarAnoPrevia tbody tr')].map(t=>t.querySelector('select').value).join(',')`), "receita,receita,fixa,fixa,variavel,variavel");
    await t.shot("importar-planilha");
    await t.ev(`document.querySelector('#formImportarAno').requestSubmit()`);
    await new Promise((r) => setTimeout(r, 1200));
    const ler = (k) => t.ev(`(document.querySelector('[data-t="${k}"]')||{}).textContent`);
    confere("Receitas 2025 = R$ 34.200,00", await ler("s:receita:ano"), "34.200,00");
    confere("Fixas 2025 = R$ 10.800,00", await ler("s:fixa:ano"), "10.800,00");
    confere("Balanço de janeiro = R$ 2.029,50", await ler("b:0"), "2.029,50");
  },

  // ------------------------------------------------------------------
  async apresentacao(t) {
    await t.abrir("");
    await t.ev(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('cf_config_v1', JSON.stringify({ modo: 'local', url: '' })); location.reload()`);
    await new Promise((r) => setTimeout(r, 1500));
    await t.ev(`(()=>{ const f=document.querySelector('#authForm'); f.senha.value='1234'; f.confirma.value='1234'; f.requestSubmit(); })()`);
    await new Promise((r) => setTimeout(r, 2200));
    confere("Primeiro acesso abre a apresentação sozinha", await t.ev(`document.querySelector('#dlgApresentacao').open`), true);
    confere("Tem 7 telas", await t.ev(`document.querySelectorAll('#apresTrilho .ta-tela').length`), 7);
    confere("Começa na tela 1, sem botão Voltar", await t.ev(`getComputedStyle(document.querySelector('#apresVoltar')).visibility`), "hidden");
    await t.shot("apresentacao-1");
    for (let i = 0; i < 6; i++) { await t.clicar("#apresProximo", 450); if (i === 0) await t.shot("apresentacao-2"); }
    confere("Na última tela o Próximo some", await t.ev(`document.querySelector('#apresProximo').hidden`), true);
    confere("Última tela oferece começar ou ver exemplo", await t.texto(".ta-tela:last-child .ta-final"), (v) => /Começar do zero/.test(v) && /Ver com um exemplo/.test(v));
    await t.shot("apresentacao-7");
    await t.ev(`document.querySelector('#dlgApresentacao').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))`);
    await new Promise((r) => setTimeout(r, 450));
    confere("Seta ← volta uma tela", await t.ev(`[...document.querySelectorAll('.ta-ponto')].findIndex(p=>p.classList.contains('is-active'))`), 5);
    await t.clicar("[data-apres-ir='6']", 450);
    await t.clicar("[data-apres=exemplo]", 400);
    await t.clicar("#confirmOk", 1200);
    confere("'Ver com um exemplo' carrega o exemplo", await t.ev(`Store.dados.pessoas.length > 3`), true);
    confere("Apresentação não volta a abrir sozinha", await t.ev(`localStorage.getItem('cf_apresentacao_v1')`), "1");
    await t.ir("#/ajustes", 500);
    await t.clicar("[data-action=apresentacao]", 400);
    confere("Ajustes → Ver apresentação reabre", await t.ev(`document.querySelector('#dlgApresentacao').open`), true);
    await t.clicar("#apresPular", 300);
    confere("Pular fecha", await t.ev(`document.querySelector('#dlgApresentacao').open`), false);
    await t.tela(390, 844, true);
    await t.clicar("[data-action=apresentacao]", 400);
    await t.clicar("#apresProximo", 450); await t.clicar("#apresProximo", 450);
    await t.shot("apresentacao-celular");
  },

  // ------------------------------------------------------------------
  async meses(t) {
    await t.entrarDoZero();
    await t.exemplos({ ano: true });
    confere("Menu tem o item Meses", await t.ev(`!!document.querySelector('.menu a[data-route=meses]')`), true);
    await t.clicar(".menu a[data-route=meses]", 800);
    confere("Mostra os 12 meses", await t.ev(`document.querySelectorAll('.mes-card').length`), 12);
    confere("Dezembro é o mês atual e já vem aberto", await t.ev(`(()=>{const c=[...document.querySelectorAll('.mes-card')][11]; return c.classList.contains('is-atual') && c.classList.contains('is-aberto');})()`), true);
    const totalDez = await t.ev(`brl(resumo('2026-12').total)`);
    confere("Total do cartão de dezembro = total do fechamento", await t.ev(`[...document.querySelectorAll('.mes-card')][11].querySelector('.mes-card__total').textContent`), totalDez);
    confere("Lista de dezembro mostra todos os lançamentos", await t.ev(`document.querySelectorAll('#mes-2026-12 tbody tr').length === resumo('2026-12').itens.length`), true);
    confere("Meses sem nada aparecem como vazios", await t.ev(`document.querySelectorAll('.mes-card.is-vazio').length`), 11);
    await t.shot("meses");
    await t.ev(`(()=>{const s=document.querySelector('#mPessoa'); s.value=Store.dados.pessoas.find(p=>p.nome==='Bruno').id; s.dispatchEvent(new Event('change'));})()`);
    await new Promise((r) => setTimeout(r, 400));
    confere("Filtro por pessoa: dezembro do Bruno = R$ 870,67", await t.ev(`[...document.querySelectorAll('.mes-card')][11].querySelector('.mes-card__total').textContent`), "R$ 870,67");
    await t.clicar("[data-action=meses-limpar]", 300);
    await t.clicar("[data-mes-abrir='2026-12']", 300);
    confere("Tocar no mês aberto fecha a lista", await t.ev(`!document.querySelector('#mes-2026-12')`), true);
    await t.clicar("[data-ano-meses='1']", 700);
    confere("2027: janeiro já tem parcelas e fixas previstas", await t.ev(`[...document.querySelectorAll('.mes-card')][0].innerText`), (v) => /já previsto/.test(v) && /lançamentos/.test(v));
    await t.clicar("[data-action=meses-abrir-todos]", 600);
    confere("Abrir todos abre cada mês que tem algo", await t.ev(`document.querySelectorAll('.mes-detalhe').length === document.querySelectorAll('.mes-card:not(.is-vazio)').length`), true);
    await t.clicar("[data-action=meses-novo]", 400);
    confere("'+ Gasto neste mês' abre o formulário", await t.ev(`document.querySelector('#dlgLanc').open`), true);
    await t.ev(`document.querySelector('#dlgLanc').close()`);
    await t.tela(390, 844, true);
    await t.ir("#/meses?a=2026", 800);
    await t.shot("meses-celular");
  },

  // ------------------------------------------------------------------
  async novoValorFixa(t) {
    await t.entrarDoZero();
    await t.exemplos();
    const valorEm = (nome, c) => t.ev(`(resumo('${c}').itens.find(i=>i.descricao==='${nome}')||{}).valor`);
    await t.ir("#/fixas", 600);
    const net = await t.ev(`Store.dados.fixas.find(f=>f.descricao==='Netflix').id`);
    await t.clicar(`[data-action=reajuste-fixa][data-id="${net}"]`, 400);
    confere("Abre 'Novo valor' já no próximo mês", await t.ev(`document.querySelector('#formReajuste').mes.value`), "2027-01");
    confere("Não oferece meses que já passaram", await t.ev(`[...document.querySelector('#formReajuste').mes.options].every(o=>o.value>='2026-12')`), true);
    await t.ev(`(()=>{const f=document.querySelector('#formReajuste'); f.valor.value='49,90'; f.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    confere("Resumo mostra antes e depois", await t.texto("#reajusteResumo"), (v) => /Dezembro de 2026/.test(v) && /44,90/.test(v) && /49,90/.test(v) && v.includes("+R$ 5,00"));
    await t.shot("novo-valor");
    await t.ev(`document.querySelector('#formReajuste').requestSubmit()`);
    await new Promise((r) => setTimeout(r, 700));
    confere("Dezembro continua R$ 44,90", await valorEm("Netflix", "2026-12"), 44.9);
    confere("Janeiro em diante passa a R$ 49,90", [await valorEm("Netflix", "2027-01"), await valorEm("Netflix", "2027-06")].join(","), "49.9,49.9");
    confere("Lista mostra o próximo valor", await t.texto(`tr[data-id="${net}"]`), (v) => v.includes("49,90 em jan/27"));
    confere("Continua uma linha só para a Netflix", await t.ev(`Store.dados.fixas.filter(f=>f.descricao==='Netflix').length`), 1);
    await t.shot("fixas-novo-valor");
    await t.clicar(`[data-action=reajuste-fixa][data-id="${net}"]`, 400);
    await t.clicar(`[data-action=excluir-reajuste][data-mes="2027-01"]`, 700);
    confere("Desfazer volta janeiro para R$ 44,90", await valorEm("Netflix", "2027-01"), 44.9);
    await t.ev(`document.querySelector('#dlgReajuste').close()`);
    // Fixa antiga editada pelo formulário: vira novo valor a partir deste mês
    await t.ev(`Store.salvar('fixas',{descricao:'Academia antiga',valor:50,categoria:'saude',participantes:Store.dados.pessoas.find(p=>p.voce).id,inicio:'2026-10',ativo:true})`);
    await t.ir("#/fixas?r=1", 600);
    const aca = await t.ev(`Store.dados.fixas.find(f=>f.descricao==='Academia antiga').id`);
    await t.ev(`abrirFixa(Store.get('fixas','${aca}'))`);
    await new Promise((r) => setTimeout(r, 300));
    await t.ev(`(()=>{const f=document.querySelector('#formFixa'); f.valor.value='60,00'; f.requestSubmit();})()`);
    await new Promise((r) => setTimeout(r, 700));
    confere("Editar o valor de uma fixa antiga não muda os meses passados (nov = 50)", await valorEm("Academia antiga", "2026-11"), 50);
    confere("…e vale a partir deste mês (dez = 60)", await valorEm("Academia antiga", "2026-12"), 60);
    confere("…sem duplicar a fixa", await t.ev(`Store.dados.fixas.filter(f=>f.descricao==='Academia antiga').length`), 1);
  },

  // ------------------------------------------------------------------
  async anoFixas(t) {
    await t.entrarDoZero();
    await t.exemplos({ ano: true });
    const cel = (nome, m) => t.ev(`(()=>{const C=calcAno(${+m.slice(0, 4)}); const x=C.sec.fixa.linhas.find(x=>x.l.nome==='${nome}'); return x ? x.cel[${+m.slice(5) - 1}].v : 'sem linha';})()`);
    await t.ir('#/ano?a=2026', 600);
    confere('Netflix (só sua) aparece sozinha em despesas fixas', await t.texto('.sec--fixa'), (v) => v.includes('Netflix') && v.includes('Spotify'));
    confere('Netflix em dezembro = R$ 44,90 (automático)', await cel('Netflix', '2026-12'), 44.9);
    confere('Netflix vazia antes de começar (novembro)', await cel('Netflix', '2026-11'), 0);
    confere('Aluguel já existia na planilha: puxa a sua parte em dezembro (900 ÷ 3)', await cel('Aluguel', '2026-12'), 300);
    confere('…e os meses antigos continuam com o valor digitado', await cel('Aluguel', '2026-06'), 900);
    confere('Não duplica o aluguel', await t.ev(`calcAno(2026).sec.fixa.linhas.filter(x=>x.l.nome==='Aluguel').length`), 1);
    confere('2027 inteiro preenchido com a Netflix', await t.ev(`calcAno(2027).sec.fixa.linhas.find(x=>x.l.nome==='Netflix').cel.every(c=>c.v===44.9)`), true);
    await t.ev(`Store.salvar('fixas',{descricao:'Faculdade nova',valor:181.7,categoria:'educacao',participantes:Store.dados.pessoas.find(p=>p.voce).id,inicio:'2027-01',ativo:true})`);
    await new Promise((r) => setTimeout(r, 400));
    confere('Fixa que começa em 2027 já aparece em 2026 (vazia, com aviso)', await t.ev(`(()=>{const x=calcAno(2026).sec.fixa.linhas.find(x=>x.l.nome==='Faculdade nova'); return x ? x.l.detalhe.startsWith('começa em jan/27')+'|'+x.total : 'sem linha';})()`), 'true|0');
    confere('…e em 2027 vem preenchida', await cel('Faculdade nova', '2027-01'), 181.7);
    await t.shot('ano-fixas');
    // Fixa cobrada num cartão que já tem linha no Ano: não conta duas vezes
    await t.ev(`(async()=>{const k=await Store.salvar('cartoes',{nome:'Cartão Teste',fechamento:5,vencimento:12,ativo:true}); await ligarCartaoAoAno(k); const f=Store.dados.fixas.find(f=>f.descricao==='Spotify'); await Store.salvar('fixas',{...f,cartaoId:k.id});})()`);
    await new Promise((r) => setTimeout(r, 500));
    confere('Fixa cobrada no cartão também entra em despesas fixas', await cel('Spotify', '2026-12'), 21.9);
    confere('…e sai da linha do cartão (não conta duas vezes)', await t.ev(`(()=>{const C=calcAno(2026); const x=C.sec.variavel.linhas.find(x=>x.l.nome==='Cartão Teste'); return x.cel[11].v||0;})()`), 0);
    confere('Total do mês não muda por mudar a fixa de cartão', await t.ev(`calcAno(2026).sec.fixa.porMes[11]`), 486.79); // 300 + 40 + 44,90 + 49,99 + 21,90 + Água digitada 30
  },

  // ------------------------------------------------------------------
  async ajustes(t) {
    await t.abrir("");
    await t.ev(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('cf_config_v1', JSON.stringify({ modo: 'local', url: '' })); localStorage.setItem('cf_apresentacao_v1', '1'); location.reload()`);
    await new Promise((r) => setTimeout(r, 1500));
    await t.ev(`(()=>{ const f=document.querySelector('#authForm'); f.senha.value='1234'; f.confirma.value='1234'; f.lembrar.checked=true; f.requestSubmit(); })()`);
    await new Promise((r) => setTimeout(r, 2200));
    await t.ev(`sessionStorage.clear(); location.reload()`);
    await new Promise((r) => setTimeout(r, 2000));
    confere("Lembrar neste aparelho: abre sem pedir senha", await t.ev(`!document.body.classList.contains('is-locked')`), true);
    await t.exemplos();
    await t.ir("#/ajustes", 500);
    await t.clicar("[data-action=tema][data-tema=claro]", 300);
    const claro = await t.ev(`getComputedStyle(document.body).backgroundColor`);
    await t.clicar("[data-action=tema][data-tema=escuro]", 300);
    const escuro = await t.ev(`getComputedStyle(document.body).backgroundColor`);
    confere("Tema claro e escuro trocam o fundo", claro !== escuro, true);
    await t.clicar("[data-action=privado]", 300);
    confere("👁 esconde os valores", await t.ev(`document.body.classList.contains('is-privado')`), true);
  },
};

// ---------- execução ----------
const escolhidos = process.argv.slice(2);
const lista = Object.keys(CENARIOS).filter((n) => !escolhidos.length || escolhidos.some((e) => n.toLowerCase().includes(e.toLowerCase())));
for (const nome of lista) {
  console.log(`\n▶ ${nome}`);
  const t = await iniciar();
  try {
    await CENARIOS[nome](t);
    confere(`${nome}: nenhum erro no navegador`, t.erros.length ? t.erros.join(" | ") : "nenhum", "nenhum");
  } catch (e) {
    confere(`${nome}: terminou sem travar`, e.message, "ok");
  } finally {
    await t.fechar();
  }
}
console.log(`\n${resultado.falhas.length ? "✗" : "✓"} ${resultado.ok} conferências ok, ${resultado.falhas.length} falharam.`);
if (resultado.falhas.length) { resultado.falhas.forEach((f) => console.log("   - " + f)); process.exit(1); }
process.exit(0);
