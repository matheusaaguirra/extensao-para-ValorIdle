'use strict';
// Save falso para testes (formato do jogo, valores inventados).
function fakeSave(now, over) {
  const hero = (id, a, r, lv, txp) => ({ id, a, r, lv, xp: 10, txp });
  return Object.assign({
    savedAt: now,
    gold: 125000, dia: 340, frag: 58,
    heroes: [hero(1, 0, 3, 24, 40000), hero(2, 4, 4, 31, 90000), hero(3, 9, 2, 18, 15000), hero(4, 12, 1, 12, 6000), hero(5, 15, 0, 7, 900), hero(6, 6, 5, 40, 120000)],
    items: Array.from({ length: 182 }, (_, i) => ({ id: i })),
    invCap: 200, heroCap: 200,
    party: [1, 2, 3, 4, 5],
    chests: { branco: 3, azul: 0, dourado: 1, vermelho: 0 },
    dchests: [{ c: 'azul', slot: 'arma' }, { c: 'branco', slot: 'mouse' }],
    play: 100000,
    cd: { branco: 100050, azul: 100300, dourado: 99990, vermelho: 105400 },
    prog: { max: 57, cur: 57, auto: true, farm: 0 },
    dung: { lv: { arma: 3 }, day: '2000-01-01', n: 2 },
    bst: { xp: now + 25 * 60000, frag: 0, gold: now + 4 * 60000 },
    vipEnd: now + 5 * 86400000,
  }, over || {});
}
module.exports = { fakeSave };
