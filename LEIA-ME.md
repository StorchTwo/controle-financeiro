# Controle Financeiro — Fechamento da fatura

Sistema web que substitui a planilha "Fechamento de conta do dia 10". Você lança cada gasto **uma vez** e diz quem paga. O sistema monta o fechamento sozinho, com:

- quanto cada pessoa deve;
- as contas da casa divididas entre os moradores;
- as parcelas que caem nos próximos meses;
- as despesas fixas (assinaturas);
- quem já pagou.

Tem a mesma base do projeto *Controle de Peso*: HTML, CSS e JavaScript, com os dados no navegador ou numa **Planilha Google** via Apps Script. Também pode ser instalado no celular.

## Novidades da versão 19

- **⚡ Lançar rápido** (Início): escreva `mercado 271,11 nubank`, `remédio thomas 45,90 pix ontem` ou `tênis 300 3x inter`, ou cole a notificação do banco. O app preenche o Novo gasto para você conferir e salvar. `300 3x` = total de 300 em 3 parcelas; `3x de 100` = cada parcela é 100.
- **Categoria aprendida:** além das palavras-chave, o app aprende com as palavras dos seus gastos anteriores. Se a descrição cita o Thomas, o "Gasto de" já vem marcado.
- **↻ Lançar de novo:** ao abrir um gasto, copia tudo para um gasto novo com a data de hoje.
- **📅 Agenda** (Início): faturas a vencer, dia de cobrar o fechamento, devoluções de empréstimo e o dia em que cada cartão fecha. Botão "Agenda do celular" baixa um arquivo `.ics` com lembretes um dia antes.
- **Sem internet:** no modo Planilha, o que você salvar sem conexão fica guardado neste aparelho ("N alterações esperando internet" no rodapé do menu) e vai para a planilha sozinho quando a internet voltar. É preciso já estar dentro do app: o login precisa de internet.
- **Gastos do Thomas:** o mês atual mostra a variação em relação ao mês anterior.
- **Painel:** gráficos de pizza por categoria e por forma de pagamento.

## Novidades da versão 15

> **Atualize o Apps Script antes de usar:** rode `clasp push` e depois, no editor do Apps Script, vá em *Implantar → Gerenciar implantações → editar → Nova versão*. Sem isso, salvar empréstimos, investimentos e os campos novos dá erro "Tabela inválida".

- **Fatura pelo mês do vencimento.** Cada gasto no cartão entra no mês em que a fatura **vence**. Compra feita no dia do fechamento ou depois vai para a fatura seguinte. Ao entrar pela primeira vez, os gastos de cartão do mês atual em diante são recalculados uma única vez; os meses passados não mudam. Se você mudar os dias de fechamento ou vencimento de um cartão, os gastos dele também são recalculados, do mês atual em diante. O formulário de gasto mostra em qual fatura a compra vai entrar.
- **Cartão benefício (Sodexo, VR, VA).** Em *Ajustes → Cartões*, escolha o tipo "Benefício" e informe o saldo mensal. As compras ficam no mês em que foram feitas e continuam divididas entre as pessoas normalmente.
- **Limite do cartão.** Informe o limite de cada cartão de crédito. O sistema mostra quanto já foi usado: as faturas em aberto do mês atual em diante e as despesas fixas do mês. O Início avisa quando o uso passa de 85% do limite.
- **Fatura paga.** Na faixa de faturas do Fechamento, o botão ✓ marca a fatura do mês como paga.
- **Gastos de alguém (Thomas Issac).** O novo gasto e a despesa fixa têm o campo "Gasto de". A tela *Gastos de Thomas* soma esses gastos mês a mês e no ano. Para acompanhar outras pessoas, edite os nomes em *Ajustes*.
- **Empréstimos** (menu *Investimentos → Empréstimos*): registre o dinheiro emprestado, as devoluções e a data prevista, e cobre pelo WhatsApp. Empréstimos atrasados aparecem como alerta no Início.
- **Investimentos / Patrimônio**: contas em outros bancos, poupança, reserva e saldo do FGTS. Para cada um, você atualiza o saldo do mês e o sistema mostra a evolução em 12 meses. O patrimônio soma esses saldos e o dinheiro emprestado que ainda falta receber.
- **Painel** do ano (entradas e saídas, categorias, cartões) e **Relatório** do mês (aba "📊 Relatório" do Fechamento ou cartão "Você"): um resumo executivo com a variação em relação ao mês anterior.
- **Nova receita**: um botão no menu lança uma entrada direto na planilha do Ano. Também pode criar uma linha nova de receita.
- **Busca** (lupa no topo ou tecla `/`): procura gastos, despesas fixas e empréstimos pelo nome (acentos não importam) ou pelo valor, como `150,00`.
- **WhatsApp**: a cobrança separa contas da casa, despesas fixas, cada cartão, Pix e créditos, e lista as parcelas que ainda faltam. O botão **Enviar no grupo** monta uma única mensagem com a dívida de todos.
- **Desfazer "Recebi"**: use quando o pagamento de alguém voltar.
- **Ano com situação de pagamento**: cada valor de despesa fixa ou variável tem uma bolinha. Verde quer dizer pago, laranja em aberto no mês atual, vermelho em aberto num mês que já passou e tracejada ainda vai vencer. Clique no "x/y pagas" do cabeçalho para marcar o mês inteiro.
- **Valores com máscara**: os campos de dinheiro colocam a vírgula e o ponto sozinhos.
- **Login com senha numérica**: a senha só tem números (4 a 12 dígitos) e é digitada no teclado da tela ou no teclado físico.

