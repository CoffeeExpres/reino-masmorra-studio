import type { MapObject } from './types.js';
export type Template = Pick<MapObject, 'name' | 'width' | 'height' | 'color' | 'roof' | 'floors' | 'parts' | 'detail' | 'wall' | 'shape' | 'depth'> & { category: string };
type D = NonNullable<MapObject['detail']>;
const t = (category: string, name: string, w: number, h: number, floors: number, color: string, wall: NonNullable<MapObject['wall']>, parts: number[][], detail?: D, roof: 'duas' | 'quatro' = 'duas'): Template =>
  ({ category, name, width: w * 64, height: h * 64, floors, color, wall, parts, roof, ...(detail && { detail }) });
const RED = '#b4532f', DARK = '#5b5560', WOOD = '#8a5a36', BLUE = '#46627e', STONE = '#8f8b83';
// partes: x0, y0, x1, y1 (frações), fator de altura, 1 = redonda
export const TEMPLATES: Template[] = [
  t('Residências', 'Casa simples', 3, 2, 1, WOOD, 'reboco', [[0, 0, 1, 1, 1]], 'chamine'),
  t('Residências', 'Casa nobre', 5, 4, 2, BLUE, 'pedra', [[.2, 0, .8, .8, 1], [0, .1, .2, 1, .8], [.8, .1, 1, 1, .8]], 'chamine', 'quatro'),
  t('Residências', 'Casa com pátio', 5, 5, 1, RED, 'reboco', [[0, 0, 1, .3, 1], [0, .3, .25, 1, 1], [.75, .3, 1, 1, 1], [.25, .85, .4, 1, .6], [.6, .85, .75, 1, .6]]),
  t('Comércio', 'Taverna', 5, 4, 2, RED, 'madeira', [[0, 0, 1, .6, 1], [0, .6, .4, 1, .6]], 'placa'),
  t('Comércio', 'Estalagem', 7, 5, 3, WOOD, 'madeira', [[0, 0, 1, .4, 1], [0, .4, .25, 1, .7], [.75, .4, 1, 1, .7]], 'placa', 'quatro'),
  t('Comércio', 'Ferraria', 4, 3, 1, DARK, 'pedra', [[0, 0, .65, 1, 1], [.65, .4, 1, 1, .6]], 'forja'),
  t('Templos', 'Templo', 5, 7, 2, '#c8b070', 'pedra', [[.25, 0, .75, 1, 1], [0, .25, .25, .55, .8], [.75, .25, 1, .55, .8], [.33, .82, .67, 1, 2, 1]], 'sol', 'quatro'),
  t('Edifícios oficiais', 'Embaixada', 6, 4, 2, '#3f6b58', 'reboco', [[0, 0, .3, 1, .9], [.3, .15, .7, .8, 1.2], [.7, 0, 1, 1, .9]], 'bandeira', 'quatro'),
  t('Edifícios oficiais', 'Prefeitura', 6, 5, 2, BLUE, 'pedra', [[0, 0, 1, .7, 1], [.38, .55, .62, 1, 1.5]], 'relogio', 'quatro'),
  t('Militares', 'Quartel', 7, 3, 1, STONE, 'pedra', [[0, 0, .82, 1, 1], [.82, 0, 1, 1, 1.8]], 'ameias'),
  t('Militares', 'Torre', 2, 2, 3, STONE, 'pedra', [[0, 0, 1, 1, 1.3, 1]], 'ameias'),
  t('Militares', 'Castelo', 9, 8, 2, STONE, 'pedra', [[.12, 0, .88, .14, 1], [.0, .12, .14, .88, 1], [.86, .12, 1, .88, 1], [.12, .86, .38, 1, 1], [.62, .86, .88, 1, 1], [.32, .25, .68, .65, 1.6],
    [0, 0, .18, .2, 1.8, 1], [.82, 0, 1, .2, 1.8, 1], [0, .8, .18, 1, 1.8, 1], [.82, .8, 1, 1, 1.8, 1]], 'ameias'),
  t('Rurais', 'Celeiro', 5, 4, 1, '#8d3b2b', 'madeira', [[0, 0, .7, 1, 1.3], [.7, .2, 1, .8, .7]], 'feno'),
  t('Rurais', 'Moinho', 3, 3, 2, WOOD, 'reboco', [[.1, .1, .9, .9, 1, 1]], 'pas'),
];
// profundidade própria por tipo; "Do mapa" no painel volta ao padrão global
const DEPTH: Record<string, number> = { 'Casa simples': .25, 'Casa nobre': .25, 'Casa com pátio': .25, Taverna: .35, 'Estalagem': .35, Templo: .5, Torre: .75, Castelo: .75 };
for (const m of TEMPLATES) { const d = DEPTH[m.name]; if (d !== undefined) m.depth = d; }
