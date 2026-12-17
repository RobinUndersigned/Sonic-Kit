import { useId, useState, type KeyboardEvent } from "react";
import { EffectChainPanel, EffectChainStatus } from "../effects/EffectChainPanel";
import { MixerPanel } from "../mixer/MixerPanel";
import type { TrackId } from "../project/project-types";

const TABS = [
  { id: "effects", label: "Effects" },
  { id: "mixer", label: "Mixer" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const TAB_STEPS = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
]);

type BottomPanelProps = {
  /** Track whose effects are shown, `null` if the project has no tracks. */
  selectedTrackId: TrackId | null;
  onSelectTrack: (trackId: TrackId) => void;
};

/** Panel below the timeline with the effects of the selected track and the mixer as tabs. */
export function BottomPanel({ selectedTrackId, onSelectTrack }: BottomPanelProps) {
  const idPrefix = useId();
  const [activeTab, setActiveTab] = useState<TabId>("effects");
  const panelId = `${idPrefix}-panel`;
  const getTabId = (tab: TabId) => `${idPrefix}-${tab}`;

  // Arrow keys select the neighboring tab and move the focus with it, as the tabs are a single stop of the Tab key.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = TAB_STEPS.get(event.key);

    if (step === undefined) {
      return;
    }

    event.preventDefault();

    const activeIndex = TABS.findIndex(({ id }) => id === activeTab);
    const nextTab = TABS[(activeIndex + step + TABS.length) % TABS.length].id;

    setActiveTab(nextTab);
    document.getElementById(getTabId(nextTab))?.focus();
  }

  return (
    <section className="flex h-80 shrink-0 flex-col rounded-2xl border border-white/10 bg-slate-950/70">
      <header className="flex min-w-0 items-center gap-3 border-b border-white/10 px-4 py-2">
        <div role="tablist" aria-label="Effects and mixer" className="flex shrink-0 gap-1" onKeyDown={handleKeyDown}>
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              id={getTabId(id)}
              type="button"
              role="tab"
              aria-selected={id === activeTab}
              aria-controls={panelId}
              tabIndex={id === activeTab ? 0 : -1}
              className={`rounded-md px-2.5 py-0.5 text-sm font-semibold transition ${
                id === activeTab ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {activeTab === "effects" && <EffectChainStatus trackId={selectedTrackId} />}
      </header>
      <div id={panelId} role="tabpanel" aria-labelledby={getTabId(activeTab)} className="flex min-h-0 flex-1 flex-col">
        {activeTab === "effects" ? (
          <EffectChainPanel trackId={selectedTrackId} />
        ) : (
          <MixerPanel selectedTrackId={selectedTrackId} onSelectTrack={onSelectTrack} />
        )}
      </div>
    </section>
  );
}
