// Atari 2600 NTSC Framebuffer Renderer for River Raid
import { NTSC_RGB } from './rom-data.js';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './game-core.js';

/**
 * Convert a 160x199 TIA color index framebuffer into an RGBA Uint8ClampedArray
 * @param {Uint8Array} frameBuffer 160 * 199 TIA color indices
 * @param {Uint8ClampedArray} rgbaOut 160 * 199 * 4 RGBA bytes
 */
export function renderFrameToRgba(frameBuffer, rgbaOut) {
  const len = SCREEN_WIDTH * SCREEN_HEIGHT;
  for (let i = 0; i < len; i++) {
    const colorIdx = (frameBuffer[i] >>> 1) & 0x7F;
    const rgb = NTSC_RGB[colorIdx];
    const dst = i << 2;
    rgbaOut[dst] = rgb[0];
    rgbaOut[dst + 1] = rgb[1];
    rgbaOut[dst + 2] = rgb[2];
    rgbaOut[dst + 3] = 255;
  }
  return rgbaOut;
}

export class CanvasRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = SCREEN_WIDTH;
    this.canvas.height = SCREEN_HEIGHT;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.imageData = this.ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  /**
   * Draw the current game framebuffer to the canvas
   * @param {Uint8Array} frameBuffer
   */
  render(frameBuffer) {
    renderFrameToRgba(frameBuffer, this.imageData.data);
    this.ctx.putImageData(this.imageData, 0, 0);
  }
}
