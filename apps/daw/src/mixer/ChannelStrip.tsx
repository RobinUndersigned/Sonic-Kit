import { memo } from "react";
import { Knob } from "../components/Knob";
import { useDaw } from "../daw-hooks";
import type { Track, TrackId } from "../project/project-types";
import { FaderSection, VolumeValue } from "./FaderSection";
import { formatPan, PAN_KNOB_RANGE } from "./mixer-scales";
import { MuteSoloButtons } from "./MuteSoloButtons";

type ChannelStripProps = {
  track: Track;
  /** Whether the effect panel shows the effects of this track. */
  isSelected: boolean;
  /** Whether the track reaches the master, which it does not while it is muted or another track is soloed. */
  isAudible: boolean;
  onSelect: (trackId: TrackId) => void;
};

/** Mixer channel of a track: pan, mute, solo, fader and meter. */
export const ChannelStrip = memo(function ChannelStrip({ track, isSelected, isAudible, onSelect }: ChannelStripProps) {
  const daw = useDaw();

  function setVolume(volume: number) {
    daw.setTrackVolume(track.id, volume);
  }

  return (
    <div
      role="group"
      aria-label={track.name}
      data-testid="channel-strip"
      className={`flex shrink-0 flex-col gap-2 rounded-xl border p-2 ${
        isSelected ? "border-cyan-300/40 bg-slate-800" : "border-white/10 bg-slate-900"
      }`}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        title={track.name}
        className={`w-0 min-w-full truncate rounded-md px-2 py-1 text-left text-xs font-medium transition ${
          isSelected ? "bg-cyan-300/15 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
        }`}
        onClick={() => onSelect(track.id)}
      >
        {track.name}
      </button>
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="flex w-18 shrink-0 flex-col items-center gap-2">
          <Knob
            label="Pan"
            value={Math.round(track.pan * 100)}
            range={PAN_KNOB_RANGE}
            defaultValue={0}
            formatter={formatPan}
            onChange={panPercent => daw.setTrackPan(track.id, panPercent / 100)}
          />
          <MuteSoloButtons track={track} isAudible={isAudible} />
          <div className="mt-auto">
            <VolumeValue volume={track.volume} onChange={setVolume} />
          </div>
        </div>
        <FaderSection source={track.id} label={track.name} volume={track.volume} onChange={setVolume} />
      </div>
    </div>
  );
});
