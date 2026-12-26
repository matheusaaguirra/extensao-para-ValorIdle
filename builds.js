// Habilidades recomendadas, na ordem de heróis do jogo (data.js, agents).
// Medidas fora da extensão com 1136 times sorteados (nível, itens e colegas variados) no simulador de batalha do jogo, versão de dez/2026.
// adv: vencer fases no limite do time. farm: limpar rápido fases fáceis. Cada número é a diferença, em pontos, para a
// média das 10 combinações daquele herói; diferenças menores que minGain são empate.
globalThis.VC_BUILDS = {
  minGain: 2.5,
  pairs: [[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]],
  names: [
    [["Fique Perfeita","Cura"],["Desfile de Moda","Cura em grupo"],["Sem Estresse","Purificar"],["Proteção Real","Escudo"],["Não Me Deixe","Reviver"]],
    [["Seiva Vital","Cura"],["Bosque Curativo","Cura contínua"],["Raízes Libertas","Purificar"],["Casca de Carvalho","Escudo"],["Semente da Vida","Reviver"]],
    [["Espada Sagrada","Fortalecer"],["Velocidade Sagrada","Fortalecer"],["Corte Divino","Área"],["Lâmina Certeira","Golpe forte"],["Rajada de Luz","Vários golpes"]],
    [["Fome Sombria","Fortalecer"],["Frenesi","Fortalecer"],["Pulso do Vazio","Área"],["Execução","Execução"],["Maldição","Dano contínuo"]],
    [["Dono do Vento","Fortalecer"],["Ventos Cortantes","Fortalecer"],["Kunai Cortante","Ricochete"],["Brisa Destrutível","Golpe forte"],["Ventania","Dano contínuo"]],
    [["Trincheira","Defesa"],["Muralha de Fumaça","Defesa da equipe"],["Provocar","Provocar"],["Elo de Comando","Elo"],["Barragem","Atordoar"]],
    [["Pele de Rocha","Defesa"],["Abalo Sísmico","Atordoar"],["Grito de Guerra","Provocar"],["Escudo de Placas","Defesa da equipe"],["Tremor Compartilhado","Elo"]],
    [["Bolha Protetora","Escudo"],["Onda Quebrante","Atordoar"],["Corrente Atrativa","Provocar"],["Maré Compartilhada","Elo"],["Armadura d'Água","Defesa"]],
    [["Futuro Previsível","Marcar"],["Caminhos do Destino","Fortalecer equipe"],["Seja Forte","Fortalecer equipe"],["Mude o Passado","Fortalecer equipe"],["Vida Eterna","Fortalecer equipe"]],
    [["Cristais Raros","Fortalecer equipe"],["Nevasca","Fortalecer equipe"],["Aventurina","Fortalecer equipe"],["Ametista","Fortalecer equipe"],["Superdiamante","Fortalecer equipe"]],
    [["Praga Corrosiva","Dano contínuo"],["Decomposição","Enfraquecer"],["Epidemia","Propagar"],["Necrose","Enfraquecer"],["Colapso","Consumir cargas"]],
    [["Momo, Ataque!","Invocar"],["Abraço Maldito","Invocar"],["Beijo Vampírico","Invocar"],["Coração Partido","Maldição"],["Baile do Abismo","Portal"]],
    [["Selo-Armadilha","Prender"],["Circuito Invasor","Atrasar inimigos"],["Apagão","Enfraquecer em área"],["Sobrecarga","Descarga"],["Marionete de Circuitos","Controlar inimigo"]],
    [["Passo de Miragem","Fortalecer"],["Bote Venenoso","Veneno"],["Dança das Lâminas","Vários cortes"],["Contrato Fechado","Execução em cadeia"],["Sol do Meio-Dia","Golpe crítico"]],
    [["Óleo Faiscante","Ataque básico"],["Elixir Dourado","Fortalecer equipe"],["Fixador Rosa","Prolongar efeitos"],["Catalisador Rubro","Queimadura"],["Pedra Filosofal","Habilidades mais fortes"]],
    [["Corrente Vital","Cura e raio"],["Para-raios","Para-raios"],["Tempestade Curativa","Tempestade"],["Choque de Adrenalina","Adiantar recargas"],["Arco Condutor","Dano que cura"]],
  ],
  adv: [
    [0.4,-2.3,3.8,0.7,-7.5,1.4,1.4,3.5,-3.4,2],
    [0.8,5.4,-2,0,2,-2.5,-0.2,-1.7,-0.5,-1.2],
    [0.3,-1.2,-0.1,0.3,0.8,0.1,-0.2,-0.9,-0.4,1.1],
    [0.5,-0.2,0.7,0.6,-2.2,1.6,-0.3,-0.7,-0.6,0.7],
    [2,-1.3,0.5,-1.8,0,1.9,-1.5,0.6,-2.5,2],
    [-1.3,0.3,1.9,2,-0.3,0.7,-1.6,0.2,-0.7,-1.2],
    [2.4,2.4,1.6,0.6,-1,-1.4,-0.4,0.4,-2,-2.5],
    [1.5,2.8,-1.9,0,2.4,-1.2,-0.1,-3.1,1.4,-1.9],
    [-5.9,-5.7,5.3,-5.1,-5.8,9.7,-3.1,6.7,-3.9,7.9],
    [0.9,-1.7,-2.2,-2.5,3.4,0.7,1.8,-0.5,-0.3,0.3],
    [-1,1.2,1.2,-1,-0.1,1.6,-0.4,-1.6,-1.8,1.8],
    [2.3,-1.5,-0.8,-5.5,2.6,2.6,2.6,-0.4,-1.1,-0.7],
    [1.8,2.5,-0.9,0.5,1.8,-1,2.5,-2.8,-1.7,-2.7],
    [0.6,0.2,0.4,-0.7,-0.9,0.1,0.5,0.8,0.8,-1.7],
    [-1.2,5,-5.2,-2.6,3.4,-0.2,0,0.2,3.3,-2.6],
    [-4.7,5.1,-3.3,2.1,0.5,-7.7,-0.3,2,6.6,-0.3],
  ],
  farm: [
    [-2.9,1.4,1.7,-1.4,-0.3,1.1,-1.1,2.9,-0.2,-1.3],
    [0.5,-0.7,-1.1,-2.4,2.1,1.6,-0.7,-1,0.5,1.1],
    [-1.5,-3.1,-1.2,-2.2,2.1,0.1,0.5,0.8,3.3,1.1],
    [0.2,0.5,-0.9,0.6,0.9,1.3,-0.3,0.3,-1.1,-1.6],
    [2.1,-1.8,1.3,0.1,0.7,1.5,-0.3,-0.7,-1.7,-1.1],
    [-1.7,1.2,-0.7,-0.7,2.2,-0.5,-1.2,1,0.5,-0.2],
    [1,-1.8,0.2,1.1,-0.7,0,0.4,0.5,0.3,-0.8],
    [0.9,1,-1.4,-0.7,1.8,-0.6,0.6,-0.6,-0.3,-0.7],
    [0.1,-3,-1.6,-4.5,2,6.4,1.4,2.8,-2.8,-0.8],
    [2.4,-1.5,-3.7,1.1,0.1,-0.4,4.9,-3.7,1.1,-0.3],
    [-2.5,1.5,-2.9,0.2,1.8,-1.4,2.3,-0.4,4,-2.6],
    [1.7,-0.1,-0.2,-0.8,-0.2,0.2,1.8,-1.3,-1.3,0.3],
    [-0.6,0.5,0.1,0.6,-0.3,-0.3,0.6,-1.2,0.9,-0.3],
    [1,1,-0.2,-1.1,0.2,0.2,-0.3,0,-0.3,-0.4],
    [4.2,4.4,-6.1,-2.1,3.4,-1.1,4.7,-1.5,0.5,-6.3],
    [-1.8,2.4,-2.3,2.4,0.3,-8.2,0.1,1.7,4.5,1],
  ],
};

