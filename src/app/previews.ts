// Small pictures for the Unlock Shop and the Gallery.

import { createDraft, item, type Draft } from '../engine/index.ts';
import { drawBackground, drawPop, drawSilhouette, drawStick, popRect } from './draw.ts';
import { drawIcon } from './toppings.ts';

type C = CanvasRenderingContext2D;

/** A picture of one shop item, filling a w×h box. */
export function drawItemPreview(c: C, id: string, w: number, h: number, still: boolean) {
  const it = item(id);
  const sample = (patch: Partial<Draft>): Draft => ({
    ...createDraft({ id: `p-${id}`, mouldId: 'classic' }),
    layers: [{ flavourId: 'banana', units: 100 }],
    stage: 'result',
    ...patch,
  });
  switch (it.category) {
    case 'flavour': {
      const d = sample({ layers: [{ flavourId: id, units: 100 }] });
      drawPop(c, popRect('classic', { x: 0, y: 2, w, h: h - 4 }, 0.5), d);
      break;
    }
    case 'coating': {
      const d = sample({ coatingId: id, coverage: 'half' });
      drawPop(c, popRect('classic', { x: 0, y: 2, w, h: h - 4 }, 0.5), d);
      break;
    }
    case 'mould':
      drawSilhouette(c, id, { x: 0, y: 0, w, h }, it.event || it.rare ? it.colour : '#FF8BD1');
      break;
    case 'stick':
      drawStick(c, id, w / 2, h * 0.1, h * 0.9, Math.min(18, w * 0.18));
      break;
    case 'background':
      c.save();
      c.beginPath();
      c.roundRect(4, 4, w - 8, h - 8, 12);
      c.clip();
      c.translate(4, 4);
      drawBackground(c, id, w - 8, h - 8, 0, still);
      c.restore();
      break;
    default:
      drawIcon(c, id, w, h);
  }
}

/** A saved pop on its own background. */
export function drawGalleryThumb(c: C, pop: Draft, w: number, h: number, still: boolean) {
  drawBackground(c, pop.backgroundId, w, h, 0, still);
  drawPop(c, popRect(pop.mouldId, { x: 0, y: h * 0.06, w, h: h * 0.88 }, 0.6), pop);
}
