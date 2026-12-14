import { memo } from "react";
import { useDaw } from "../daw-hooks";
import type { Project, Track } from "../project/project-types";
import { ClipView } from "./ClipView";
import { TRACK_HEADER_WIDTH, TRACK_HEIGHT } from "./timeline-layout";
import { useTimelineView } from "./timeline-view-store";

type TrackRowProps = {
  track: Track;
  assets: Project["assets"];
  /** Width of the lane in pixels. */
  laneWidth: number;
  onSeek: (time: number) => void;
};

export const TrackRow = memo(function TrackRow({ track, assets, laneWidth, onSeek }: TrackRowProps) {
  const daw = useDaw();
  const pixelsPerSecond = useTimelineView(view => view.pixelsPerSecond);

  return (
    <div className="flex border-b border-white/5" style={{ height: TRACK_HEIGHT }}>
      <div
        className="sticky left-0 z-20 flex shrink-0 items-center gap-2 border-r border-white/10 bg-slate-900 px-3"
        style={{ width: TRACK_HEADER_WIDTH }}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-200" title={track.name}>
          {track.name}
        </span>
        <button
          type="button"
          onClick={() => daw.removeTrack(track.id)}
          aria-label={`Remove track ${track.name}`}
          title="Remove track"
          className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-slate-100"
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </button>
      </div>
      <div
        className="relative shrink-0"
        style={{ width: laneWidth }}
        onPointerDown={event => {
          if (event.button === 0) {
            onSeek((event.clientX - event.currentTarget.getBoundingClientRect().left) / pixelsPerSecond);
          }
        }}
      >
        {track.clips.map(clip => (
          <ClipView key={clip.id} clip={clip} name={assets[clip.assetId].name} pixelsPerSecond={pixelsPerSecond} />
        ))}
      </div>
    </div>
  );
});
