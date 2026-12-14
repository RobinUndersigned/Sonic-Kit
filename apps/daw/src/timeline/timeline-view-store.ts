import { createContext, useContext } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";
import { getTileRange, type TileRange } from "./tile-range";
import { DEFAULT_PIXELS_PER_SECOND } from "./zoom";

export type TimelineView = {
  pixelsPerSecond: number;
  /** Horizontal scroll position of the lanes in pixels. */
  scrollLeft: number;
  /** Visible width of the lanes in pixels, without the track headers. */
  viewportWidth: number;
};

/** Zoom level and visible range of a timeline, kept outside React state so that scrolling only updates tiles. */
export type TimelineViewStore = StoreApi<TimelineView>;

export function createTimelineViewStore(): TimelineViewStore {
  return createStore<TimelineView>()(() => ({
    pixelsPerSecond: DEFAULT_PIXELS_PER_SECOND,
    scrollLeft: 0,
    viewportWidth: 0,
  }));
}

export const TimelineViewContext = createContext<TimelineViewStore | null>(null);

export function useTimelineView<T>(selector: (view: TimelineView) => T): T {
  const store = useContext(TimelineViewContext);

  if (!store) {
    throw new Error("useTimelineView must be used inside a TimelineViewContext provider.");
  }

  return useStore(store, selector);
}

/**
 * Tiles of a strip in the lanes that are visible or less than half a view width away, so that scrolling does not
 * reveal tiles before they are drawn.
 *
 * @param stripLeft Position of the strip in the lanes in pixels.
 * @param stripWidth Width of the strip in pixels.
 */
export function useVisibleTiles(stripLeft: number, stripWidth: number): TileRange {
  return useTimelineView(
    useShallow(view => {
      const overscan = view.viewportWidth / 2;

      return getTileRange(
        stripWidth,
        view.scrollLeft - overscan - stripLeft,
        view.scrollLeft + view.viewportWidth + overscan - stripLeft,
      );
    }),
  );
}
