import { describe, expect, it } from 'vitest';
import { TAG_BUTTON_GAP, overOwl, tagButtonTop } from './tagButton';

/** The button at its own place in the top-right corner of a 390-wide phone. */
const BTN = { left: 214, top: 76, width: 164, height: 44 };
const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

describe("feather tag's button in the top-right corner (OP-466, OP-501)", () => {
  it('keeps its own place while nothing stands there', () => {
    expect(tagButtonTop(BTN, [])).toBeNull();
    // A card with no size (none showing) is nothing.
    expect(tagButtonTop(BTN, [box(214, 62, 164, 0)])).toBeNull();
  });

  it("stands just under the stage quiz's card, never over it", () => {
    const card = box(200, 62, 180, 268);
    const top = tagButtonTop(BTN, [card])!;
    expect(top).toBe(62 + 268 + TAG_BUTTON_GAP);
    expect(top).toBeGreaterThan(card.bottom);
  });

  it("stands under the keepers' ribbon where the ribbon reaches across a phone, clear of its ×", () => {
    // "Map is Under Construction!" centred under the bar, its × at the right end, at 390 wide.
    const ribbon = box(70, 62, 250, 42);
    const top = tagButtonTop(BTN, [ribbon])!;
    expect(top).toBe(ribbon.bottom + TAG_BUTTON_GAP);
    // The × (the ribbon's last 37 px) and the button no longer share a pixel.
    const cross = box(ribbon.right - 37, ribbon.top, 32, 32);
    expect(top).toBeGreaterThan(cross.bottom);
  });

  it('keeps its own place beside a ribbon that keeps to the left (a computer)', () => {
    expect(tagButtonTop({ ...BTN, left: 1100 }, [box(12, 62, 560, 34)])).toBeNull();
  });

  it('goes under both the ribbon and a card under it', () => {
    const ribbon = box(70, 62, 250, 42);
    const card = box(12, 112, 366, 80);
    expect(tagButtonTop(BTN, [ribbon, card])).toBe(card.bottom + TAG_BUTTON_GAP);
  });
});

describe("feather tag's button keeps off the visitor's own owl (OP-532)", () => {
  const btn = { left: 330, right: 488, top: 118, bottom: 162 };
  it('counts the button over an owl it covers, or comes within a few px of', () => {
    expect(overOwl(btn, { left: 400, right: 456, top: 100, bottom: 190 })).toBe(true);
    expect(overOwl(btn, { left: 300, right: 327, top: 120, bottom: 160 })).toBe(true);
  });
  it('not over an owl clear of it, nor with no owl, nor while the button is not drawn', () => {
    expect(overOwl(btn, { left: 100, right: 156, top: 300, bottom: 390 })).toBe(false);
    expect(overOwl(btn, null)).toBe(false);
    expect(overOwl({ left: 0, right: 0, top: 0, bottom: 0 }, { left: 0, right: 56, top: 0, bottom: 90 })).toBe(false);
  });
});
