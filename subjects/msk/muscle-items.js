// SpeedMSK · Muscle deck for the individual muscles built by
// tools/build_muscle_atlas.py. These items give the atlas ITEMS entries
// (names, typing strings, colours) without changing any existing MSK id.
import { MUSCLE_PARTS } from './muscle-parts.js?v=173';

export const deck = {
  id: 'muscle_atlas',
  titulo: 'Muscles',
  cor: '#b84a45',
  ctx: [],
  itens: MUSCLE_PARTS.map(part => ({
    id: part.id,
    pt: part.en,
    en: part.en,
    alt: [part.pt],
    dica: part.en,
    fatos: [],
  })),
};

export const colors = Object.fromEntries(MUSCLE_PARTS.map(part => [part.id, part.color]));
