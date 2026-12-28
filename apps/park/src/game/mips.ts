/**
 * Pictures a renderer can draw small without their edges breaking up. A painted owl stands about a
 * quarter of its picture's size in the lobby, and WebGL reads only four pixels of a picture for each one
 * it draws, so most of its outline was skipped and what was left was jagged. Given a picture whose sides
 * are powers of two it keeps smaller copies of it (mipmaps) and draws from the one that fits. The
 * Canvas renderer is told to do the same by its own setting (smoothSmall).
 */
import Phaser from 'phaser';

/** The next power of two at or above `n`. */
export function powerOfTwo(n: number): number {
  return 2 ** Math.ceil(Math.log2(Math.max(1, n)));
}

/** The picture stretched onto a canvas whose sides are powers of two. Whoever draws it sets its size on screen, as the owls' layers do. */
export function mipSized(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = powerOfTwo(img.width);
  c.height = powerOfTwo(img.height);
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
  }
  return c;
}

/** The Canvas renderer draws small pictures smoothly on this page (asked every frame: a resized canvas forgets it). */
export function smoothSmall(game: Phaser.Game): void {
  game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
    const { renderer } = game;
    if (renderer?.type === Phaser.CANVAS) (renderer as Phaser.Renderer.Canvas.CanvasRenderer).gameContext.imageSmoothingQuality = 'high';
  });
}
