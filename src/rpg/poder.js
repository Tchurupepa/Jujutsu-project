// Poder de luta, rank de atributo e estimativa de vitória. Regra pura; os números moram em src/rpg/balance.js.
import { BP, RANKS_ATRIBUTO, VITORIA } from './balance.js';
import { ATRIBUTOS } from './dados.js';

/** BP da ficha: { base, multiplicador, total, partes }. `partes` são [nome, valor] da soma da base (para a dica da tela). */
export function poderDe(ficha, { treino = BP.treino, transformacao = BP.transformacao } = {}) {
  const partes = [['Base', BP.base]];
  for (const [id, peso] of Object.entries(BP.pesos)) {
    const pontos = Math.max(0, Number(ficha.atributos?.[id]) || 0);
    if (pontos) partes.push([ATRIBUTOS[id] ?? id, pontos * peso]);
  }
  const base = partes.reduce((s, [, v]) => s + v, 0);
  const racial = BP.racial[ficha.raca] ?? 1;
  const multiplicador = racial * treino * transformacao;
  return { base, racial, treino, transformacao, multiplicador, total: Math.round(base * multiplicador), partes };
}

/** Rank de um valor de atributo (F a EX). */
export function rankDeAtributo(valor) {
  let rank = RANKS_ATRIBUTO[0][0];
  for (const [nome, minimo] of RANKS_ATRIBUTO) if (valor >= minimo) rank = nome;
  return rank;
}

/** Chance (0 a 1) de A vencer B pelo BP: 1 / (1 + (B/A)^expoente). */
export function chanceDeVitoria(bpA, bpB) {
  if (!(bpA > 0) || !(bpB > 0)) return 0.5;
  return 1 / (1 + (bpB / bpA) ** VITORIA.expoente);
}