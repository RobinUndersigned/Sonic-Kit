import { useDaw } from "../daw-hooks";
import type { Track } from "../project/project-types";

type MuteSoloButtonsProps = {
  track: Track;
  /** Whether the track reaches the master, which it does not while it is muted or another track is soloed. */
  isAudible: boolean;
};

const BUTTON_CLASS_NAME = "h-6 w-7 shrink-0 rounded text-[11px] font-bold transition";
const IDLE_CLASS_NAME = "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white";

/** Mute and solo buttons of a track. Mute marks tracks that are silent because other tracks are soloed. */
export function MuteSoloButtons({ track, isAudible }: MuteSoloButtonsProps) {
  const daw = useDaw();
  const isSilencedBySolo = !isAudible && !track.muted;

  return (
    <div className="flex gap-1">
      <button
        type="button"
        aria-pressed={track.muted}
        aria-label={`Mute ${track.name}`}
        title={isSilencedBySolo ? "Mute (silenced by solo)" : "Mute"}
        className={`${BUTTON_CLASS_NAME} ${
          track.muted
            ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
            : isSilencedBySolo
              ? "bg-white/5 text-amber-300 ring-1 ring-amber-400/70 ring-inset hover:bg-white/10"
              : IDLE_CLASS_NAME
        }`}
        onClick={() => daw.setTrackMuted(track.id, !track.muted)}
      >
        M
      </button>
      <button
        type="button"
        aria-pressed={track.soloed}
        aria-label={`Solo ${track.name}`}
        title="Solo"
        className={`${BUTTON_CLASS_NAME} ${
          track.soloed ? "bg-sky-400 text-slate-950 hover:bg-sky-300" : IDLE_CLASS_NAME
        }`}
        onClick={() => daw.setTrackSoloed(track.id, !track.soloed)}
      >
        S
      </button>
    </div>
  );
}
