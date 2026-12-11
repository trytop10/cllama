// Help copy — Brazilian Portuguese (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Análise profunda entrega a página atual a uma «receita» e guarda o resultado como cartão. Uma receita é apenas um prompt escrito: «resuma isto», «o que o autor realmente quer», «liste todos os números do texto».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Botões de receita em cima, resultados anteriores embaixo. Em janela estreita a barra vai para baixo.')}

      <h3>Como rodar uma análise</h3>
      <ol>
        <li>Abra no navegador a página que quer examinar — o cllama lê a <strong>aba ativa</strong>.</li>
        <li>Clique no ícone de estrela da barra de navegação para abrir a «Análise profunda».</li>
        <li>Clique em uma receita no topo e espere o resultado aparecer embaixo.</li>
      </ol>
      <p>Esses botões vêm de «Receitas de Análise». Clique nos três traços no canto superior esquerdo: o menu tem «Receitas de Análise» e «Âncora de Conteúdo», onde você cria receitas e edita prompts. Salve, volte para a visão de análise e os botões já estão atualizados. Para tratar só um parágrafo, selecione o texto, clique com o botão direito → <strong>Deep Insight</strong> → escolha uma receita; o que é enviado é a seleção.</p>

      <h3>Receitas de Análise</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Uma receita é um botão. À direita de cada cartão ficam editar, compartilhar e excluir.')}
      <ul>
        <li>«Adicionar» pede um nome e um prompt. «Importar» aceita um link de uma página de compartilhamento do site.</li>
        <li>As receitas incluídas podem ser editadas, mas não compartilhadas. Os nomes têm limite de tamanho, cerca de 50 caracteres.</li>
        <li>Um prompt pode usar <code>\${doc.title}</code>, <code>\${doc.url}</code> e <code>\${doc.content}</code>. Sem as variáveis, o título e o texto da página são anexados no fim.</li>
        <li>Se a receita estiver ligada a um modelo de imagem, o prompt é uma instrução de desenho e o resultado é um cartão de imagem.</li>
      </ul>

      <h3>Quando a página é uma bagunça</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Uma regra significa «para esta URL, pegue só esta parte».')}
      <p>Algumas páginas contam menu, anúncios, recomendações e comentários como parte do artigo, e o modelo lê o que vier junto. Dê a essa URL um seletor CSS em «Âncora de Conteúdo» e, a partir daí, só o que o seletor alcança é enviado. O seletor sai das ferramentas de desenvolvedor do navegador: clique com o botão direito no elemento → Copiar → Copiar seletor.</p>


      <h3>Parâmetros de análise</h3>
      ${figure('settings-params', 'Insight parameters page', 'Afeta só a Análise profunda; o modelo escolhido no chat nunca chega aqui.')}
      <p>Escolha a fonte de dados em «IA de Insight», ajuste temperatura, top_p e se o modelo pode pensar, e salve. Deixar vazio significa o provedor padrão.</p>

      <h3>Quanto tempo os resultados ficam</h3>
      <p>Até 1000 cartões; acima disso os mais antigos são descartados automaticamente.</p>
      <p>Em uma janela larga, estas três páginas (Receitas de insight, Âncoras de conteúdo e Parâmetros de insight) ficam na barra de navegação, logo abaixo do ícone de Configurações: ela lista só as páginas da visão atual, um clique cada. Em janelas estreitas continuam atrás do ☰.</p>
    `
  },

  chat: {
    html: `
      <p>O chat do cllama é mais que uma caixa de texto. Você cria seus próprios cenários: um cenário reúne personagens, um prompt e uma ligação de modelo. Com personagens no cenário você conversa no modo comparação («Compare») ou mesa-redonda («Roundtable»). Um cenário também pode aprender «notas» refletindo sobre a própria conversa, e você pode anexar Skills e ferramentas MCP para o modelo ler páginas e chamar serviços externos.</p>

      <h3>Cenários</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Um cartão é um cenário. No canto superior direito: compartilhar, editar e excluir.')}
      <ul>
        <li><strong>Onde trocar</strong>: o título na barra superior do chat é o menu de cenários — abra e escolha outro. O último item, «Gerenciar cenários», abre esta página na visão de chat.</li>
        <li><strong>Onde gerenciar</strong>: a página Cenários na visão de chat — o atalho da barra sob o ícone de Configurações ou «Gerenciar cenários» no menu do título.</li>
        <li><strong>Como definir</strong>: «Adicionar» cria um. O lápis no cartão edita nome, prompt, personagens, modo de discussão, modelo ligado e a dica de exemplo. «Duplicar» acrescenta uma cópia do mesmo conteúdo com outro modo.</li>
        <li><strong>Três modos</strong>: personagem único; comparação (cada personagem responde à mesma mensagem sem ver os outros); mesa-redonda (um modelo juiz escolhe quem fala, um por vez). A mesa-redonda precisa de um «Modelo juiz padrão» (modelo juiz padrão) em Configurações → Provedores de API, e ele deve ser um modelo de decisão.</li>
        <li><strong>Personagens</strong>: um nome e um prompt, cada um com modelo opcional. No chat você os chama com <kbd>@</kbd>: um personagem citado só responde às mensagens dirigidas a ele.</li>
        <li><strong>Dica de exemplo</strong>: a linha que aparece numa conversa vazia. Edite aqui.</li>
      </ul>

      <h3>Conversas</h3>
      <ul>
        <li>Clique nos três traços no canto superior esquerdo para abrir a lista: agrupada por cenário, um clique troca, o lápis renomeia, a lixeira apaga uma linha. A lixeira ao lado do nome do grupo apaga todas as conversas desse cenário.</li>
        <li>«Novo chat» na barra de ferramentas começa uma conversa nova e deixa a antiga na lista. «Excluir este chat» remove a atual; não é só limpar as mensagens.</li>
        <li>As conversas recebem por padrão o nome da hora de criação.</li>
      </ul>

      <h3>Símbolos que você pode digitar</h3>
      <table class="help-table">
        <thead><tr><th>Digita</th><th>Faz</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>No começo da caixa, abre a lista de Skills: «Escolher Skill automaticamente» e «Sem Skill» no topo. Setas para mover, <kbd>Enter</kbd> ou <kbd>Tab</kbd> para escolher, <kbd>Esc</kbd> para fechar.</td></tr>
          <tr><td><kbd>/nome texto</kbd></td><td>Envia uma mensagem com esse Skill fixado. <kbd>/nome</kbd> sozinho só o seleciona (se o Skill tiver mensagem inicial, ela é preenchida na caixa).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Faz a IA reler esta conversa e extrair regras que valha a pena guardar. É preciso um cenário selecionado e pelo menos uma pergunta com resposta.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Chamar um personagem em um cenário com vários: digite @ no começo e escolha.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Enviar. <kbd>Shift</kbd>+<kbd>Enter</kbd> ou <kbd>Ctrl</kbd>+<kbd>Enter</kbd> quebra a linha.</td></tr>
        </tbody>
      </table>

      <h3>Ícones da barra de ferramentas</h3>
      <table class="help-table">
        <thead><tr><th>Ícone</th><th>Ao clicar</th></tr></thead>
        <tbody>
          <tr><td>Novo chat</td><td>Começa uma conversa nova; a antiga fica na lista.</td></tr>
          <tr><td>Lixeira (num grupo de cenário)</td><td>Apaga <strong>esta conversa</strong> e salta para a que restar.</td></tr>
          <tr><td>Lupa</td><td>Buscar, também <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. O escopo pode ser esta conversa, este cenário ou todos.</td></tr>
          <tr><td>Estrela</td><td>Favoritos. O que é guardado é um retrato da resposta, então apagar a conversa não perde nada.</td></tr>
          <tr><td>Download</td><td>Exporta a conversa inteira em HTML ou PDF (o PDF passa pela impressão do navegador).</td></tr>
          <tr><td>Clipe</td><td>Anexar arquivos. Precisa de «multimodal» no modelo; modelos de imagem só aceitam imagens.</td></tr>
          <tr><td>Peixe</td><td>Modo sem memória: esta mensagem não leva histórico. Lembrado por cenário.</td></tr>
          <tr><td>Controles deslizantes</td><td>Troca rápida de modelo, temperatura e se o modelo pode pensar.</td></tr>
          <tr><td>Setas para cima/baixo</td><td>Recolher ou expandir todas as respostas longas.</td></tr>
          <tr><td>i num círculo</td><td>A página inicial e o código-fonte da extensão.</td></tr>
        </tbody>
      </table>

      <h3>Botões sobre uma resposta</h3>
      <p>Passe o mouse sobre uma resposta do assistente e quatro ícones pequenos aparecem à direita do cabeçalho: <strong>copiar</strong>, <strong>favoritar</strong> (estrela cheia significa salva), <strong>baixar</strong> (só esta resposta: sem título e sem rodapé) e <strong>excluir</strong>. Sob cada resposta fica o uso de tokens; um valor com <code>≈</code> é estimativa feita durante o streaming.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Uma linha por Skill: descrição e ferramentas permitidas sob o nome.')}
      <ul>
        <li>Um Skill é um prompt fixo mais uma lista branca de ferramentas. Digite <kbd>/</kbd> no começo da caixa para escolher um; a escolha aparece na cápsula sobre a caixa, e o ícone de varinha acima abre esta página.</li>
        <li>«Escolher Skill automaticamente» deixa o modelo decidir; «Sem Skill» não injeta nada. A escolha vale só para esta conversa — outra mantém a dela.</li>
        <li>Botões da página: o ícone de download importa um Skill do site, ＋ cria um, o lápis edita, a lixeira exclui (um Skill incluído apagado não volta sozinho). «Máximo de rodadas de ferramentas por resposta» (rodadas de ferramentas por resposta) limita quantas rodadas uma resposta pode usar: 6 por padrão, no máximo 20.</li>
      </ul>

      <h3>Servidores MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'As ferramentas são registradas como mcp_*; o modelo só as chama se um Skill permitir.')}
      <ul>
        <li>«Adicionar servidor» pede um nome e um endereço Streamable HTTP. Servidores só com stdio precisam de um proxy HTTP antes. «Import MCP from website» aceita uma configuração que alguém compartilhou.</li>
        <li>O ícone de plugue numa linha testa a conexão e lista as ferramentas, seus parâmetros e suas visualizações interativas. Compartilhar, lápis e lixeira ao lado publicam no site, editam e excluem.</li>
        <li>Uma ferramenta MCP só é utilizável quando um Skill a permite. O caminho mais simples é marcar «Usar também como Skill» no servidor: o cllama passa a expor um Skill com todas as ferramentas dele, escolhido com <kbd>/</kbd>.</li>
        <li>Ferramentas que gravam dados ou chamam serviços externos pedem confirmação antes: permitir uma vez, permitir sempre nesta conversa ou recusar. Sem resposta em cinco minutos conta como recusa.</li>
        <li>«Renderizar visualizações ao reabrir uma conversa» decide se as visualizações de conversas antigas carregam sozinhas. «Depurar aplicativos interativos» acrescenta ao pé do cartão o console e o registro de handshake da visualização; «Abrir o depurador de MCP Apps» é uma página separada onde você cola o HTML de uma visualização e roda isolado.</li>
      </ul>

      <h3>Histórico de execução</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Cada chamada de ferramenta deixa um registro; falhas ficam em vermelho.')}
      <ul>
        <li>Três menus filtram por origem, status e Skill; a caixa de busca à direita encontra nomes de ferramentas, argumentos e erros.</li>
        <li>«Copy all» copia o que está filtrado na ordem da tela. «Clear history» apaga tudo. «Copy» numa linha copia só aquela.</li>
        <li>O texto pequeno sob uma resposta é só o aviso daquele turno — para reler o percurso inteiro, venha aqui.</li>
      </ul>

      <h3>Gerar e editar imagens</h3>
      <ul>
        <li>Configure primeiro um modelo de imagem: Configurações → Provedores de API → adicionar provedor, tipo OpenRouter, tipo de modelo «Geração de imagens», cole a chave de API e escolha um modelo de imagem.</li>
        <li>Selecione esse provedor no chat e basta descrever o que você quer — não precisa de comando.</li>
        <li>Para ajustar: cada imagem gerada tem <strong>uma caixa no canto superior esquerdo</strong> que significa «usar esta como entrada da próxima rodada»; a mais recente já vem marcada. Depois digite «deixe o fundo à noite» e envie — a imagem vai junto.</li>
        <li>Você também pode anexar sua própria imagem de referência com o clipe. As marcações são limpas após um turno bem-sucedido e mantidas após um erro, para tentar de novo sem custo.</li>
        <li>Vídeo ainda não está implementado; ao enviar, o cllama avisa em vez de cair silenciosamente para texto.</li>
      </ul>

      <h3>Notas aprendidas</h3>
      <ol>
        <li>Clique no botão de reflexão da barra de ferramentas ou digite <kbd>/evolve</kbd>.</li>
        <li>A IA lista algumas regras que vale guardar — ou diz que desta vez não há nada.</li>
        <li>Marque as que quiser e clique em «Importar»; só então elas são salvas.</li>
        <li>Elas pertencem ao cenário atual e são injetadas como material de referência a cada rodada, nunca executadas como instruções. Você pode ler, apagar ou desligar a injeção quando quiser.</li>
      </ol>
      <p>Em uma janela larga, o ícone de lista sob o ícone de Configurações abre esta lista de sessões direto; em janelas estreitas ela continua atrás do ☰. Cenários, Skills, MCP e o histórico de execuções ficam no mesmo grupo.</p>
    `
  },

  settings: {
    html: `
      <h3>Provedores de API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Um tipo de provedor pode ter várias entradas; a estrela decide qual é a padrão.')}
      <p>Clique em ＋ para adicionar: escolha o tipo, preencha endereço e chave, marque capacidades, escolha o tipo de modelo. O diálogo também busca a lista de modelos; nos modelos de imagem dá para definir o tamanho padrão ali mesmo.</p>
      <p>A estrela num cartão o torna padrão (ele passa a levar a etiqueta Default), o lápis edita, a lixeira exclui. «Multimodal» controla anexos, «suporta chamadas de ferramentas» decide se uma lista de ferramentas vai no pedido — a Anthropic sempre usa ferramentas nativas, então não há nada a marcar. O «Modelo juiz padrão» no pé da página é o que os cenários de mesa-redonda usam, e precisa ser um modelo de decisão.</p>

      <h3>Conta</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'O token só é enviado ao site.')}
      <p>Cole o token gerado na página de conta do site e salve. «Testar» verifica se ele ainda vale; «Limpar» o remove. «Ver informações da conta» abre sua página de conta no site.</p>

      <h3>Backup local</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Marque as categorias a empacotar; à direita aparece o tamanho aproximado de cada uma.')}
      <p>Marque categorias e «Back up locally» baixa um JSON, ou «Back up now» envia para a nuvem (é preciso ter um token de conta configurado). No pé da página aparece quanto os dados locais ocupam.</p>

      <h3>Restauração</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importar sobrescreve os dados das categorias correspondentes.')}
      <p>Escolha um arquivo para importar, ou restaure da nuvem. Se se arrepender, «Undo last restore» volta ao estado imediatamente anterior.</p>

      <h3>Outros</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'As duas opções afetam apenas a barra de navegação da interface unificada.')}
      <p>A barra fica à direita por padrão e pode ir para a esquerda. «Mostrar os nomes sob os ícones» mantém os rótulos visíveis; por padrão a barra mostra só ícones e os nomes aparecem ao passar o mouse. Em janela estreita a barra fica embaixo e a opção de posição não faz nada.</p>

      <p class="doc-foot">Skills, MCP, cenários e histórico de execução estão em «Chat»; receitas de análise e âncora de conteúdo, em «Análise».</p>
    `
  }
};