// Nota de equipe, em fases. Ajustada em 3551 times simulados de 5 personagens (dez/2026), com as habilidades "adv" acima.
// Conferida em 318 elencos novos: +19 fases contra "Montar melhor equipe" do jogo e +34 contra escolher pela raridade.
globalThis.VC_TEAM = {
  mu: 7.366, // média de ln(poder) sem o efeito do nível
  lv: 0.528, // fases por nível de um herói
  slope: {"tank": 29.3, "dps": 16.0, "healer": 22.8, "buffer": 26.6, "debuffer": 25.8}, // fases por unidade de ln(poder)
  comp: {"tank": [-31.0, 0, 1.5, -8.8], "dps": [-3.8, 0, -3.1, -11.2], "healer": [-14.7, 0, 0.7, -3.6], "buffer": [-1.8, 0, 5.1, 4.7], "debuffer": [-5.5, 0, 1.3, -3.2]}, // com 0, 1, 2 e 3+ heróis da função
  agent: [-0.2, 4.6, -10.3, -9.0, -7.8, 2.4, 7.0, 5.4, 20.5, -2.1, -11.5, -5.2, 17.1, -12.3, -2.2, 3.8], // efeito do personagem, na ordem de heróis do jogo
  // fases a cada 10 pontos do atributo base; velocidade de movimento deu zero em todas as funções
  stat: {
    tank: { def: 1.8, atk: 0.4, as: 0.3 }, dps: { atk: 1.7, crit: 0.4, as: 0.4, def: 0.4 }, healer: { sup: 1, as: 0.4, atk: 0.3, crit: 0.2 },
    buffer: { sup: 1.2, as: 0.6, atk: 0.4, def: 0.4 }, debuffer: { sup: 0.9, as: 0.8, atk: 0.5, def: 0.5, crit: 0.3 },
  },
};
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.VC_BUILDS;