## Estrutura

```
Minhas Financias/
├── index.html              ← abre o sistema
├── consulta.html           ← página do "link de consulta" que você manda para cada pessoa
├── css/style.css           ← visual (o mesmo do Controle de Peso)
├── css/financas.css        ← cartões, cores, gráficos, planilha do ano
├── js/store.js             ← onde os dados são salvos (navegador ou planilha)
├── js/planilha-xlsx.js     ← lê arquivos Excel (.xlsx) e CSV
├── js/consulta.js          ← lógica da página de consulta
├── js/app/                 ← telas e regras, um arquivo por assunto:
│   ├── 00-base.js            utilidades, meses de fatura, cartões, cálculo do fechamento
│   ├── 01-login.js           login e saída por inatividade
│   ├── 02-rotas.js           navegação entre telas
│   ├── 10-fechamento.js      Fechamento (por pessoa, lançamentos, pessoa, histórico)
│   ├── 11-inicio.js          Início
│   ├── 12-ano.js             Ano (planilha anual, gráficos, celular)
│   ├── 13-meses.js           Meses (o ano inteiro, mês a mês, com tudo cadastrado)
│   ├── 14-ajustes.js         Ajustes, despesas fixas e cartões
│   ├── 20-formularios.js     novo gasto, fixa, pessoa, pagamento, cobrança
│   ├── 21-importar-fatura.js importar fatura do banco (CSV)
│   ├── 22-importar-planilha.js importar planilha Excel para o Ano
│   ├── 30-aparencia.js       tema claro/escuro
│   ├── 31-link-consulta.js   link de consulta das pessoas
│   ├── 32-limites-dividas.js limites por categoria e parcelas a vencer
│   ├── 33-metas.js           metas de economia
│   ├── 34-relatorio-ir.js    relatório do Imposto de Renda
│   ├── 35-apresentacao.js    apresentação de primeiro uso
│   ├── 40-dados.js           backup, exportar, exemplos
│   └── 90-eventos.js         liga os botões e inicia (sempre o último)
├── apps-script/Codigo.gs   ← código que vai dentro da Planilha Google
└── testes/                 ← testes automáticos (veja "Testes")
```

> Os arquivos de `js/app/` são carregados em ordem pelo `index.html` e compartilham as mesmas funções. Ao criar um arquivo novo, acrescente a linha `<script>` dele **antes** do `90-eventos.js`.

## Publicar online

O site está publicado pelo **GitHub Pages** em **https://storchtwo.github.io/controle-financeiro/**. Abre no computador e no celular, e no celular dá para instalar como app.

- O repositório é público, mas **contém só o código**. Os seus dados ficam no navegador ou na sua Planilha Google, nunca no GitHub.
- **Para atualizar o site:** faça `git add -A`, depois `git commit -m "o que mudou"`, depois `git push`. O GitHub publica sozinho em cerca de 1 minuto.
- **Antes de publicar:** rode `node testes/rodar.mjs`.

## 1. Abrir no VS Code

