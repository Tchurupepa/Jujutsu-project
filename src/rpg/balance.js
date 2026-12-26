// Números da ficha e da progressão. Um teste trava os principais.
/** Pesos (soma 10.000) da raridade do talento: 47,4% / 30% / 17% / 5% / 0,5% / 0,1%. */
export const PESO_TALENTO = { comum: 4740, rara: 3000, epica: 1700, lendaria: 500, mitica: 50, secreta: 10 };
/** Pity por CONTA (sobrevive a recriar a ficha): sorteios seguidos sem a raridade (ou melhor) até ela ser garantida. */
export const PITY = { epica: 10, lendaria: 40, mitica: 200, secreta: 350 };
export const GIROS_INICIAIS = { raca: 3, variante: 3, talento: 3 };

export const NIVEL_MAX = 100;
export const PONTOS_POR_NIVEL = 4;
export const PONTOS_INICIAIS = 4; // a ficha nova já nasce podendo comprar (nível 1 = 4 pontos)
export const VIDA_BASE = 100;
export const VIDA_POR_NIVEL = 3; // mesma escala da régua
export const VIDA_POR_VITALIDADE = 5;

export const NOME = { min: 2, max: 24 };
export const IDADE = { min: 12, max: 999 };
export const HISTORIA = { min: 20, max: 1500 };

/** Zenkai: vida final ABAIXO de 15% num PvP paga 50% dos pontos de um treino, no máximo 1 vez a cada 3 dias. */
export const ZENKAI = { vidaAbaixoPct: 15, fracaoDoTreino: 0.5, recargaMs: 3 * 24 * 60 * 60 * 1000 };

/**
 * Poder de luta (BP): só leitura, calculado no servidor (src/rpg/poder.js). Não entra no combate: o dano vem das técnicas e da régua.
 * BP final = (base + soma de ponto × peso) × racial × treino × transformação. Hoje os três multiplicadores valem 1 (as raças se
 * diferenciam pelas árvores e variantes, não por um bônus de BP). Não há atributo "Controle de Ki" no jogo, então ele não tem peso.
 */
export const BP = {
  base: 100,
  pesos: { forca: 18, velocidade: 14, vitalidade: 16, reserva_ki: 20, tecnica: 14 },
  racial: { humano: 1, namekusejin: 1, saiyajin: 1, arcosiano: 1 },
  treino: 1,
  transformacao: 1,
};

/**
 * Rank do atributo: uma escada de 41 ranks, de F a ∞, em 7 patamares. 1 ponto no atributo = 1 rank; passando de 40 pontos o rank fica em ∞.
 * É daqui que saem os nomes para o servidor, para o site (carta, perfil e a pirâmide da aba Atributos) e para os testes.
 */
export const ESCADA_RANKS = [
  { nome: 'Básico', ranks: ['F', 'E', 'D', 'C', 'C+', 'B', 'B+', 'A', 'A+'] },
  { nome: 'Classe S', ranks: ['S-', 'S', 'S+', 'SS-', 'SS', 'SS+', 'SSS-', 'SSS', 'SSS+'] },
  { nome: 'Classe X', ranks: ['X', 'XX', 'XXX', 'EX', 'DX', 'CX', 'BX', 'AX', 'SX'] },
  { nome: 'Classe Z', ranks: ['MX', 'LX', 'UX', 'XR', 'XXR', 'Z', 'ZZ', 'ZZZ'] },
  { nome: 'Despertar', ranks: ['ZR', 'ZZR', 'UZ'] },
  { nome: 'Transcendência', ranks: ['GR', 'GZ'] },
  { nome: 'Imensurável', ranks: ['∞'] },
];
/** [rank, pontos mínimos] em ordem crescente: o limite de cada rank é a sua posição na escada. */
export const RANKS_ATRIBUTO = ESCADA_RANKS.flatMap((t) => t.ranks).map((nome, i) => [nome, i]);
/**
 * Valor máximo de um atributo só com pontos (null = sem teto, como sempre foi). Com um número, "Subir" recusa quando o atributo já o atingiu;
 * quem já passou dele não perde nada.
 */
export const ATRIBUTO_TETO_NORMAL = null;
/** Estimativa de vitória P(A) = 1 / (1 + (BP_B / BP_A) ^ expoente). Usada no Simulador; não decide luta nenhuma. */
export const VITORIA = { expoente: 1.25 };