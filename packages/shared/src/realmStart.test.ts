import { describe, expect, it } from 'vitest';
import { ANCHORS, ROOMS } from '../rooms';
import { pointInPolygon } from './geometry';
import { interactablesIn } from './interactables';
import { KIT_ART } from './kitArt';
import { NPC_TALK_RADIUS, npcsIn } from './npcs';
import { QUESTS, TOWN_NPCS } from './questCatalog';
import { START_FLOOR, START_NOTICES, START_OPENINGS, START_SPOTS, START_VOTE } from './realmStart';
import { ROOM_H, ROOM_W } from './room';

/** The realms whose start is laid out on the template so far (OP-276: the stained-glass realm first, for the owner to look at before the rest). */
const STARTS = ['glass'] as const;

const onFloor = (p: { x: number; y: number }) => pointInPolygon(p, START_FLOOR);
const inRect = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

describe("every realm's start, one screen from above (OP-276)", () => {
  it("lays out the template as wireframe 1 does: the floor between the two openings, the guardian over the vote spot, the pieces' feet on the floor's back edge", () => {
    const { back, on } = START_OPENINGS;
    // The openings stand at the floor's back edge, the knot-hole on the left and the way on on the right.
    expect(back.x + back.w).toBeLessThan(START_SPOTS.questPost.x);
    expect(on.x).toBeGreaterThan(START_SPOTS.tradingNest.x);
    expect(onFloor({ x: back.x + back.w / 2, y: back.y + back.h + 10 })).toBe(true);
    expect(onFloor({ x: on.x + on.w / 2, y: on.y + on.h + 10 })).toBe(true);
    // The vote spot is front and centre, right under the guardian's foot, and all of it is floor.
    expect(Math.abs(START_VOTE.x + START_VOTE.w / 2 - START_SPOTS.idol.x)).toBeLessThanOrEqual(5);
    expect(START_VOTE.y).toBeGreaterThanOrEqual(START_SPOTS.idol.y);
    for (const c of [{ x: START_VOTE.x, y: START_VOTE.y }, { x: START_VOTE.x + START_VOTE.w, y: START_VOTE.y + START_VOTE.h }]) expect(onFloor(c)).toBe(true);
    // Nothing stands on floor an owl walks behind it on: the guardian's base and the pieces' feet are the floor's edge.
    expect(onFloor({ x: START_SPOTS.idol.x, y: START_SPOTS.idol.y - 10 })).toBe(false);
    expect(onFloor({ x: START_SPOTS.questPost.x, y: START_SPOTS.questPost.y - 10 })).toBe(false);
    expect(START_SPOTS.decor.length).toBeGreaterThanOrEqual(3);
    expect(START_SPOTS.decor.length).toBeLessThanOrEqual(5);
  });

  it('stands the planter by the post on the street at the guardian\'s feet, not hung on the start screen\'s tree (OP-480)', () => {
    const [first] = START_SPOTS.decor;
    const { questPost, idol } = START_SPOTS;
    // Between the post and the guardian, right of the post's box: the knot-hole's tree is painted left of the post.
    expect(first.x - first.w / 2).toBeGreaterThan(questPost.x);
    expect(first.x).toBeLessThan(idol.x - 120);
    // Its foot on the floor's back edge, in front of the guardian's base: floor just in front of it, none behind it.
    expect(onFloor({ x: first.x, y: first.y + 8 })).toBe(true);
    expect(onFloor({ x: first.x, y: first.y - 8 })).toBe(false);
    expect(first.y).toBeGreaterThan(questPost.y);
  });

  for (const realm of STARTS) {
    describe(realm, () => {
      it('has a few short lines on its notice board, plain words for a young player (OP-478)', () => {
        const lines = START_NOTICES[realm] ?? [];
        expect(lines.length).toBeGreaterThanOrEqual(3);
        expect(lines.length).toBeLessThanOrEqual(5);
        for (const line of lines) {
          // Short enough to read on the board's face at a glance; plain letters, no emoji.
          expect(line.length, line).toBeLessThanOrEqual(20);
          expect(line, line).toMatch(/^[A-Za-z0-9 ,.!'’?-]+$/);
          expect(line.toLowerCase(), line).not.toMatch(/grown/);
        }
        // What it says to do is here: its quest owl by name.
        expect(lines.some((l) => l.includes(npcsIn(realm)[0]!.name))).toBe(true);
      });

      const room = ROOMS[realm]!;

      it('is one screen wide, painted by its start-screen slot, its floor the template (or the template opened onto a plaza below it)', () => {
        expect(room.size.w).toBe(ROOM_W);
        expect(room.backgrounds).toEqual([{ key: `kit-${realm}-start-screen`, x: 0, y: 0 }]);
        expect(KIT_ART[`kit-${realm}-start-screen`]?.slot).toBe('start-screen');
        if (room.size.h === ROOM_H) expect(room.walkable).toEqual([START_FLOOR]);
        // Grown (plaza.ts, Nov 8): the template's back and sides are kept, corner for corner, and its front opened.
        else for (const p of START_FLOOR.filter((q) => q.y < 800)) expect(room.walkable[0]).toContainEqual(p);
      });

      it('leads where it did: the knot-hole back to the tree, the vote spot, and the way on to its course', () => {
        const [back, idol, on] = room.doors;
        expect(back!.id).toBe('to-hub');
        expect(back!.to).toEqual({ room: 'hub', spawn: 'from-glass' });
        expect(back!.toTree).toEqual({ room: 'l3', spawn: 'glass' });
        expect(back!.toNew).toEqual({ room: 'm3-hall', spawn: 'from-glass' });
        expect(idol!.id).toBe('idol');
        expect(idol!.rect).toEqual(START_VOTE);
        expect(on!.id).toBe('portal');
        expect(ANCHORS[realm]!['idol']).toEqual({ x: START_SPOTS.idol.x, y: START_SPOTS.idol.y });
        for (const spawn of Object.values(room.spawns)) {
          expect(onFloor(spawn)).toBe(true);
          for (const d of room.doors) expect(inRect(spawn, d.rect)).toBe(false);
        }
      });

      it('draws its quest post, trading nest and decor from its kit slots, at the template spots', () => {
        const pieces = room.pieces ?? [];
        expect(pieces.find((p) => p.id === 'quest-post')).toMatchObject({ key: `kit-${realm}-quest-post`, x: START_SPOTS.questPost.x, y: START_SPOTS.questPost.y });
        expect(pieces.find((p) => p.id === 'trading-nest')).toMatchObject({ key: `kit-${realm}-trading-nest`, x: START_SPOTS.tradingNest.x, y: START_SPOTS.tradingNest.y });
        const decor = pieces.filter((p) => p.id.startsWith('decor-'));
        expect(decor.length).toBeGreaterThanOrEqual(3);
        for (const p of pieces) {
          expect(KIT_ART[p.key], p.key).toBeDefined();
          expect(p.key.startsWith(`kit-${realm}-`), p.key).toBe(true);
        }
        for (const d of decor) expect(KIT_ART[d.key]!.slot).toBe('decor');
      });

      it('has something to do: a quest owl at the post with a quest of its own about this start, and a leaf pile', () => {
        const owls = npcsIn(realm);
        expect(owls).toHaveLength(1);
        const owl = owls[0]!;
        expect(onFloor(owl.pos)).toBe(true);
        expect(owl.pos.y).toBeGreaterThan(START_SPOTS.questPost.y);
        expect(Math.abs(owl.pos.x - START_SPOTS.questPost.x)).toBeLessThanOrEqual(NPC_TALK_RADIUS);
        // It wears a hat: the realm's, standing in until its artist's realm hat is delivered.
        expect(owl.look.wear?.head).toBeTruthy();
        const leaves = interactablesIn(realm).filter((i) => i.kind === 'leaf-pile');
        expect(leaves.length).toBeGreaterThanOrEqual(1);
        for (const l of leaves) expect(room.walkable.some((poly) => pointInPolygon(l.pos, poly)), l.id).toBe(true);
        const own = QUESTS.filter((q) => q.giver === owl.id);
        expect(own.length).toBeGreaterThanOrEqual(1);
        expect(own.some((q) => q.steps.some((s) => s.goal.kind === 'interact' && s.goal.what === 'leaf-pile' && s.goal.room === realm))).toBe(true);
      });

      it('is not one of the open town, so no quest given elsewhere sends an owl to its door (a realm may be gated)', () => {
        expect(TOWN_NPCS.some((n) => n.room === realm)).toBe(false);
        const owl = npcsIn(realm)[0]!;
        for (const q of QUESTS.filter((q) => q.giver !== owl.id)) {
          for (const s of q.steps) {
            const g = s.goal as { npc?: string; room?: string };
            expect(g.npc, q.id).not.toBe(owl.id);
            expect(g.room, q.id).not.toBe(realm);
          }
        }
      });
    });
  }
});

describe('the glass realm until the new climb opens (OP-522)', () => {
  it('has no notice and no map line that sends an owl to the climb', async () => {
    const { SHARE_ACTIVITIES } = await import('./activityShare');
    for (const line of START_NOTICES['glass'] ?? []) expect(line.toLowerCase(), line).not.toMatch(/climb/);
    const glass = SHARE_ACTIVITIES.find((a) => a.id === 'glass-realm')!;
    expect(glass.line.toLowerCase()).not.toMatch(/climb/);
  });
});
