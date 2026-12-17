import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useStore } from "zustand";
import { useDaw, usePlaybackPosition, useProject } from "../daw-hooks";
import { getProjectDuration } from "../project/project";
import type { TrackId } from "../project/project-types";
import { getAudibleTrackIds } from "../project/track-mixer";
import { TimeRuler } from "./TimeRuler";
import { TrackRow } from "./TrackRow";
import { ZoomControls } from "./ZoomControls";
import { RULER_HEIGHT, TRACK_HEADER_WIDTH } from "./timeline-layout";
import { createTimelineViewStore, TimelineViewContext } from "./timeline-view-store";
import { getFitPixelsPerSecond, zoomAroundAnchor, type TimelineZoom } from "./zoom";

const BUTTON_ZOOM_FACTOR = 1.5;
// Exponent of the zoom factor per pixel of wheel movement with Ctrl or Cmd pressed.
const WHEEL_ZOOM_SPEED = 0.002;
// Pixels per line of wheel events that scroll by lines, like mouse wheels in Firefox.
const WHEEL_LINE_HEIGHT = 16;

type TimelineProps = {
  selectedTrackId: TrackId | null;
  onSelectTrack: (trackId: TrackId) => void;
  /** Imports files that are dropped onto the timeline at the time of the drop position. */
  onDropFiles: (files: File[], start: number) => void;
};