1. Clique com o botão direito em `index.html` e escolha **Open with Live Server**.
2. Crie uma senha. Ela protege os dados **neste navegador**.
3. Escolha uma das opções:
   - **Ver com um exemplo:** cria pessoas e gastos fictícios (Bruno, Carla, Dora e os "Outros").
   - **Começar do zero:** começa só com o seu nome.

## 2. Conectar a Planilha Google (celular e computador com os mesmos dados)

> **Já criada:** existe uma planilha **"Controle Financeiro"** no seu Google Drive, com o código já colado (criada pelo `clasp`). Comece no passo 3. Para mandar uma versão nova do código, rode `clasp push` nesta pasta.

1. Crie uma planilha em branco em [sheets.google.com](https://sheets.google.com), por exemplo "Minhas Finanças".
2. Abra **Extensões → Apps Script**, cole todo o `apps-script/Codigo.gs` e salve.
3. Escolha a função **configurar** e clique em **▶ Executar**.
   - Autorize: *Avançado → Acessar projeto → Permitir*.
   - No **Registro de execução**, anote a **senha provisória**.
4. Vá em **Implantar → Nova implantação → App da Web**.
   - Executar como: **Eu**.
   - Acesso: **Qualquer pessoa**.
   - Copie a URL, que termina em `/exec`.
5. No sistema, faça **Ajustes → Baixar backup**.
6. Clique em **alterar conexão → Planilha Google**, cole a URL e entre com a senha provisória.
7. Restaure o backup em **Ajustes → Restaurar backup**.
8. Troque a senha em **Ajustes → Trocar senha**. Use de 6 a 12 números.

O App da Web já está implantado e o endereço está em `URL_PADRAO`, no começo de `js/store.js`. Por isso todo aparelho abre direto no login da planilha. O modo "Neste navegador" continua disponível em **alterar conexão**.

- **Backup automático:** no Apps Script, execute `instalarBackup` uma vez. O sistema faz uma cópia toda segunda-feira e guarda as 8 mais recentes.
- **Esqueceu a senha:** execute `redefinirSenha`.
- **Mudou o `Codigo.gs`:** vá em *Implantar → Gerenciar implantações → ✏️ → Nova versão*.

## O menu

- **Início:** o mês numa olhada só.
  - **Sobra do mês:** quanto entrou, quanto saiu e uma barra verde, amarela ou vermelha.
  - **Faturas do mês:** cada cartão com a data de vencimento e o botão **Paguei**.
  - **Quem me deve:** inclui quem está atrasado de meses anteriores, com botão de cobrar no WhatsApp.
  - **Avisos:** fatura vencendo em até 3 dias, última parcela, categoria que subiu mais de 20%.
  - **Para onde foi o dinheiro:** os gastos do mês por categoria.
- **Fechamento:** três abas.
  - **Por pessoa:** quanto cada um deve.
  - **Lançamentos:** todos os gastos do mês, com filtro por cartão. Clique numa fatura para ver só os gastos dela.
  - **Histórico:** os 12 meses anteriores e o que já está comprometido.
- **Ano:** a planilha de controle anual.
- **Ajustes:** cartões, pessoas, despesas fixas, chave Pix, backup e conexão.
- **👁 (no topo de cada tela):** esconde os valores, para mostrar a tela para alguém.

## Meses: tudo o que está cadastrado no ano

O item **Meses**, no menu principal e no menu de baixo do celular, mostra os **12 meses do ano lado a lado**.

- **Cada mês mostra:**
  - o total;
  - quantos lançamentos tem;
  - a sua parte;
  - quanto entrou (da planilha do ano);
  - o que falta receber;
  - as 3 maiores categorias.
- **Como abrir:** toque num mês para ver **tudo o que está cadastrado nele**. Fica separado em contas da casa, parcelas de compras anteriores, despesas fixas, gastos do mês e pagamentos recebidos.
- **Editar:** toque num gasto para editá-lo.
- **Abrir todos os meses:** mostra a lista do ano inteiro de uma vez.
- **Filtros:** busca, pessoa, cartão e categoria valem para o ano todo. Por exemplo, "tudo do Bruno em 2026" ou "todo o mercado do ano".
- **Outros anos:** use ‹ 2026 ›. Meses futuros que já têm parcelas ou fixas aparecem como **já previsto**.

## Apresentação de primeiro uso

No primeiro acesso aparecem 7 telas explicando o sistema.

- Passe de tela arrastando com o dedo, com as setas do teclado ou com os botões **Próximo** e **Voltar**.
- A última tela tem **Começar do zero** e **Ver com um exemplo**.
- Para rever, vá em **Ajustes → Ver apresentação**.

## Metas de economia

No **Início**, use o botão **+ Meta**. Exemplos: reserva de emergência, viagem, trocar de carro.

- Informe quanto quer juntar, até quando e quanto já tem guardado.
- O sistema mostra quanto guardar por mês para chegar no prazo.
- **+ Guardar** registra o que você guardou no mês.
  - O valor sugerido é o que falta no mês, sem passar da sobra do mês.
  - Também dá para registrar uma **retirada**.
- A lista completa e o histórico de cada meta ficam em **Início → Ver todas**.

## Relatório do Imposto de Renda

Em **Ano → Relatório IR**, aparecem todos os gastos de **saúde** e **educação** do ano, somando só a sua parte.

- Já vêm marcados os que **costumam** ser dedutíveis: médicos, dentista, exames, hospital, plano de saúde, escola e faculdade.
- Academia, farmácia e suplementos vêm desmarcados. Você pode marcar ou desmarcar cada um.
- Use **Imprimir / PDF** para guardar a lista e conferir na hora da declaração.
- Não é orientação fiscal: confira as regras da Receita do ano e guarde os recibos.

## Importar planilha Excel

Em **Ano → Importar Excel**, você traz uma planilha `.xlsx` ou `.csv` no formato "uma linha por item e uma coluna por mês", como a Planilha de Controle.

- O sistema escolhe sozinho a aba com os meses.
- Ele reconhece as seções de receitas, despesas fixas e despesas variáveis.
- As linhas de total, balanço e acumulado são ignoradas.
- Antes de importar, você confere cada linha e escolhe o ano.
- Linhas com o mesmo nome de uma que já existe são juntadas a ela.
- Arquivos `.xls` (Excel antigo) precisam ser salvos antes como `.xlsx`.

## Testes

Os testes abrem o sistema num Chrome sem janela e conferem os cálculos e as telas. Rodam com o exemplo fictício, sem tocar nos seus dados. Depois de qualquer mudança no código, rode:

```
node testes/rodar.mjs
```

- Para rodar só alguns cenários, use `node testes/rodar.mjs metas ir`.
- Os prints das telas ficam em `testes/prints/`.
- Precisa do Node 18 ou mais novo e do Chrome ou do Edge instalado.

## Link de consulta para cada pessoa

Na tela da pessoa (clique no nome dela no Fechamento), use o botão **🔗 Link**. Você copia o link ou envia direto pelo WhatsApp.

A pessoa abre o link e vê só o extrato dela:
- o que deve no mês;
- o que está atrasado;
- o próximo mês;
- a sua chave Pix.

Ela não vê nada de mais ninguém e não consegue mudar nada.

- **Com a Planilha Google conectada:** o link fica **sempre atualizado**. A cada mudança que você faz, o extrato é republicado.
  - A mensagem de cobrança do WhatsApp já leva o link.
  - Dá para **trocar** o link (o antigo para de funcionar) ou **desativar**.
- **Só no navegador:** o link é uma **foto do momento**. Se mudar algum gasto, gere e envie outro.
- **Importante:** para a pessoa conseguir abrir, o site precisa estar publicado na internet (veja "Publicar online"). O link `127.0.0.1` do Live Server só funciona no seu computador, e o sistema avisa isso.

## Outras funções

- **Receita que se repete (Ano):** ao editar uma linha, preencha **"Repete todo mês"** (ex.: salário).
  - Os meses vazios ficam preenchidos em itálico.
  - Para mudar só um mês, digite por cima.
  - Se o valor mudar, os meses anteriores continuam com o valor antigo.
- **Copiar mês anterior (Ano):** passe o mouse no nome do mês e clique em **⧉**. No celular, use o botão abaixo das linhas. Só preenche as células vazias.
- **Ano no celular:** mostra um mês por vez, com as setas ‹ ›.
- **Gráfico do acumulado (Ano):** fica ao lado do gráfico do balanço.
- **Limites por categoria:** em **Início → Definir limites** ou em **Ajustes**.
  - O Início mostra uma barra para cada limite.
  - Acima de 80%, aparece um aviso amarelo. Acima de 100%, vermelho.
- **Quanto ainda devo em parcelas:** fica em **Fechamento → Histórico**.
  - Mostra o total parcelado a vencer, a sua parte, o valor por cartão, as parcelas de cada mês e quando cada compra termina.
  - O Início mostra um resumo.
- **Previsão do fim do mês (Início):** a partir do dia 3, calcula as compras novas por dia e estima quanto ainda vai gastar e quanto deve sobrar.
- **Cobrar todos (Início):** abre o WhatsApp de uma pessoa por vez, em fila.
- **Conferir com o banco:** ao importar a fatura, informe o total que o app do banco mostra. O sistema diz se bate ou quanto falta ou sobra.
- **Lembrete de backup:** no modo navegador, o Início avisa se você nunca fez backup ou se o último tem mais de 15 dias.
- **Lembrar neste aparelho:** no login do modo navegador, marque a opção e a senha deixa de ser pedida por 30 dias. Para voltar a pedir, vá em **Ajustes**.
- **Tema:** Automático, Claro ou Escuro, em **Ajustes**.

## Cartões

Cadastre cada cartão em **Ajustes → Cartões**, com o dia em que a fatura **fecha** e o dia em que **vence**.

- **Fatura certa automática:** compras até o dia do fechamento entram na fatura do mês. Depois disso, entram na fatura do mês seguinte.
  - Exemplo: no Nubank (fecha dia 5), uma compra no dia 06/12 vai para a fatura de janeiro.
- **Sem cartão:** gastos no Pix, dinheiro ou débito entram no próprio mês da compra.
- **Ligação com o Ano:** cada cartão ganha uma linha em *Despesas variáveis*, que se preenche sozinha com o total da fatura.
  - Nos meses sem gastos lançados no sistema, vale o valor que você digitou. Assim, os meses antigos da planilha continuam lá.
- O **exemplo do ano** já cria os 9 cartões da sua planilha (Nubank, Bradesco, Picpay…).

## Novo gasto

O formulário pede só o básico:
- **O que foi**
- **Valor**
- **Em quantas vezes**
- **Pagou com** (cartão)
- **Data**
- **Quem paga**

O sistema completa sozinho:
- **Categoria:** escolhida pela descrição. Por exemplo, "Farmácia" vira Saúde e "Uber" vira Transporte. Se você já lançou algo com esse nome, ele repete a categoria, as pessoas e o cartão.
- **Fatura:** calculada pela data e pelo cartão.

Em **Mais opções** ficam:
- a categoria;
- a fatura (se quiser trocar);
- conta da casa;
- **compra antiga**, onde você diz quantas parcelas já pagou;
- crédito/desconto;
- observação.

## Importar a fatura do banco

Em **Fechamento → Lançamentos → Importar fatura**:

1. Escolha o cartão e o arquivo **.csv** exportado pelo app do banco.
   - **Nubank:** Fatura → Exportar.
   - **Inter:** Fatura → Baixar CSV.
2. O sistema lê a data, a descrição, o valor e as parcelas (como "2/5" ou "Parcela 3 de 10").
   - Ignora o "Pagamento recebido".
   - Estornos entram como crédito.
3. Confira a categoria e quem paga de cada linha. As compras parecidas que você já lançou servem de base.
4. Clique em **Importar**.
   - Se você importar o mesmo arquivo de novo, as linhas já lançadas vêm **desmarcadas**, então nada fica duplicado.

## Como funciona

- **Mês do fechamento:** cada gasto entra no mês da fatura em que caiu (veja **Cartões**).
- **Quem paga:** marque uma ou mais pessoas, e o valor é dividido em partes iguais.
  - O botão **Moradores da casa** marca de uma vez quem divide a casa.
- **Conta da casa:** aluguel, luz, água, gás e mercado aparecem no quadro *Contas da casa*, com a parte de cada um.
  - Exemplo: a Luz pode ficar só com uma pessoa, enquanto o resto é dividido por 3.
- **Parcelas:** informe o valor **de cada parcela** e em quantas vezes. Se a compra é antiga, diga em *Mais opções* quantas parcelas já pagou.
  - Nos meses seguintes ela aparece sozinha (2/2, 3/3…). Não precisa copiar de um mês para o outro.
  - Quando chega a última parcela, o painel avisa.
- **Despesas fixas:** Netflix, Disney, aluguel, internet… entram em **todo** fechamento sem precisar lançar.
  - **Pular mês:** tira a fixa só de um fechamento.
  - **Aumentou o preço:** em **Ajustes → Despesas fixas**, use **Novo valor** na linha da despesa.
    - Escolha o mês a partir do qual o novo preço vale (o padrão é o próximo mês). Os meses anteriores continuam com o valor antigo.
    - A lista mostra o valor de hoje e o próximo aumento (ex.: "→ R$ 49,90 em jan/27").
    - O histórico de valores aparece na própria janela. Um aumento que ainda não começou pode ser desfeito no ✕.
    - Se você mudar o valor direto no formulário de uma fixa antiga, o novo valor vale a partir do mês atual.
- **Crédito/desconto:** marque "É crédito" (ex.: −R$ 100 de um estorno), e o valor abate da conta da pessoa.
- **Outros:** pessoas que só às vezes usam seu cartão (parentes, amigos…) ficam juntas no cartão *Outros*.
- **Recebi:** registre quanto a pessoa pagou. O status muda para *Pago*, *Parcial*, *Em aberto* ou *Atrasado*.
- **Cobrar:** abre o WhatsApp com a lista de gastos da pessoa, o total e a sua chave Pix (Ajustes).
- **Sobra do mês (Início):** vem do **Ano** (receitas − fixas − variáveis). Cadastre suas receitas lá.
- **Histórico:** mostra o gráfico dos últimos 12 fechamentos e o quadro **Já comprometido**, com quanto as parcelas e fixas já somam nos próximos 6 meses.
- **Exportar:**
  - CSV do fechamento ou de todos os lançamentos, que abre no Excel;
  - backup `.json`;
  - impressão / PDF do fechamento.

## Controle anual (menu **Ano**)

É a "Planilha de controle" do ano: receitas, despesas fixas e despesas variáveis (cartões) de janeiro a dezembro.

- O sistema calcula sozinho os totais, o **balanço** (receitas − fixas − variáveis) e o **acumulado**.
- **Digitar:** clique na célula e digite. **Enter** desce para a linha de baixo.
- **Colar do Excel:** selecione vários meses e linhas na sua planilha antiga, copie e cole numa célula. Tudo é preenchido de uma vez.
- **Linhas:** use **+ Linha** ou clique no nome de uma linha para editar. Dá para colocar cor e um detalhe (ex.: "fecha 05 · vence 12").
- **Linhas automáticas:** a linha pode puxar o valor sozinha do fechamento, em vez de você digitar.
  - **Total do fechamento:** use no cartão do dia 10.
  - **Minha parte do fechamento.**
  - **Recebido de uma pessoa:** por exemplo, a linha "Bruno" em receitas soma o que o Bruno pagou no mês pelo botão **Recebi**.
  - Essas células aparecem em itálico e não são editáveis.
- **Cartões automáticos:** cada cartão de **Ajustes → Cartões** tem sua linha em **Saída: despesas variáveis**, com o mesmo nome, cor, dias e ordem. Criou, renomeou ou mudou a cor em Ajustes, o Ano muda junto. Excluiu o cartão, a linha sai (se tiver valores digitados, ela fica).
- **Despesas fixas automáticas:** toda despesa fixa em que o **Você** participa entra sozinha em **Saída: despesas fixas**, com a sua parte de cada mês (inclusive os novos valores).
  - Se já existe uma linha com o mesmo nome (ex.: "Aluguel"), ela passa a puxar o valor. Os meses sem a fixa continuam com o que você digitou.
  - Clicar no nome abre a despesa fixa para editar.
  - Entram **todas**, inclusive as cobradas num cartão. Para não contar duas vezes, as linhas automáticas de cartão e de fechamento descontam essas fixas (ficam só com os gastos variáveis).
- **Exemplo:** **Carregar exemplo do ano** preenche o ano aberto com os valores da imagem.
- **Exportar CSV:** o ano inteiro sai no mesmo formato da planilha.

## Planilha

Cada aba guarda uma tabela:
- `Pessoas`, `Cartoes`, `Lancamentos`, `Fixas`, `Pagamentos`, `Ciclos` e `Ajustes`;
- `AnoLinhas` e `AnoValores`, usadas pelo controle anual.

- Um lançamento parcelado ocupa **uma linha só**. O sistema calcula em quais meses ele cai.
- Evite editar a coluna `id` direto na planilha.
