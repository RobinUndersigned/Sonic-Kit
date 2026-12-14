import { TRACK_HEADER_WIDTH } from "./timeline-layout";

type ZoomControlsProps = {
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
};

const BUTTON_CLASS_NAME =
  "rounded-md px-2 py-0.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white";

/** Zoom buttons in the corner between the ruler and the track headers. */
export function ZoomControls({ onZoomOut, onZoomIn, onFit }: ZoomControlsProps) {
  return (
    <div
      className="sticky left-0 z-20 flex shrink-0 items-center gap-1 border-r border-b border-white/10 bg-slate-900 px-2"
      style={{ width: TRACK_HEADER_WIDTH }}
    >
      <span className="mr-auto text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Zoom</span>
      <button type="button" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out" className={BUTTON_CLASS_NAME}>
        −
      </button>
      <button type="button" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in" className={BUTTON_CLASS_NAME}>
        +
      </button>
      <button type="button" onClick={onFit} title="Fit the project into the view" className={BUTTON_CLASS_NAME}>
        Fit
      </button>
    </div>
  );
}