/** Ruler and tracks with their clips. The lanes scroll horizontally, the ruler and the track headers stay in place. */
export function Timeline({ selectedTrackId, onSelectTrack, onDropFiles }: TimelineProps) {
  const { engine } = useDaw();
  const project = useProject();
  const audibleTrackIds = useMemo(() => getAudibleTrackIds(project), [project]);
  const [viewStore] = useState(createTimelineViewStore);
  const pixelsPerSecond = useStore(viewStore, view => view.pixelsPerSecond);
  const viewportWidth = useStore(viewStore, view => view.viewportWidth);
  const [isDragOver, setIsDragOver] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const playheadLineRef = useRef<HTMLDivElement>(null);
  const playheadMarkerRef = useRef<HTMLDivElement>(null);
  const pendingScrollLeftRef = useRef<number | null>(null);
  const previousDurationRef = useRef(0);
  const previousPlayheadRef = useRef({ position: 0, isPlaying: false });
  const projectDuration = getProjectDuration(project);
  // Half a view of space after the project end, as drop target and to keep the end of the project readable.
  const laneWidth = Math.max(projectDuration * pixelsPerSecond + viewportWidth / 2, viewportWidth);

  useLayoutEffect(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const measure = () => viewStore.setState({ viewportWidth: Math.max(0, element.clientWidth - TRACK_HEADER_WIDTH) });
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(element);

    return () => observer.disconnect();
  }, [viewStore]);

  // Stores the scroll position right away instead of waiting for the scroll event, so that the tiles of the new range are
  // drawn before the next paint.
  const scrollLanesTo = useCallback(
    (scrollLeft: number) => {
      const element = scrollRef.current;

      if (element) {
        element.scrollLeft = scrollLeft;
        viewStore.setState({ scrollLeft: element.scrollLeft });
      }
    },
    [viewStore],
  );

  const applyZoom = useCallback(
    (zoom: TimelineZoom) => {
      if (zoom.pixelsPerSecond === viewStore.getState().pixelsPerSecond) {
        scrollLanesTo(zoom.scrollLeft);

        return;
      }

      // Applied after the lanes got their new width, because the browser limits the scroll position to the old one.
      pendingScrollLeftRef.current = zoom.scrollLeft;
      viewStore.setState({ pixelsPerSecond: zoom.pixelsPerSecond });
    },
    [scrollLanesTo, viewStore],
  );

  useLayoutEffect(() => {
    if (pendingScrollLeftRef.current !== null) {
      scrollLanesTo(pendingScrollLeftRef.current);
      pendingScrollLeftRef.current = null;
    }
  }, [pixelsPerSecond, scrollLanesTo]);

  // Shows the whole project as soon as the first files arrive.
  useLayoutEffect(() => {
    if (previousDurationRef.current === 0 && projectDuration > 0) {
      applyZoom({
        pixelsPerSecond: getFitPixelsPerSecond(projectDuration, viewStore.getState().viewportWidth),
        scrollLeft: 0,
      });
    }

    previousDurationRef.current = projectDuration;
  }, [applyZoom, projectDuration, viewStore]);

  useEffect(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      // Replaces the browser zoom, which can only be prevented by a non-passive listener.
      event.preventDefault();

      const deltaY = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * WHEEL_LINE_HEIGHT : event.deltaY;
      const anchorX = event.clientX - element.getBoundingClientRect().left - element.clientLeft - TRACK_HEADER_WIDTH;
      const zoom = { pixelsPerSecond: viewStore.getState().pixelsPerSecond, scrollLeft: element.scrollLeft };

      applyZoom(zoomAroundAnchor(zoom, Math.exp(-deltaY * WHEEL_ZOOM_SPEED), Math.max(0, anchorX)));
    };

    element.addEventListener("wheel", handleWheel, { passive: false });

    return () => element.removeEventListener("wheel", handleWheel);
  }, [applyZoom, viewStore]);

  const updatePlayhead = useCallback(
    (position: number) => {
      const x = position * pixelsPerSecond;

      for (const playhead of [playheadLineRef.current, playheadMarkerRef.current]) {
        if (playhead) {
          playhead.style.transform = `translateX(${x}px)`;
        }
      }

      const element = scrollRef.current;
      const previous = previousPlayheadRef.current;
      const { isPlaying } = engine.getTransportState();

      if (element) {
        const leftEdge = element.scrollLeft;
        const rightEdge = leftEdge + viewStore.getState().viewportWidth;
        const isOutside = x < leftEdge || x > rightEdge;
        // The previous position is kept in seconds, so that zooming does not look like a movement of the playhead.
        const hasPassedRightEdge = previous.position * pixelsPerSecond <= rightEdge && x > rightEdge;

        // Turns the page when playback leaves the view, unless the user scrolled away from the playhead before. Starting
        // playback and jumping back, for example with Stop, bring the playhead back into the view.
        if (
          (isPlaying && hasPassedRightEdge) ||
          (isOutside && ((isPlaying && !previous.isPlaying) || position < previous.position))
        ) {
          scrollLanesTo(x);
        }
      }

      previousPlayheadRef.current = { position, isPlaying };
    },
    [engine, pixelsPerSecond, scrollLanesTo, viewStore],
  );

  usePlaybackPosition(updatePlayhead);

  const seek = useCallback((time: number) => engine.seek(time), [engine]);

  function zoomBy(factor: number) {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const view = viewStore.getState();
    const playheadX = engine.getPosition() * view.pixelsPerSecond - element.scrollLeft;
    // Zooms around the playhead if it is visible, otherwise around the middle of the view.
    const anchorX = playheadX >= 0 && playheadX <= view.viewportWidth ? playheadX : view.viewportWidth / 2;

    applyZoom(zoomAroundAnchor({ pixelsPerSecond: view.pixelsPerSecond, scrollLeft: element.scrollLeft }, factor, anchorX));
  }

  function getDropTime(clientX: number): number {
    const element = scrollRef.current;

    if (!element) {
      return 0;
    }

    const viewX = clientX - element.getBoundingClientRect().left - element.clientLeft - TRACK_HEADER_WIDTH;

    // Drops onto the track headers start at the beginning.
    return viewX > 0 ? (element.scrollLeft + viewX) / viewStore.getState().pixelsPerSecond : 0;
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragOver(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
      setIsDragOver(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOver(false);

    const files = Array.from(event.dataTransfer.files);

    if (files.length > 0) {
      onDropFiles(files, getDropTime(event.clientX));
    }
  }

  return (
    <TimelineViewContext value={viewStore}>
      <div
        ref={scrollRef}
        data-testid="timeline"
        className={`relative min-h-0 flex-1 overflow-auto overscroll-none rounded-2xl border bg-slate-950/70 transition-colors ${
          isDragOver ? "border-cyan-300" : "border-white/10"
        }`}
        onScroll={event => viewStore.setState({ scrollLeft: event.currentTarget.scrollLeft })}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="relative min-h-full" style={{ width: TRACK_HEADER_WIDTH + laneWidth }}>
          <div className="sticky top-0 z-30 flex bg-slate-900" style={{ height: RULER_HEIGHT }}>
            <ZoomControls
              onZoomOut={() => zoomBy(1 / BUTTON_ZOOM_FACTOR)}
              onZoomIn={() => zoomBy(BUTTON_ZOOM_FACTOR)}
              onFit={() =>
                applyZoom({
                  pixelsPerSecond: getFitPixelsPerSecond(projectDuration, viewStore.getState().viewportWidth),
                  scrollLeft: 0,
                })
              }
            />
            <TimeRuler width={laneWidth} onSeek={seek} playheadRef={playheadMarkerRef} />
          </div>
          <div className="relative">
            {project.tracks.map(track => (
              <TrackRow
                key={track.id}
                track={track}
                assets={project.assets}
                laneWidth={laneWidth}
                isSelected={track.id === selectedTrackId}
                isAudible={audibleTrackIds.has(track.id)}
                onSelect={onSelectTrack}
                onSeek={seek}
              />
            ))}
            <div
              ref={playheadLineRef}
              className="pointer-events-none absolute inset-y-0 z-10 w-px bg-amber-300"
              style={{ left: TRACK_HEADER_WIDTH }}
            />
          </div>
          {project.tracks.length === 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center text-sm text-slate-400"
              style={{ top: RULER_HEIGHT }}
            >
              Drop audio files here or use “Import audio”.
            </div>
          )}
        </div>
      </div>
    </TimelineViewContext>
  );
}
