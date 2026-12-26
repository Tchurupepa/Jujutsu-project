import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { ARVORES } from '../src/combat/arvores.js';
import { migrate } from '../src/db/migrations.js';
import { ATRIBUTOS, RACAS } from '../src/rpg/dados.js';
import { BP, ESCADA_RANKS, NIVEL_MAX, PONTOS_INICIAIS, PONTOS_POR_NIVEL, RANKS_ATRIBUTO } from '../src/rpg/balance.js';
import { concederXp, confirmarFicha, getFicha, iniciarRascunho } from '../src/rpg/ficha-service.js';
import { chanceDeVitoria, poderDe, rankDeAtributo } from '../src/rpg/poder.js';
import { xpParaSubir } from '../src/rpg/progressao.js';
import { createWebServer } from '../src/site/server.js';
import { COOKIE, criarSessao } from '../src/site/auth.js';
import { ErroDeSite, comprar, subirAtributo } from '../src/site/service.js';
import { simular } from '../src/site/simulador.js';

const SEGREDO = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres';
const ID = '123456789012345678';
const banco = () => {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  iniciarRascunho(db, ID, { nome: 'Kairo', idade: 18, historia: 'Um lutador vindo das montanhas do leste.' }, () => 0);
  confirmarFicha(db, ID);
  return db;
};
const IDS = Object.keys(ATRIBUTOS);
/** Sobe o personagem ao nível pedido pelo caminho de verdade (XP) e gasta todos os pontos, em rodízio ou num atributo só. */
function personagemNoNivel(nivel, { so = null } = {}) {
  const db = banco();
  let xp = 0;
  for (let n = 1; n < nivel; n += 1) xp += xpParaSubir(n);
  if (xp) concederXp(db, ID, xp, 'teste', `nivel-${nivel}`);
  for (let i = 0; getFicha(db, ID).pontos > 0; i += 1) subirAtributo(db, ID, so ?? IDS[i % IDS.length]);
  return { db, ficha: getFicha(db, ID) };
}
const soma = (o) => Object.values(o ?? {}).reduce((s, v) => s + v, 0);

test('ranks: a escada de 41 ranks (F a ∞), 1 ponto = 1 rank, e passar de 40 fica em ∞', () => {
  assert.deepEqual(ESCADA_RANKS.map((t) => t.ranks.length), [9, 9, 9, 8, 3, 2, 1]);
  const nomes = ESCADA_RANKS.flatMap((t) => t.ranks);
  assert.equal(nomes.length, 41);
  assert.equal(new Set(nomes).size, 41, 'nenhum rank repetido');
  assert.deepEqual(RANKS_ATRIBUTO, nomes.map((n, i) => [n, i]));
  nomes.forEach((nome, i) => assert.equal(rankDeAtributo(i), nome));
  assert.equal(rankDeAtributo(0), 'F');
  assert.equal(rankDeAtributo(9), 'S-');
  assert.equal(rankDeAtributo(40), '∞');
  assert.equal(rankDeAtributo(10_000), '∞');
  assert.equal(rankDeAtributo(-3), 'F');
});
test('BP: a fórmula combinada, sem multiplicador racial exagerado e com todas as raças', () => {
  const zero = { raca: 'humano', atributos: {} };
  assert.equal(poderDe(zero).total, 100);
  const f = { raca: 'humano', atributos: { forca: 1, velocidade: 1, vitalidade: 1, reserva_ki: 1, tecnica: 1 } };
  assert.equal(poderDe(f).total, 100 + 18 + 14 + 16 + 20 + 14);
  assert.equal(poderDe({ raca: 'humano', atributos: { forca: 10 } }).total, 100 + 180);
  assert.deepEqual(Object.keys(BP.racial).sort(), Object.keys(RACAS).sort(), 'toda raça tem o seu multiplicador na configuração');
  for (const raca of Object.keys(RACAS)) {
    const p = poderDe({ raca, atributos: { forca: 50, tecnica: 30 } });
    assert.ok(p.racial >= 0.9 && p.racial <= 1.1, `${raca}: o multiplicador racial não pode ser grande`);
    assert.equal(p.total, Math.round(p.base * p.racial));
  }
  // treino e transformação multiplicam, e atributo negativo ou lixo não rende BP
  assert.equal(poderDe({ raca: 'humano', atributos: { forca: 10 } }, { transformacao: 1.5 }).total, Math.round(280 * 1.5));
  assert.equal(poderDe({ raca: 'humano', atributos: { forca: -5, velocidade: 'x' } }).total, 100);
});

test('estimativa de vitória: os exemplos combinados (1.000 contra 1.000, 2.000, 3.000, 5.000 e 10.000)', () => {
  assert.equal(chanceDeVitoria(1000, 1000), 0.5);
  const contra = [2000, 3000, 5000, 10000].map((b) => chanceDeVitoria(1000, b));
  for (let i = 1; i < contra.length; i += 1) assert.ok(contra[i] < contra[i - 1], 'quanto maior o rival, menor a chance');
  assert.ok(contra[0] < 0.35, '1.000 contra 2.000: o forte tem vantagem clara');
  assert.ok(contra[1] < 0.25, '1.000 contra 3.000: vantagem muito grande');
  assert.ok(contra[2] < 0.15, '1.000 contra 5.000: o fraco tem poucas chances');
  assert.ok(contra[3] < 0.06, '1.000 contra 10.000: diferença extrema');
  assert.ok(Math.abs(chanceDeVitoria(1000, 4000) + chanceDeVitoria(4000, 1000) - 1) < 1e-12, 'as duas chances somam 100%');
  assert.equal(chanceDeVitoria(0, 1000), 0.5, 'BP inválido não explode');
});

