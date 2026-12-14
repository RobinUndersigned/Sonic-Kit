import { useCallback, useRef } from "react";
import { useDaw, usePlaybackPosition, useProject, useTransportState } from "../daw-hooks";
import { getProjectDuration } from "../project/project";
import { formatTime } from "../timeline/format-time";

/** Play, pause and stop buttons with the transport position. */
export function TransportBar() {
  const { engine } = useDaw();
  const { isPlaying } = useTransportState();
  const projectDuration = getProjectDuration(useProject());
  const timeRef = useRef<HTMLSpanElement>(null);

  // Writes the text directly, so that playback does not re-render the bar on every animation frame.
  const updateTime = useCallback(
    (position: number) => {
      if (timeRef.current) {
        timeRef.current.textContent = `${formatTime(position, 3)} / ${formatTime(projectDuration, 3)}`;
      }
    },
    [projectDuration],
  );

  usePlaybackPosition(updateTime);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => engine.stop()}
        aria-label="Stop"
        title="Stop (Home)"
        className="rounded-xl bg-white/10 p-2.5 text-white transition hover:bg-white/20"
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
          <rect x="3" y="3" width="10" height="10" rx="1" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => (isPlaying ? engine.pause() : engine.play())}
        disabled={projectDuration === 0}
        aria-label={isPlaying ? "Pause" : "Play"}
        title={isPlaying ? "Pause (Space)" : "Play (Space)"}
        className="rounded-xl bg-cyan-400 p-2.5 text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40"
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
          {isPlaying ? (
            <path d="M4 3h3v10H4zM9 3h3v10H9z" />
          ) : (
            <path d="M4.5 2.5v11a.5.5 0 0 0 .76.43l9-5.5a.5.5 0 0 0 0-.86l-9-5.5a.5.5 0 0 0-.76.43z" />
          )}
        </svg>
      </button>
      <span
        ref={timeRef}
        data-testid="transport-time"
        className="min-w-48 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 font-mono text-sm tabular-nums text-slate-200"
      />
    </div>
  );
}
