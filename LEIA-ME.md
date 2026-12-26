# Companheiro para Valor Idle (não oficial)

Extensão para o Chrome que acompanha o seu jogo em https://valoridle.com.br/. Ela é **somente leitura**.

## O que faz
Clique no botão **VC** (canto inferior esquerdo, dá para arrastar) ou use **Alt+C**. Abre uma janela grande; fecha no **×**, com **Esc** ou clicando no fundo escuro. No alto: fase atual, ouro e há quanto tempo o jogo gravou o save.

- **Início:** "Faça agora" (até 4 ações em ordem de importância, cada uma com um botão), poder, ouro, XP e ouro por hora, baús, fase, o seu time herói por herói, recarga dos baús, boosts e a lista do dia.
- **Kits:** o melhor conjunto de itens para a equipe (**Mais poder**, **Mais ouro** ou **Mais XP**), com opção de usar itens de heróis de fora. Itens fixados no jogo não saem do herói.
  - **Começar a equipar** (ou **Equipar este herói**): a janela fecha e uma barrinha mostra um passo por vez ("Coloque Calça Sombria +3 em Kael"), onde o item está e onde tocar, com o lugar contornado no jogo. Quando o jogo grava o save com o item no lugar, ela avança sozinha; "Já fiz / Próximo" passa na hora. Dá para voltar, sair, mudar a barra de canto ou arrastá-la. Se a página for recarregada, o guia volta pausado no mesmo passo. O plano vale 24 h e é descartado se a equipe ou a conta mudar. Quem equipa é sempre você.
- **Farm:** por objetivo. **Ouro/XP:** mede o rendimento real de cada fase enquanto você joga (mínimo de 5 minutos por fase), mostra o ranking e sugere fases para testar (para ouro, inclusive chefes mais fáceis, que podem render mais por terminarem mais rápido). **Testar estas fases** acompanha os 5 minutos de cada uma e diz a vencedora. **Baús:** o chefe de mundo mais fácil que ainda dá Dourado/Vermelho. **Peças:** a peça mais fraca e a masmorra que a dá.
- **Mercado:** com o Mercado do jogo aberto, lê os itens à venda **por ouro** e mostra quais melhoram algum herói, quanto, o preço pedido e se está barato ou caro. "Ir para o anúncio" fecha a janela e contorna o card; quem compra é você.
- **Evolução:** suas metas (com quanto falta) e o histórico: uma frase com o que mudou no período e o gráfico.
- **Ajustes:** cada aviso com a explicação de quando aparece, teste de notificação, exportar CSV e apagar histórico.

## O que não faz (de propósito)
Os termos do jogo proíbem bots e edição de save. Por isso a extensão **não joga por você**: não clica, não compra, não dá lance, não equipa, não abre baús, não muda o save e não faz pedidos de rede. Ela lê o save local, o número de poder e os anúncios que o jogo já mostra na tela. A única mudança na página é um **contorno dourado** (e rolar até ele), só depois de um clique seu em "Começar a equipar"/"Equipar este herói" (ou "Mostrar no jogo") ou "Ir para o anúncio". No guia, a tela só rola quando o alvo muda pela primeira vez ou quando você pede.

## Como instalar
1. Abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta `valor-idle-companheiro`.
4. Recarregue a aba do jogo (F5). Faça isso também sempre que atualizar a extensão.

## Limites
- **Guia de equipar:** depende de como o jogo desenha os botões. Se uma atualização mudar isso, a barrinha continua dizendo o que fazer, mas sem contorno. O avanço automático espera o save (até 30 s).
- **Sugestões de fase** não preveem tempo de batalha nem ganho por hora: só a medição diz qual é melhor.
- **Kits e Mercado** usam as fórmulas de poder do jogo, mas **pets e bônus de guild não entram**, e efeitos especiais de conjunto (como Eco Rúnico) não fazem parte do número Poder do jogo. Os kits são o melhor resultado de uma busca, não uma garantia de ótimo absoluto.
- **Mercado:** só vê os anúncios já carregados na página ("Ver mais anúncios" carrega mais) e só com o Mercado aberto. "Preço pedido" é o que o vendedor pede, não o preço de venda; a comparação usa só o que você já viu nos últimos 14 dias (no mínimo 5 anúncios parecidos). Anúncios em diamante são ignorados. Se o jogo mudar o desenho dos cards, a leitura para de funcionar.
- **Farm:** o ouro medido inclui o que entrar no período (baús, recompensas); intervalos com venda, derrota ou troca de fase ficam de fora. Bônus de evento e bênção não são separados. Mudou o poder da equipe em mais de 15%, a fase é medida de novo.
- Só funciona com a aba do jogo aberta. Com a aba em segundo plano, o Chrome pode atrasar as leituras em cerca de 1 minuto.
- O jogo grava o save a cada 30 s; os números têm esse atraso.
- "Ouro ganho" soma as entradas entre saves: vendas contam; gastos no mesmo intervalo reduzem o valor contado.
- "XP ganha" é o maior ganho entre os heróis da equipe (XP transferida de outro herói ou de itens também entra).
- Metas de nível vão até o 301, o fim da tabela de XP incluída.
- Intervalos de mais de 5 minutos sem save (jogo fechado) ficam fora das médias.
- As tabelas do jogo (XP, fases, recomendações) foram copiadas da versão atual; uma atualização pode deixá-las desatualizadas.
- "Chefe fácil demais" depende do poder visível na tela.
- Não é afiliada nem aprovada pelos donos do jogo.

## Privacidade
Tudo fica no seu navegador (`chrome.storage.local`), inclusive os preços vistos no Mercado (14 dias). Nada é enviado. Permissões: `storage` (guardar o histórico) e `notifications` (avisos). Remover a extensão apaga os dados.

## Testes
`node --test` dentro da pasta.
