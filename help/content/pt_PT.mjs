// Help copy — European Portuguese (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>A Análise profunda entrega a página atual a uma «receita» e guarda o resultado como cartão. Uma receita é apenas um prompt escrito: «resume isto», «o que o autor quer realmente», «lista todos os números do texto».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Botões de receita em cima, resultados anteriores em baixo. Numa janela estreita a barra passa para baixo.')}

      <h3>Como lançar uma análise</h3>
      <ol>
        <li>Abre no navegador a página que queres examinar — o cllama lê o <strong>separador ativo</strong>.</li>
        <li>Clica no ícone de estrela da barra de navegação para abrir a «Análise profunda».</li>
        <li>Clica numa receita em cima e espera que o resultado apareça em baixo.</li>
      </ol>
      <p>Estes botões vêm das «Receitas de Análise». Clica nos três traços no canto superior esquerdo: o menu tem «Receitas de Análise» e «Âncora de Conteúdo», onde crias receitas e editas prompts. Guarda, volta à vista de análise e os botões já estão atualizados. Para tratar apenas um parágrafo, seleciona esse texto, clica com o botão direito → <strong>Deep Insight</strong> → escolhe uma receita; o que é enviado é a seleção.</p>

      <h3>Receitas de Análise</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Uma receita é um botão. À direita de cada cartão ficam editar, partilhar e eliminar.')}
      <ul>
        <li>«Adicionar» pede um nome e um prompt. «Importar» aceita uma ligação de uma página de partilha do site.</li>
        <li>As receitas incluídas podem ser editadas, mas não partilhadas. Os nomes têm limite de tamanho, cerca de 50 caracteres.</li>
        <li>Um prompt pode usar <code>\${doc.title}</code>, <code>\${doc.url}</code> e <code>\${doc.content}</code>. Sem as variáveis, o título e o texto da página são anexados no fim.</li>
        <li>Se a receita estiver ligada a um modelo de imagem, o prompt é uma instrução de desenho e o resultado é um cartão de imagem.</li>
      </ul>

      <h3>Quando a página é uma confusão</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Uma regra significa «para este URL, apanha só esta parte».')}
      <p>Há páginas que contam menu, publicidade, recomendações e comentários como artigo, e o modelo lê o que vier junto. Dá a esse URL um seletor CSS em «Âncora de Conteúdo» e, a partir daí, só o que o seletor alcança é enviado. O seletor obtém-se nas ferramentas de programador do navegador: clicar com o botão direito no elemento → Copiar → Copiar seletor.</p>


      <h3>Parâmetros de análise</h3>
      ${figure('settings-params', 'Insight parameters page', 'Só afeta a Análise profunda; o modelo escolhido na conversa nunca chega aqui.')}
      <p>Escolhe a fonte de dados em «IA de Insight», ajusta a temperatura, o top_p e se o modelo pode pensar, e guarda. Deixar vazio significa o fornecedor predefinido.</p>

      <h3>Quanto tempo ficam os resultados</h3>
      <p>Até 1000 cartões; acima disso os mais antigos são descartados automaticamente.</p>
      <p>Numa janela larga, estas três páginas (Receitas de insight, Âncoras de conteúdo e Parâmetros de insight) ficam na barra de navegação, logo abaixo do ícone de Definições: ela lista apenas as páginas da vista atual, um clique cada. Em janelas estreitas continuam atrás do ☰.</p>
    `
  },

  chat: {
    html: `
      <p>A conversa do cllama é mais do que uma caixa de texto. Podes criar os teus cenários: um cenário junta personagens, um prompt e uma ligação a um modelo. Com personagens no cenário conversas no modo comparação («Compare») ou mesa-redonda («Roundtable»). Um cenário também pode aprender «notas» ao refletir sobre a própria conversa, e podes anexar Skills e ferramentas MCP para o modelo ler páginas e chamar serviços externos.</p>

      <h3>Cenários</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Um cartão é um cenário. No canto superior direito: partilhar, editar e eliminar.')}
      <ul>
        <li><strong>Onde trocar</strong>: o título na barra superior da conversa é o menu de cenários — abre-o e escolhe outro. O último item, «Gerir cenários», abre esta página na vista de conversa.</li>
        <li><strong>Onde gerir</strong>: a página Cenários na vista de conversa — o atalho da barra sob o ícone de Definições ou «Gerir cenários» no menu do título.</li>
        <li><strong>Como definir</strong>: «Adicionar» cria um. O lápis no cartão edita nome, prompt, personagens, modo de discussão, modelo ligado e a dica de exemplo. «Duplicar» acrescenta uma cópia do mesmo conteúdo com outro modo.</li>
        <li><strong>Três modos</strong>: personagem único; comparação (cada personagem responde à mesma mensagem sem ver os outros); mesa-redonda (um modelo juiz escolhe quem fala, um de cada vez). A mesa-redonda exige um «Modelo juiz predefinido» (modelo juiz predefinido) em Definições → Fornecedores de API, e tem de ser um modelo de decisão.</li>
        <li><strong>Personagens</strong>: um nome e um prompt, cada um com modelo opcional. Na conversa chamas por <kbd>@</kbd>: um personagem nomeado só responde às mensagens dirigidas a ele.</li>
        <li><strong>Dica de exemplo</strong>: a linha que aparece numa conversa vazia. Edita-se aqui.</li>
      </ul>

      <h3>Conversas</h3>
      <ul>
        <li>Clica nos três traços no canto superior esquerdo para abrir a lista: agrupada por cenário, um clique troca, o lápis renomeia, o caixote do lixo elimina uma linha. O caixote ao lado do nome do grupo elimina todas as conversas desse cenário.</li>
        <li>«Novo chat» na barra de ferramentas começa uma conversa nova e deixa a antiga na lista. «Eliminar este chat» remove a atual; não é apenas limpar as mensagens.</li>
        <li>As conversas recebem por predefinição o nome da hora de criação.</li>
      </ul>

      <h3>Símbolos que podes escrever</h3>
      <table class="help-table">
        <thead><tr><th>Escreves</th><th>Faz</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>No início da caixa, abre a lista de Skills: «Escolher Skill automaticamente» e «Sem Skill» no topo. Setas para mover, <kbd>Enter</kbd> ou <kbd>Tab</kbd> para escolher, <kbd>Esc</kbd> para fechar.</td></tr>
          <tr><td><kbd>/nome texto</kbd></td><td>Envia uma mensagem com esse Skill fixado. <kbd>/nome</kbd> sozinho apenas o seleciona (se o Skill tiver mensagem inicial, é preenchida na caixa).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Faz a IA reler esta conversa e extrair regras que valha a pena guardar. É preciso um cenário selecionado e pelo menos uma pergunta com resposta.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Chamar um personagem num cenário com vários: escreve @ no início e escolhe.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Enviar. <kbd>Shift</kbd>+<kbd>Enter</kbd> ou <kbd>Ctrl</kbd>+<kbd>Enter</kbd> muda de linha.</td></tr>
        </tbody>
      </table>

      <h3>Ícones da barra de ferramentas</h3>
      <table class="help-table">
        <thead><tr><th>Ícone</th><th>Ao clicar</th></tr></thead>
        <tbody>
          <tr><td>Novo chat</td><td>Começa uma conversa nova; a antiga fica na lista.</td></tr>
          <tr><td>Caixote (num grupo de cenário)</td><td>Elimina <strong>esta conversa</strong> e passa para a que restar.</td></tr>
          <tr><td>Lupa</td><td>Pesquisar, também <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. O âmbito pode ser esta conversa, este cenário ou todos.</td></tr>
          <tr><td>Estrela</td><td>Favoritos. O que fica guardado é um retrato da resposta, por isso eliminar a conversa não o perde.</td></tr>
          <tr><td>Transferir</td><td>Exporta a conversa inteira em HTML ou PDF (o PDF passa pela impressão do navegador).</td></tr>
          <tr><td>Clipe</td><td>Anexar ficheiros. Precisa de «multimodal» no modelo; modelos de imagem só aceitam imagens.</td></tr>
          <tr><td>Peixe</td><td>Modo sem memória: esta mensagem não leva histórico. Guardado por cenário.</td></tr>
          <tr><td>Deslizadores</td><td>Mudança rápida de modelo, temperatura e se o modelo pode pensar.</td></tr>
          <tr><td>Setas para cima/baixo</td><td>Recolher ou expandir todas as respostas longas.</td></tr>
          <tr><td>i dentro de um círculo</td><td>A página inicial e o código-fonte da extensão.</td></tr>
        </tbody>
      </table>

      <h3>Botões sobre uma resposta</h3>
      <p>Passa o rato sobre uma resposta do assistente e aparecem quatro ícones pequenos à direita do cabeçalho: <strong>copiar</strong>, <strong>favoritar</strong> (estrela cheia significa guardada), <strong>transferir</strong> (só esta resposta: sem título e sem rodapé) e <strong>eliminar</strong>. Em baixo de cada resposta fica o uso de tokens; um valor com <code>≈</code> é uma estimativa feita durante o streaming.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Uma linha por Skill: descrição e ferramentas permitidas por baixo do nome.')}
      <ul>
        <li>Um Skill é um prompt fixo mais uma lista de ferramentas permitidas. Escreve <kbd>/</kbd> no início da caixa para escolher um; a escolha aparece na cápsula acima da caixa, e o ícone de varinha acima abre esta página.</li>
        <li>«Escolher Skill automaticamente» deixa o modelo decidir; «Sem Skill» não injeta nada. A escolha vale só para esta conversa — outra mantém a sua.</li>
        <li>Botões da página: o ícone de transferência importa um Skill do site, ＋ cria um, o lápis edita, o caixote elimina (um Skill incluído eliminado não volta sozinho). «Máximo de rondas de ferramentas por resposta» (rondas de ferramentas por resposta) limita quantas rondas uma resposta pode usar: 6 por predefinição, no máximo 20.</li>
      </ul>

      <h3>Servidores MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'As ferramentas são registadas como mcp_*; o modelo só as chama se um Skill o permitir.')}
      <ul>
        <li>«Adicionar servidor» pede um nome e um endereço Streamable HTTP. Servidores que só falam stdio precisam primeiro de um proxy HTTP. «Import MCP from website» aceita uma configuração que alguém partilhou.</li>
        <li>O ícone de ficha numa linha testa a ligação e lista as ferramentas, os seus parâmetros e as suas vistas interativas. Partilhar, lápis e caixote ao lado publicam no site, editam e eliminam.</li>
        <li>Uma ferramenta MCP só é utilizável quando um Skill a permite. O caminho mais simples é marcar «Utilizar também como Skill» no servidor: o cllama passa a expor um Skill com todas as ferramentas dele, escolhido com <kbd>/</kbd>.</li>
        <li>Ferramentas que escrevem dados ou chamam serviços externos pedem confirmação antes: permitir uma vez, permitir sempre nesta conversa ou recusar. Sem resposta em cinco minutos conta como recusa.</li>
        <li>«Apresentar vistas interativas ao reabrir uma conversa» decide se as vistas de conversas antigas carregam sozinhas. «Depurar aplicações interativas» acrescenta ao fundo do cartão a consola e o registo de handshake da vista; «Abrir o depurador de MCP Apps» é uma página separada onde podes colar o HTML de uma vista e executá-la isolada.</li>
      </ul>

      <h3>Histórico de execução</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Cada chamada de ferramenta deixa um registo; as falhas ficam a vermelho.')}
      <ul>
        <li>Três menus filtram por origem, estado e Skill; a caixa de pesquisa à direita encontra nomes de ferramentas, argumentos e erros.</li>
        <li>«Copy all» copia o que está filtrado pela ordem do ecrã. «Clear history» apaga tudo. «Copy» numa linha copia apenas essa.</li>
        <li>O texto pequeno por baixo de uma resposta é só o aviso desse turno — para reler o percurso completo, vem aqui.</li>
      </ul>

      <h3>Gerar e editar imagens</h3>
      <ul>
        <li>Configura primeiro um modelo de imagem: Definições → Fornecedores de API → adicionar fornecedor, tipo OpenRouter, tipo de modelo «Geração de imagens», cola a chave de API e escolhe um modelo de imagem.</li>
        <li>Seleciona esse fornecedor na conversa e basta descrever o que queres — não é preciso comando.</li>
        <li>Para ajustar: cada imagem gerada tem <strong>uma caixa no canto superior esquerdo</strong> que significa «usar esta como entrada da próxima ronda»; a mais recente já vem marcada. Depois escreve «põe o fundo à noite» e envia — a imagem vai junto.</li>
        <li>Também podes anexar a tua própria imagem de referência com o clipe. As marcações são limpas após um turno bem-sucedido e mantidas após uma falha, para tentar de novo sem custo.</li>
        <li>Vídeo ainda não está implementado; ao enviar, o cllama diz isso em vez de cair em silêncio para texto.</li>
      </ul>

      <h3>Notas aprendidas</h3>
      <ol>
        <li>Clica no botão de reflexão da barra de ferramentas ou escreve <kbd>/evolve</kbd>.</li>
        <li>A IA lista algumas regras que vale a pena guardar — ou diz que desta vez não há nada.</li>
        <li>Marca as que queres e clica em «Importar»; só então ficam guardadas.</li>
        <li>Pertencem ao cenário atual e são injetadas como material de referência a cada ronda, nunca executadas como instruções. Podes lê-las, eliminá-las ou desligar a injeção a qualquer momento.</li>
      </ol>
      <p>Numa janela larga, o ícone de lista sob o ícone de Definições abre esta lista de sessões diretamente; em janelas estreitas continua atrás do ☰. Cenários, Skills, MCP e o histórico de execuções ficam no mesmo grupo.</p>
    `
  },

  settings: {
    html: `
      <h3>Fornecedores de API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Um tipo de fornecedor pode ter várias entradas; a estrela decide qual é a predefinida.')}
      <p>Clica em ＋ para adicionar: escolhe o tipo, preenche endereço e chave, marca capacidades, escolhe o tipo de modelo. A caixa de diálogo também vai buscar a lista de modelos; nos modelos de imagem podes definir ali o tamanho predefinido.</p>
      <p>A estrela num cartão torna-o predefinido (passa a levar a etiqueta Default), o lápis edita, o caixote elimina. «Multimodal» controla os anexos, «suporta chamadas de ferramentas» decide se uma lista de ferramentas vai no pedido — a Anthropic usa sempre ferramentas nativas, por isso não há nada a marcar. O «Modelo juiz predefinido» no fundo da página é o que os cenários de mesa-redonda usam, e tem de ser um modelo de decisão.</p>

      <h3>Conta</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'O token só é enviado para o site.')}
      <p>Cola o token gerado na página de conta do site e guarda. «Testar» verifica se ainda serve; «Limpar» remove-o. «Ver informações da conta» abre a tua página de conta no site.</p>

      <h3>Cópia de segurança</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Marca as categorias a empacotar; à direita aparece o tamanho aproximado de cada uma.')}
      <p>Marca categorias e «Back up locally» transfere um JSON, ou «Back up now» envia-o para a nuvem (é preciso ter um token de conta configurado). No fundo da página vês quanto ocupam os dados locais.</p>

      <h3>Reposição</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importar substitui os dados das categorias correspondentes.')}
      <p>Escolhe um ficheiro para importar, ou repõe a partir da nuvem. Se te arrependeres, «Undo last restore» volta ao estado imediatamente anterior.</p>

      <h3>Outros</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Ambas as opções só afetam a barra de navegação da interface unificada.')}
      <p>A barra fica à direita por predefinição e pode passar para a esquerda. «Mostrar os nomes sob os ícones» mantém os rótulos visíveis; por predefinição a barra mostra só ícones e os nomes aparecem ao passar o rato. Numa janela estreita a barra fica em baixo e a opção de posição não faz nada.</p>

      <p class="doc-foot">Skills, MCP, cenários e histórico de execução estão em «Conversa»; receitas de análise e âncora de conteúdo, em «Análise».</p>
    `
  }
};
