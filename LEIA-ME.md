# Companheiro para Valor Idle (não oficial)

Extensão para o Chrome que acompanha o seu jogo em https://valoridle.com.br/. Ela lê o jogo e mostra sugestões; as únicas ações que pode fazer sozinha, quando você manda, são trocar itens e habilidades e montar o time de comida na fase dele.

## O que faz
Clique no botão **VC** (canto inferior esquerdo, dá para arrastar) ou use **Alt+C**. Abre uma janela grande; fecha no **×**, com **Esc** ou clicando no fundo escuro. No alto: fase atual, ouro e há quanto tempo o jogo gravou o save.

- **Início:** "Faça agora" (até 4 ações em ordem de importância, cada uma com um botão), poder, ouro, XP e ouro por hora, baús, fase, o seu time herói por herói, recarga dos baús, boosts e a lista do dia.
- **Kits:** o melhor conjunto de itens para a equipe (**Avançar de fase**, **Farmar ouro** ou **Farmar XP**), com as 2 habilidades recomendadas de cada herói, com opção de usar itens de heróis de fora. Itens fixados no jogo não saem do herói.
  - **Começar passo a passo** (ou **Fazer só este herói**): a janela fecha e uma barrinha mostra um passo por vez ("Coloque Calça Sombria +3 em Kael"), onde o item está e onde tocar, com o lugar contornado no jogo. Quando o jogo grava o save com o item no lugar, ela avança sozinha; tocar em Equipar no jogo passa na hora, e "Próximo" deixa para depois (no fim aparece o que faltou). Dá para voltar, sair, mudar a barra de canto ou arrastá-la. Se a página for recarregada, o guia volta pausado no mesmo passo. O plano vale 24 h e é descartado se a equipe ou a conta mudar. Quem equipa é sempre você.
- **Itens:** analisa os itens livres do inventário para um herói (o mais forte, ou o que você escolher): a melhor combinação e uma resposta por item. Só usa itens livres; não tira nada dos colegas.
- **Heróis:** o melhor time de 5 para avançar, com o motivo de cada troca, o papel de cada um e o que fazer com quem ficou de fora. A nota (`VC_TEAM` em `builds.js`) saiu de times simulados com o código de dezembro de 2026 e não prevê combinações especiais entre dois personagens.
- **Comida:** plano de Transferência de EXP (quem doa, com qual porcentagem, custo em ouro e nível final), escolha de quem recebe, treino de um doador na expedição Invasão da Selva, heróis à venda por ouro em ordem de XP por ouro e lista de doadores com **Guardar**. As escolhas ficam salvas por conta. Não transfere nem compra nada.
  - **Time de comida:** monta a equipe (quem recebe, quem carrega, quem vira comida), acha a fase que dá mais XP por hora com 90% ou mais de chance de vitória e mostra o tempo de cada nível. **Montar o time e ir para a fase** aperta os botões do jogo por você, e **Voltar ao time de antes** desfaz.
- **Farm:** por objetivo. **Ouro/XP:** mede o rendimento real de cada fase enquanto você joga (mínimo de 5 minutos por fase), mostra o ranking e sugere fases para testar (para ouro, inclusive chefes mais fáceis, que podem render mais por terminarem mais rápido). **Testar estas fases** acompanha os 5 minutos de cada uma e diz a vencedora. **Baús:** o chefe de mundo mais fácil que ainda dá Dourado/Vermelho. **Peças:** a peça mais fraca e a masmorra que a dá.
- **Mercado:** com o Mercado do jogo aberto, lê os itens à venda **por ouro** e mostra quais melhoram algum herói, quanto, o preço pedido e se está barato ou caro. "Ir para o anúncio" fecha a janela e contorna o card; quem compra é você.
- **Evolução:** suas metas (com quanto falta) e o histórico: uma frase com o que mudou no período e o gráfico.
- **Ajustes:** cada aviso com a explicação de quando aparece, teste de notificação, exportar CSV e apagar histórico.

## O que não faz (de propósito)
Os termos do jogo proíbem bots e edição de save. A extensão não luta, não compra, não vende, não dá lance, não abre baús, não edita o save e não faz pedidos de rede. A exceção é o **Fazer tudo sozinho** (e **Fazer sozinho** na barrinha): depois de um clique seu, aperta os botões do jogo só para trocar itens e habilidades. O **Montar o time e ir para a fase**, na aba Comida, faz o mesmo para trocar heróis, passar os itens, desligar "Avançar sozinho" e escolher a fase. É opcional, e as regras do jogo proíbem bots para ganhar vantagem, e a punição pode chegar ao fechamento da conta. O uso é por sua conta e risco. Ela lê o save local, o número de poder e os anúncios que o jogo já mostra na tela. Fora isso, a única mudança na página é um **contorno rosa** (e rolar até ele), só depois de um clique seu em "Começar passo a passo"/"Fazer só este herói" (ou "Mostrar no jogo") ou "Ir para o anúncio". No guia, a tela só rola quando o alvo muda pela primeira vez ou quando você pede.

