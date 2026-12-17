import { useMemo } from "react";
import { useDaw, useProject } from "../daw-hooks";
import type { TrackId } from "../project/project-types";
import { getAudibleTrackIds } from "../project/track-mixer";
import { ChannelStrip } from "./ChannelStrip";
import { FaderSection, VolumeValue } from "./FaderSection";
import { MASTER_METER } from "./level-meter-loop";

type MixerPanelProps = {
  selectedTrackId: TrackId | null;
  onSelectTrack: (trackId: TrackId) => void;
};

/** Channel strips of all tracks and the master, which sums them. */
export function MixerPanel({ selectedTrackId, onSelectTrack }: MixerPanelProps) {
  const project = useProject();
  const audibleTrackIds = useMemo(() => getAudibleTrackIds(project), [project]);

  return (
    <div data-testid="mixer-panel" className="flex min-h-0 flex-1">
      <div role="group" aria-label="Tracks" className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-3">
        {project.tracks.map(track => (
          <ChannelStrip
            key={track.id}
            track={track}
            isSelected={track.id === selectedTrackId}
            isAudible={audibleTrackIds.has(track.id)}
            onSelect={onSelectTrack}
          />
        ))}
        {project.tracks.length === 0 && (
          <p className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Import audio to mix its tracks.
          </p>
        )}
      </div>
      <div className="flex shrink-0 border-l border-white/10 p-3">
        <MasterStrip volume={project.master.volume} />
      </div>
    </div>
  );
}

function MasterStrip({ volume }: { volume: number }) {
  const daw = useDaw();

  function setVolume(nextVolume: number) {
    daw.setMasterVolume(nextVolume);
  }

  return (
    <div
      role="group"
      aria-label="Master"
      data-testid="master-strip"
      className="flex shrink-0 flex-col gap-2 rounded-xl border border-white/10 bg-slate-900 p-2"
    >
      <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-300">Master</p>
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="flex w-18 shrink-0 flex-col items-center justify-end">
          <VolumeValue volume={volume} onChange={setVolume} />
        </div>
        <FaderSection source={MASTER_METER} label="Master" volume={volume} onChange={setVolume} />
      </div>
    </div>
  );
}
