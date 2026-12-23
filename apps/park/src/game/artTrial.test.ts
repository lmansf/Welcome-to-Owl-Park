import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LOBBY3_ID } from '@owl-park/shared';
import { ROOMS } from '../rooms';
import { ART_TRIALS, DEFAULT_ART_TRIALS, HOLLOW_LIGHT, HOLLOW_PAINTS, TRIAL_DEPTH, artTrialFor, hidePaintedPieces, trialBeyond, trialBoxLabel, trialTint } from './artTrial';
import { BOWL_DEPTH } from './bowlView';
import { EDGE_DEPTH } from './edgeView';

// The drawing code is not run here: only which painting a page asks for, and where it sits.
vi.mock('phaser', () => ({ default: {} }));

const ART = join(__dirname, '../../public/art');

describe('art trials (?art=hollow)', () => {
  it('paints the Great Hollow on every page but ?art=old', () => {
    for (const q of ['', '?room=m3-hall', '?room=m3-hall&art=hollow', '?art=partygrove', '?art=HOLLOW', '?art=__proto__', '?art=hollow2']) {
      expect(artTrialFor(q, 'm3-hall')?.key, q).toBe('hollow-painted');
    }
    expect(artTrialFor('?art=old', 'm3-hall')).toBeNull();
    expect(artTrialFor('?room=m3-hall&art=old', 'm3-hall')).toBeNull();
    // Another room is drawn as it is, the trial named or not.
    for (const q of ['', '?art=hollow', '?art=old']) expect(artTrialFor(q, 'hub'), q).toBeNull();
  });

  it('keeps only trials that exist', () => {
    for (const t of DEFAULT_ART_TRIALS) expect(Object.hasOwn(ART_TRIALS, t), t).toBe(true);
  });

  it('paints rooms that exist, from a picture the build ships, or one that says it waits for its picture', () => {
    for (const t of Object.values(ART_TRIALS)) {
      expect(ROOMS[t.room], t.room).toBeDefined();
      if (!t.untilArt) expect(existsSync(join(ART, `${t.key}.webp`)), t.key).toBe(true);
    }
  });

  it('paints the new lobby’s floor whole once its picture ships, its box over the room until then', () => {
    const lobby = ART_TRIALS['lobby']!;
    expect(lobby.room).toBe(LOBBY3_ID);
    expect(lobby.key).toBe('m3-lobby-floor');
    expect(lobby.untilArt).toBe(true);
    for (const q of ['', `?room=${LOBBY3_ID}`]) expect(artTrialFor(q, LOBBY3_ID)?.key, q).toBe('m3-lobby-floor');
    expect(artTrialFor('?art=old', LOBBY3_ID)).toBeNull();
    // Its box names the picture and the size it is drawn at, the whole room.
    expect(trialBoxLabel(lobby, ROOMS[LOBBY3_ID]!)).toBe('m3-lobby-floor  4800×2700');
    // What shows past the room's edges is its picture's own only once the picture ships.
    expect(trialBeyond('', LOBBY3_ID, () => false)).toBeNull();
    expect(trialBeyond('', LOBBY3_ID, () => true)).toBe(lobby.beyond);
    expect(trialBeyond('', 'm3-hall', () => true)).toBe(ART_TRIALS['hollow']!.beyond);
    expect(trialBeyond('', 'hub', () => true)).toBeNull();
  });

  it('lies over the room’s drawn floor and wall, and under its roots, floor edge, pieces and owls', () => {
    expect(TRIAL_DEPTH).toBeGreaterThan(BOWL_DEPTH.lines);
    expect(TRIAL_DEPTH).toBeLessThan(EDGE_DEPTH.litter);
  });

  it('draws the Great Hollow’s painting in a gentler light than it was painted in, warm, and never by much (OP-370)', () => {
    const hollow = ART_TRIALS['hollow']!;
    expect(trialTint(hollow, '')).toBe(HOLLOW_LIGHT);
    const [r, g, b] = [(HOLLOW_LIGHT >> 16) & 255, (HOLLOW_LIGHT >> 8) & 255, HOLLOW_LIGHT & 255];
    // Darker than the picture as painted, by no more than a fifth in any colour: toned down, not repainted.
    for (const c of [r, g, b]) {
      expect(c).toBeLessThan(255);
      expect(c).toBeGreaterThanOrEqual(255 * 0.75);
    }
    // More taken from the blue than the red: the room stays the warm inside of a tree.
    expect(r).toBeGreaterThanOrEqual(g);
    expect(g).toBeGreaterThanOrEqual(b);
  });

  it('tries another light from the address, and only one that is a colour', () => {
    const hollow = ART_TRIALS['hollow']!;
    expect(trialTint(hollow, '?arttint=ffffff')).toBe(0xffffff);
    expect(trialTint(hollow, '?arttint=C0B0A0')).toBe(0xc0b0a0);
    expect(trialTint(hollow, '?arttint=red')).toBe(HOLLOW_LIGHT);
    expect(trialTint(hollow, '?arttint=12345')).toBe(HOLLOW_LIGHT);
    expect(trialTint({ room: 'x', key: 'y', beyond: '#000' }, '')).toBeUndefined();
  });

  it('puts away only the Great Hollow’s doorways it paints itself, never a perch an owl stands on (OP-418)', () => {
    const ids = new Set((ROOMS['m3-hall']!.pieces ?? []).map((p) => p.id));
    for (const id of HOLLOW_PAINTS) expect(ids.has(id), id).toBe(true);
    expect(new Set(HOLLOW_PAINTS).size).toBe(HOLLOW_PAINTS.length);
    // Roots, ledges and anything else that stands are drawn as before.
    for (const id of HOLLOW_PAINTS) expect(id).not.toMatch(/^root-(ink|glass|grove|market)-/);
    expect(ART_TRIALS['hollow']!.paints).toBe(HOLLOW_PAINTS);
  });

  it('hides only the pieces it is named for, and leaves the rest as they stand', () => {
    const img = (name: string) => {
      const o = { name, visible: true, setVisible(v: boolean) { o.visible = v; return o; } };
      return o;
    };
    const pieces = [img('to-grove-door'), img('root-0-log'), img(''), img('knothole')];
    const n = hidePaintedPieces(ART_TRIALS['hollow']!, pieces as never);
    expect(n).toBe(2);
    expect(pieces.map((p) => p.visible)).toEqual([false, true, true, false]);
    // A trial that paints nothing hides nothing.
    expect(hidePaintedPieces({ room: 'm3-hall', key: 'k', beyond: '#000' }, pieces as never)).toBe(0);
  });
});
