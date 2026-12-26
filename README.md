# Companheiro para Valor Idle

Extensão **não oficial** para o Chrome que acompanha o seu jogo em [valoridle.com.br](https://valoridle.com.br/). Ela lê o seu inventário e mostra os melhores kits para os seus heróis, onde farmar, quais ofertas do mercado em ouro valem a pena e quanto falta para as suas metas.

Ela **não joga por você**: não clica, não compra e não equipa. Ela mostra o caminho e quem faz é você.

## Instalar

1. Nesta página, clique em **Code** (botão verde) → **Download ZIP**.
2. Extraia o ZIP para uma pasta que você não vá apagar nem mudar de lugar. O Chrome usa essa pasta sempre que abre.
3. No Chrome, abra uma aba nova, digite `chrome://extensions` e aperte **Enter**.
4. Ligue o **Modo do desenvolvedor**, no canto de cima à direita.
5. Clique em **Carregar sem compactação** e escolha a pasta que tem o arquivo `manifest.json` dentro.
6. Volte ao jogo e aperte **F5**.

> **Apareceu erro de manifesto?** Você escolheu a pasta de fora. Entre mais um nível, até a pasta que tem o `manifest.json`.
>
> **Abriu a Chrome Web Store?** Não é lá. Digite o endereço `chrome://extensions` completo, sem clicar nas sugestões.

## Abrir

Clique no botão **VC**, no canto de baixo à esquerda do jogo, ou aperte **Alt + C**. O botão pode ser arrastado.

Para fechar, use o **×**, a tecla **Esc** ou clique no fundo escuro.

## Como usar

| Eu quero… | Vá em |
|---|---|
| Saber o que fazer agora | **Início** |
| Deixar meus heróis mais fortes | **Kits** |
| Ganhar mais ouro, XP, baús ou peças | **Farm** |
| Comprar um item bom com ouro | **Mercado** |
| Ver quanto falta para uma meta | **Evolução** |
| Escolher os avisos | **Ajustes** |

### Início
O quadro **Faça agora** lista até 4 ações, da mais importante para a menos. Cada uma costuma ter um botão que leva à aba certa. Embaixo ficam poder, ouro, ganho por hora, baús, boosts e a lista do dia.

### Kits: equipar os heróis
1. Escolha **Mais poder**, **Mais ouro** ou **Mais XP**.
2. Se quiser, marque a opção de usar também itens de heróis que estão fora da equipe.
3. Clique em **Começar a equipar**, ou em **Equipar este herói** para fazer só um.
4. Siga a barrinha: ela diz qual item colocar em qual herói e contorna de dourado onde tocar.
5. Depois que você equipa, ela passa para o próximo passo sozinha em até 30 segundos. Para não esperar, clique em **Já fiz / Próximo**.

Itens fixados no jogo não são tirados do herói.

### Farm: onde farmar
Escolha o objetivo:

- **Ouro ou XP:** clique em **Testar estas fases** e repita cada fase sugerida por 5 minutos, com o jogo aberto. No fim, a extensão mostra a vencedora.
- **Baús:** mostra o chefe mais fácil que ainda dá Baú Dourado e Vermelho.
- **Peças:** mostra a peça mais fraca da equipe e a masmorra que dá essa peça.

Para repetir uma fase, abra o mapa do jogo, escolha a fase e desligue o avanço automático.

### Mercado: comprar com ouro
1. Abra o **Mercado** no jogo.
2. Filtre por **Itens** e pela moeda **Ouro**.
3. Abra a aba **Mercado** da extensão: aparecem as ofertas que melhoram a sua equipe, com o ganho de poder e para qual herói servem.
4. Clique em **Ir para o anúncio**. Ele fica contornado no jogo, e a compra é com você.

Só entram os anúncios já carregados na página. Para ver mais, clique em **Ver mais anúncios** no jogo.

### Evolução: metas
Crie uma meta de nível, ouro, poder ou fase e veja mais ou menos quanto tempo falta. O gráfico mostra XP por hora, ouro por hora ou poder.

### Ajustes: avisos
Ligue ou desligue cada aviso, como baú liberado, boost acabando ou mochila cheia. Eles aparecem como notificação do Windows, só com a aba do jogo aberta.

## Atualizar

1. Baixe o ZIP de novo e troque os arquivos da mesma pasta pelos novos.
2. Em `chrome://extensions`, clique na seta circular (↻) no cartão do Companheiro.
3. Aperte **F5** no jogo.

Não remova a extensão para atualizar: remover apaga o histórico e as metas.

## Problemas comuns

- **O botão VC não aparece:** aperte **F5** no jogo e confira se a extensão está ligada em `chrome://extensions`.
- **"Coletando dados":** deixe o jogo aberto por pelo menos 5 minutos.
- **Os números estão um pouco atrasados:** o jogo só grava o progresso a cada 30 segundos.
- **O poder é diferente do que o jogo mostra:** pets e bônus de guild não entram na conta dos kits.
- **O contorno dourado não aparece:** o jogo pode ter mudado. A barrinha continua dizendo o que fazer.
- **Mercado vazio:** confira se o Mercado do jogo está aberto em **Itens** e **Ouro**.

## Privacidade e segurança

Tudo fica no seu navegador; nada é enviado para fora. A extensão não altera o save. As únicas permissões são guardar os dados dela e mostrar notificações.

Projeto feito por fã, sem ligação com os donos do jogo nem aprovação deles.

Mais detalhes e limites: [LEIA-ME.md](LEIA-ME.md).
