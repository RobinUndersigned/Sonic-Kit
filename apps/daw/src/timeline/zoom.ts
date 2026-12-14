export const MIN_PIXELS_PER_SECOND = 0.5;
export const MAX_PIXELS_PER_SECOND = 1000;
export const DEFAULT_PIXELS_PER_SECOND = 50;
// Free space after the project end when the whole project is fitted into the view.
const FIT_PADDING_FACTOR = 1.05;

export type TimelineZoom = {
  pixelsPerSecond: number;
  /** Horizontal scroll position of the lanes in pixels. */
  scrollLeft: number;
};

export function clampPixelsPerSecond(pixelsPerSecond: number): number {
  return Math.min(MAX_PIXELS_PER_SECOND, Math.max(MIN_PIXELS_PER_SECOND, pixelsPerSecond));
}

/**
 * Zoom level that shows a whole project in the visible width of the lanes.
 *
 * @returns The default zoom level if the project or the view is empty.
 */
export function getFitPixelsPerSecond(duration: number, viewportWidth: number): number {
  if (duration <= 0 || viewportWidth <= 0) {
    return DEFAULT_PIXELS_PER_SECOND;
  }

  return clampPixelsPerSecond(viewportWidth / (duration * FIT_PADDING_FACTOR));
}

/**
 * Changes the zoom level so that the time at the anchor keeps its position in the view.
 *
 * @param zoom Current zoom level and scroll position.
 * @param factor Factor for the zoom level, values above 1 zoom in.
 * @param anchorX Position of the anchor in the visible part of the lanes, in pixels.
 */
export function zoomAroundAnchor(zoom: TimelineZoom, factor: number, anchorX: number): TimelineZoom {
  const pixelsPerSecond = clampPixelsPerSecond(zoom.pixelsPerSecond * factor);
  const anchorTime = (zoom.scrollLeft + anchorX) / zoom.pixelsPerSecond;

  return { pixelsPerSecond, scrollLeft: Math.max(0, anchorTime * pixelsPerSecond - anchorX) };
}
