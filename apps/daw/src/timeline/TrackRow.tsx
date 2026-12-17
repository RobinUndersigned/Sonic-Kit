import { memo } from "react";
import { useDaw } from "../daw-hooks";
import { LevelMeter } from "../mixer/LevelMeter";
import { MuteSoloButtons } from "../mixer/MuteSoloButtons";
import type { Project, Track, TrackId } from "../project/project-types";
import { ClipView } from "./ClipView";
import { TRACK_HEADER_WIDTH, TRACK_HEIGHT } from "./timeline-layout";
import { useTimelineView } from "./timeline-view-store";

type TrackRowProps = {
  track: Track;
  assets: Project["assets"];
  /** Width of the lane in pixels. */
  laneWidth: number;
  /** Whether the effect panel shows the effects of this track. */
  isSelected: boolean;
  /** Whether the track reaches the master, which it does not while it is muted or another track is soloed. */
  isAudible: boolean;
  onSelect: (trackId: TrackId) => void;
  onSeek: (time: number) => void;
};

export const TrackRow = memo(function TrackRow({
  track,
  assets,
  laneWidth,
  isSelected,
  isAudible,
  onSelect,
  onSeek,
}: TrackRowProps) {
  const daw = useDaw();
  const pixelsPerSecond = useTimelineView(view => view.pixelsPerSecond);
  const effectCount = track.effects.length;

  return (
    <div className="flex border-b border-white/5" style={{ height: TRACK_HEIGHT }}>
      <div
        className={`sticky left-0 z-20 flex shrink-0 gap-2 border-r border-white/10 py-2 pr-2 pl-3 ${
          isSelected ? "bg-slate-800" : "bg-slate-900"
        }`}
        style={{ width: TRACK_HEADER_WIDTH }}
      >
        {isSelected && <div className="absolute inset-y-0 left-0 w-1 bg-cyan-300" aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={isSelected}
              title={track.name}
              className={`min-w-0 flex-1 self-stretch truncate text-left text-sm font-medium transition ${
                isSelected ? "text-white" : "text-slate-300 hover:text-white"
              }`}
              onClick={() => onSelect(track.id)}
            >
              {track.name}
            </button>
            <button
              type="button"
              onClick={() => daw.removeTrack(track.id)}
              aria-label={`Remove track ${track.name}`}
              title="Remove track"
              className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-slate-100"
            >
              <svg
                viewBox="0 0 16 16"
                className="size-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="M3 3l10 10M13 3L3 13" />
              </svg>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <MuteSoloButtons track={track} isAudible={isAudible} />
            {effectCount > 0 && (
              <span
                className="rounded bg-cyan-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200"
                title={`${effectCount} ${effectCount === 1 ? "effect" : "effects"}`}
              >
                FX {effectCount}
              </span>
            )}
          </div>
        </div>
        <LevelMeter source={track.id} className="w-[7px]" />
      </div>
      <div
        className={`relative shrink-0 ${isSelected ? "bg-white/[0.03]" : ""}`}
        style={{ width: laneWidth }}
        onPointerDown={event => {
          if (event.button === 0) {
            onSelect(track.id);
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