## Como instalar
1. Abra `chrome://extensions`.
2. Ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta `valor-idle-companheiro`.
4. Recarregue a aba do jogo (F5). Faça isso também sempre que atualizar a extensão.

## Limites
- **Guia de equipar:** depende de como o jogo desenha os botões. Se uma atualização mudar isso, a barrinha continua dizendo o que fazer, mas sem contorno. O passo avança ao tocar em Equipar no jogo; a confirmação vem do save (até 30 s). No modo sozinho, para depois de 8 toques sem conseguir terminar um passo.
- **Sugestões de fase** da aba Farm não preveem tempo de batalha nem ganho por hora: só a medição diz qual é melhor.
- **Kits e Mercado** usam as fórmulas de poder do jogo, mas **pets e bônus de guild não entram**, e efeitos especiais de conjunto (como Eco Rúnico) não fazem parte do número Poder do jogo. Os kits são o melhor resultado de uma busca, não uma garantia de ótimo absoluto.
- **Habilidades:** as duplas vêm de batalhas simuladas fora da extensão, com o código do jogo de dezembro de 2026 e times sorteados. São gerais por herói, sem olhar os colegas do seu time. Se o jogo mudar as habilidades, a tabela (`builds.js`) fica velha.
- **Mercado:** só vê os anúncios já carregados na página ("Ver mais anúncios" carrega mais) e só com o Mercado aberto. "Preço pedido" é o que o vendedor pede, não o preço de venda; a comparação usa só o que você já viu nos últimos 14 dias (no mínimo 5 anúncios parecidos). Anúncios em diamante são ignorados. Se o jogo mudar o desenho dos cards, a leitura para de funcionar.
- **Comida:** preços, limites por dia, porcentagens e prêmio da expedição foram copiados do jogo em 30/12/2026; uma atualização pode mudá-los. Guild, vagas e expedições em andamento não estão no save, então confira no jogo. A XP dos heróis do Mercado é a mínima do nível anunciado. O poder não conta pets nem bônus de guild.
- **Time de comida:** o ritmo de batalha (`PACE` em `food.js`) foi ajustado sobre 25 mil batalhas simuladas com o código de dezembro de 2026, até a fase 700 (Tormenta 10-10). O erro típico é de 11% a 13% por batalha, e a conta costuma sair uns 15% abaixo do real; pets e bônus de guild não entram. Uma medição de XP da aba Farm corrige isso. A conta mantém a XP por hora de agora, sem contar que o time fica mais forte. Se o jogo mudar os botões, a troca para e avisa.
- **Farm:** o ouro medido inclui o que entrar no período (baús, recompensas); intervalos com venda, derrota ou troca de fase ficam de fora. Bônus de evento e bênção não são separados. Mudou o poder da equipe em mais de 15%, a fase é medida de novo.
- Só funciona com a aba do jogo aberta. Com a aba em segundo plano, o Chrome pode atrasar as leituras em cerca de 1 minuto.
- O jogo grava o save a cada 30 s; os números têm esse atraso.
- "Ouro ganho" soma as entradas entre saves: vendas contam; gastos no mesmo intervalo reduzem o valor contado.
- "XP ganha" é o maior ganho entre os heróis da equipe (XP de expedição também entra). Quando um herói some entre dois saves, vale o menor ganho da equipe, para a XP de comida não contar como farm.
- Metas de nível vão até o 501, o fim da tabela de XP incluída.
- Intervalos de mais de 5 minutos sem save (jogo fechado) ficam fora das médias.
- As tabelas do jogo (XP, fases, recomendações) foram copiadas da versão atual; uma atualização pode deixá-las desatualizadas.
- "Chefe fácil demais" depende do poder visível na tela.
- Não é afiliada nem aprovada pelos donos do jogo.

## Privacidade
Tudo fica no seu navegador (`chrome.storage.local`), inclusive os preços vistos no Mercado (14 dias). Nada é enviado. Permissões: `storage` (guardar o histórico) e `notifications` (avisos). Remover a extensão apaga os dados.

## Testes
`node --test` dentro da pasta.
