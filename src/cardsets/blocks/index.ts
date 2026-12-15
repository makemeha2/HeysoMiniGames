import type { CardSet } from '../types';
import { pixelPicture } from './PixelPicture';
import { SPRITES } from './sprites';

const blocks: CardSet = {
  id: 'blocks',
  name: '블록 친구들',
  order: 1,
  cards: SPRITES.map(({ id, name, background, art }) => ({ id, name, background, Picture: pixelPicture(art) })),
};

export default blocks;
