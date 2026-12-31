// A menu reads the same browser profile that the play scene consumes.
import { costs, items } from './progress.mjs';
import { upgrade } from './engine.mjs';

export function offer(save, index) {
  const level = save.levels[index];
  const price = costs[index][level] ?? null;
  const item = items[index];
  return {
    index,
    level,
    price,
    title: item.title,
    picture: `item${index}_${level}`,
    description: price === null ? '升级完成！' : item.description[level],
    available: price !== null && save.gems >= price,
  };
}

export function shopCount(save) {
  return items.reduce((n, _, i) => n + Number(offer(save, i).available), 0);
}

// Recheck the level and price against the latest stored profile at the time
// of the click. A second tab may have bought this level in the meantime.
export function buy(save, displayed) {
  const actual = offer(save, displayed.index);
  if (actual.price === null || actual.level !== displayed.level || actual.price !== displayed.price)
    return { status: 'changed' };
  if (!actual.available) return { status: 'short' };
  return { status: 'bought', awards: upgrade(save, actual.index) };
}

export function unseen(save) {
  return save.earned.filter((id) => !save.seen.includes(id));
}

// Snap in the original 640-wide integer coordinate system. An exact
// half-step chooses the card on the left. Fractional CSS pixels otherwise
// make a flick at the boundaries depend on which card we started from.
const WIDTH = 640,
  STRIDE = 520;
export const CARD_STEP = STRIDE / WIDTH;
export function landing(index, delta, elapsed) {
  const x = index * STRIDE - Math.round(delta * WIDTH);
  let target = Math.ceil((x - STRIDE / 2) / STRIDE);
  const offset = x - target * STRIDE;
  if (elapsed < 150 && Math.abs(offset) > 30 && Math.abs(offset) < 160) {
    target += Math.sign(offset);
  }
  return Math.max(0, Math.min(items.length - 1, target));
}