for (const nivel of [1, 10, 25, 50, 75, 100]) {
  test(`nível ${nivel}: pontos certos, sem duplicar, BP e ranks coerentes`, () => {
    const { ficha } = personagemNoNivel(nivel);
    const esperado = PONTOS_INICIAIS + (nivel - 1) * PONTOS_POR_NIVEL;
    assert.equal(ficha.nivel, nivel);
    assert.equal(ficha.pontos, 0, 'todos os pontos foram gastos');
    assert.equal(soma(ficha.atributos), esperado, 'os pontos nos atributos somam o total ganho');
    assert.equal(soma(ficha.atrPontos), esperado, 'o saldo das árvores também: cada ponto conta uma vez só');
    const p = poderDe(ficha);
    assert.equal(p.total, Math.round((BP.base + IDS.reduce((s, k) => s + ficha.atributos[k] * BP.pesos[k], 0)) * p.multiplicador));
    for (const k of IDS) {
      assert.equal(rankDeAtributo(ficha.atributos[k]), RANKS_ATRIBUTO[Math.min(ficha.atributos[k], RANKS_ATRIBUTO.length - 1)][0]);
    }
  });
}

test('progressão: o nível 100 existe, a curva só cresce e o BP também', () => {
  assert.equal(NIVEL_MAX, 100);
  for (let n = 2; n < NIVEL_MAX; n += 1) assert.ok(xpParaSubir(n) > xpParaSubir(n - 1), 'cada nível pede mais XP que o anterior');
  const bps = [1, 10, 25, 50, 75, 100].map((n) => poderDe(personagemNoNivel(n).ficha).total);
  for (let i = 1; i < bps.length; i += 1) assert.ok(bps[i] > bps[i - 1], 'mais nível, mais BP');
});
test('todas as raças: o mesmo build rende BP parecido (a diferença está nas árvores, não no multiplicador)', () => {
  const { ficha } = personagemNoNivel(50);
  const totais = Object.keys(RACAS).map((raca) => poderDe({ ...ficha, raca }).total);
  assert.ok(Math.max(...totais) / Math.min(...totais) <= 1.1);
});

test('transformações: nenhuma abre sem nível, requisito e ponto; e o simulador não dá forma que não está na build', () => {
  const formas = ARVORES.flatMap((a) => a.nos.filter((n) => n.tipo === 'forma').map((n) => ({ arvore: a.id, no: n })));
  assert.ok(formas.length > 0);
  const db = banco();
  for (const { arvore, no } of formas) {
    assert.ok(no.nivel > 1 || no.requer.length > 0, `${no.nome}: precisa pedir nível ou um requisito`);
    assert.throws(() => comprar(db, ID, arvore, no.id), ErroDeSite, `${no.nome} não pode abrir num personagem novo`);
    assert.throws(() => simular(db, ID, { nos: [], forma: no.id }), ErroDeSite);
  }
  assert.equal(db.prepare('SELECT COUNT(*) c FROM skill_owned').get().c, 0);
});

test('HTTP: o navegador não consegue mudar o BP nem ranks, e o simulador estima a vitória', async () => {
  const db = banco();
  const s = createWebServer({ db, env: { SESSION_SECRET: SEGREDO, SITE_URL: 'http://localhost' } });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  const Cookie = `${COOKIE}=${criarSessao(ID, SEGREDO)}`;
  const post = (c, corpo) => fetch(base + c, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie }, body: JSON.stringify(corpo) });
  try {
    const antes = await (await fetch(`${base}/api/state`, { headers: { Cookie } })).json();
    assert.equal(antes.char.poder.total, 100);
    assert.equal(antes.char.atributos[0].rank, 'F');
    assert.equal(antes.escada.flatMap((t) => t.ranks).length, 41, 'o site recebe a escada do servidor');
    // campos de BP, rank e valor mandados de fora são ignorados: só o ponto gasto conta
    const r = await post('/api/attr', { atributo: 'forca', bp: 999999, poder: { total: 999999 }, valor: 250, rank: 'EX' });
    assert.equal(r.status, 200);
    const depois = await (await fetch(`${base}/api/state`, { headers: { Cookie } })).json();
    assert.equal(depois.char.atributos[0].valor, 1);
    assert.equal(depois.char.atributos[0].rank, 'E');
    assert.equal(depois.char.poder.total, 100 + BP.pesos.forca);
    // simulador: o BP do alvo muda só a estimativa; o seu BP vem do servidor
    const igual = await (await post('/api/simulate', { alvo: { hp: 100 } })).json();
    assert.equal(igual.poder.vitoria, 50);
    const forte = await (await post('/api/simulate', { alvo: { hp: 100, bp: depois.char.poder.total * 5 } })).json();
    assert.ok(forte.poder.vitoria < 15);
    assert.equal(forte.poder.jogador, depois.char.poder.total);
    assert.equal((await post('/api/simulate', { alvo: { bp: 0 } })).status, 400);
    assert.equal((await post('/api/simulate', { alvo: { bp: 1e9 } })).status, 400);
  } finally { await new Promise((ok) => s.close(ok)); }
});
