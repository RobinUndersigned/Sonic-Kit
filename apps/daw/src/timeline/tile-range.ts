/** Width of the canvas tiles of long strips like waveforms and the ruler, in CSS pixels. */
export const TILE_WIDTH = 512;

export type TileRange = {
  first: number;
  /** Index after the last tile. */
  end: number;
};

/**
 * Determines the tiles of a strip that intersect a visible range. Only these tiles are rendered, so that long strips
 * at high zoom levels do not need huge canvases.
 *
 * @param stripWidth Width of the strip in pixels.
 * @param visibleStart Start of the visible range relative to the strip start in pixels, may be negative.
 * @param visibleEnd End of the visible range relative to the strip start in pixels.
 */
export function getTileRange(stripWidth: number, visibleStart: number, visibleEnd: number): TileRange {
  const tileCount = Math.ceil(stripWidth / TILE_WIDTH);
  const first = Math.min(tileCount, Math.max(0, Math.floor(visibleStart / TILE_WIDTH)));
  const end = Math.max(first, Math.min(tileCount, Math.ceil(visibleEnd / TILE_WIDTH)));

  return { first, end };
}
