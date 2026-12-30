# Companheiro para Valor Idle

Extensão **não oficial** para o Chrome que acompanha o seu jogo em [valoridle.com.br](https://valoridle.com.br/). Ela lê o seu inventário e mostra os melhores kits para os seus heróis, onde farmar, quais ofertas do mercado em ouro valem a pena, como usar comida para upar o principal e quanto falta para as suas metas.

Ela não luta, não compra e não vende por você. O que ela pode fazer sozinha, e só quando você manda, é **trocar os itens e as habilidades dos heróis** e **montar o time de comida e ir para a fase dele**.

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
| Saber se um item do inventário vale a pena | **Itens** |
| Saber quais 5 heróis usar, e por quê | **Heróis** |
| Upar o principal com comida (Transferência de EXP) | **Comida** |
| Ganhar mais ouro, XP, baús ou peças | **Farm** |
| Comprar um item bom com ouro | **Mercado** |
| Ver quanto falta para uma meta | **Evolução** |
| Escolher os avisos | **Ajustes** |

### Início
O quadro **Faça agora** lista até 4 ações, da mais importante para a menos. Cada uma costuma ter um botão que leva à aba certa. Embaixo ficam poder, ouro, ouro farmado por hora (só das batalhas, sem vendas), XP por hora, baús, boosts e a lista do dia.

### Kits: itens e habilidades dos heróis
1. Escolha o objetivo: **Avançar de fase**, **Farmar ouro** ou **Farmar XP**.
2. Se quiser, marque a opção de usar também itens de heróis que estão fora da equipe.
3. Clique em **Começar passo a passo**, ou em **Fazer só este herói**.
4. Siga a barrinha: ela diz qual item colocar em qual herói e contorna de rosa cada lugar onde tocar, desde a aba Heróis até o botão Equipar.
5. Quando você toca em **Equipar** no jogo, ela passa sozinha para o próximo. **Próximo** deixa um item para depois: no fim, ela mostra o que faltou.

Itens fixados no jogo não são tirados do herói.

#### Habilidades recomendadas
Cada herói usa 2 de 5 habilidades. A extensão indica a melhor dupla para **avançar** e para **farmar**. As duplas foram medidas em batalhas simuladas com o código do jogo, com times sorteados. É uma recomendação geral por herói: o seu time pode ter uma exceção. Quando a diferença é pequena, ela mantém a que você já usa. Para mexer só nos itens, desmarque **Trocar também as habilidades**.

#### Fazer tudo sozinho (opcional)
O botão **⚡ Fazer tudo sozinho** aperta os botões do jogo por você, só para trocar os itens e as habilidades. Em cada herói, o botão **⚡ Sozinho** faz o mesmo só com ele. Ele pede confirmação e mostra um botão **Parar**. Também para se você tocar no jogo, e não funciona durante masmorra, PvP ou chefe. Na barrinha, **Fazer sozinho** continua do passo em que você está.

> **Atenção:** as regras do jogo proíbem bots para ganhar vantagem, e a punição pode chegar ao fechamento da conta. O uso é por sua conta e risco.

### Itens: o que fazer com cada item do inventário
1. Escolha o herói que quer fortalecer. Já vem marcado o mais forte da equipe.
2. No alto aparece o melhor equipamento para ele, só com itens livres, e quanto o poder sobe. **⚡ Equipar sozinho** coloca tudo; **Passo a passo** mostra onde tocar.
3. Embaixo, cada item livre tem uma resposta: **Coloque**, **Melhor em** outro herói da equipe, **Reserva** (você tem outro melhor) ou **Não compensa**.

A extensão não tira nada dos outros heróis e nunca compra nem vende.

### Heróis: quais 5 usar
Mostra o melhor time para avançar com os heróis que você tem:

- **Trocas:** quem tirar, quem colocar, mais ou menos quantas fases isso rende e por quê (nível, raridade, atributos, habilidades ou equilíbrio da equipe).
- **Os 5:** a função de cada um, os atributos que mais importam nela e quanto o herói combina com a função.
- **Quem fica de fora:** se vale treinar, e até qual nível, ou se é melhor deixar na reserva.

Todos são comparados com o mesmo equipamento. A nota vem de 3.551 times simulados com o código do jogo; é uma estimativa. A troca de heróis é você quem faz.

### Comida: upar o principal com XP de outros heróis
No jogo, a **Transferência de EXP** passa uma parte da XP de um herói para outro. O herói que doa some para sempre.

1. **Dar para…** mostra quem doar, com qual transferência, quanto custa em ouro e quantos níveis sobe.
2. **Time de comida:** monta uma equipe com os heróis que vão virar comida, mostra a fase que dá mais XP e quanto tempo leva cada nível (veja abaixo).
3. **Quem recebe:** já vem marcado o herói que mais aumenta o poder. Você pode escolher outro.
4. **Treinar comida:** qual herói do banco mandar para a expedição **Invasão da Selva** e quanto ele valerá em 1, 3 e 7 dias.
5. **Comida no Mercado:** com o Mercado do jogo aberto em **Heróis** e **Ouro**, mostra quais dão mais XP pelo ouro.
6. **Seus doadores:** marque **Guardar** em quem nunca deve virar comida. Míticos ou melhores e os heróis do melhor time já vêm guardados.

Três regras que mudam o resultado:

- Cada transferência gasta um doador inteiro. Junte muita XP em **um** herói, em vez de pouca em vários.
- A raridade do doador não importa. Treine um Comum ou Incomum.
- Combinar ou vender um herói apaga a XP dele.

Quem transfere é sempre você.

#### Time de comida
Na campanha, todos os 5 da equipe ganham a XP inteira. Então dá para treinar comida junto com o seu principal.

1. Confira a tabela: quem recebe, quem carrega e quem vira comida (de 1 a 4, ou deixe em **Escolher sozinho**).
2. Clique em **Montar o time e ir para a fase**. Ela troca os heróis, passa os itens de quem sai para quem entra, desliga "Avançar sozinho" e escolhe a fase. Tocar no jogo para na hora.
3. Deixe o jogo aberto. A janela mostra o tempo de cada nível e onde a comida chega em 1, 3 e 7 dias.
4. Para usar a comida, clique em **Voltar ao time de antes** e siga **Dar para…**.

A extensão nunca põe alguém da sua equipe principal como comida, a não ser que você desmarque **Guardar** nesse herói. O tempo é uma estimativa e pode errar uns 20%. Medir uma fase de XP na aba **Farm** deixa a conta mais certa.

> **Segunda conta:** os termos do jogo proíbem usar várias contas para ganhar vantagem. Esta aba usa só os heróis da sua conta.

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
- **O contorno rosa não aparece:** o jogo pode ter mudado. A barrinha continua dizendo o que fazer.
- **Mercado vazio:** confira se o Mercado do jogo está aberto em **Itens** e **Ouro**.

## Privacidade e segurança

Tudo fica no seu navegador; nada é enviado para fora. A extensão não altera o save. As únicas permissões são guardar os dados dela e mostrar notificações.

Projeto feito por fã, sem ligação com os donos do jogo nem aprovação deles.

Mais detalhes e limites: [LEIA-ME.md](LEIA-ME.md).
