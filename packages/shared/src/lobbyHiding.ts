/**
 * What the tree dresses a hidden light in, in the new lobby (`m3-lobby`; the park's hideSpots.ts says where it
 * hides): an autumn leaf worn as a hat, an acorn's cup, a lily leaf over the water, a twig and a petal. One
 * picture, cut from the lobby's own paintings.
 */
import { lobbyArt } from './lobbyPlan';

export const LOBBY3_HATS = { key: lobbyArt('hats'), w: 480, h: 360, scale: 2 } as const;
export const LOBBY3_HAT_FRAMES = {
  leaf: { x: 2, y: 2, w: 191, h: 181 },
  cup: { x: 200, y: 2, w: 210, h: 134 },
  lily: { x: 200, y: 142, w: 250, h: 109 },
  twig: { x: 2, y: 190, w: 175, h: 103 },
  petal: { x: 190, y: 262, w: 85, h: 84 },
} as const satisfies Record<string, { x: number; y: number; w: number; h: number }>;
export type LobbyHat = keyof typeof LOBBY3_HAT_FRAMES;
