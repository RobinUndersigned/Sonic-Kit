import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { useStore } from "zustand";
import { useDaw, useEffectsStatus } from "../daw-hooks";
import type { EffectId, EffectType, Track, TrackId } from "../project/project-types";
import { EFFECT_TYPES, getEffectLabel } from "./effect-catalog";
import { getDroppedEffectIndex, getEffectDropGap } from "./effect-drop";
import { EFFECT_DRAG_TYPE, EffectCard } from "./EffectCard";

type EffectChainPanelProps = {
  /** Track whose effects are shown, `null` if the project has no tracks. */
  trackId: TrackId | null;
};

/** Device panel of the selected track. The signal flows from left to right through its effects. */
export function EffectChainPanel({ trackId }: EffectChainPanelProps) {
  const track = useTrack(trackId);

  return (
    <div data-testid="effect-chain-panel" className="flex min-h-0 flex-1 flex-col">
      {track ? (
        // A new chain per track resets the drag state and the scroll position.
        <EffectChain key={track.id} track={track} />
      ) : (
        <p className="flex flex-1 items-center justify-center text-sm text-slate-400">
          Import audio to add effects to its tracks.
        </p>
      )}
    </div>
  );
}

/** Name of the track whose effects are shown, and whether the effects are loading or bypassed. */
export function EffectChainStatus({ trackId }: EffectChainPanelProps) {
  const track = useTrack(trackId);
  const effectsStatus = useEffectsStatus();

  return (
    <>
      {track && (
        <span className="truncate text-sm text-slate-400" title={track.name}>
          {track.name}
        </span>
      )}
      {effectsStatus.kind === "loading" && <span className="text-xs text-slate-500">Loading effects…</span>}
      {effectsStatus.kind === "failed" && (
        <p role="alert" className="ml-auto truncate text-sm text-rose-300" title={effectsStatus.message}>
          Effects are bypassed: {effectsStatus.message}
        </p>
      )}
    </>
  );
}

function useTrack(trackId: TrackId | null): Track | undefined {
  const daw = useDaw();

  return useStore(daw.store, ({ project }) => project.tracks.find(({ id }) => id === trackId));
}

type EffectDrag = {
  effectId: EffectId;
  /** Gap before the card with this index, `null` while the pointer is outside of the chain. */
  gap: number | null;
};

function EffectChain({ track }: { track: Track }) {
  const daw = useDaw();
  const sampleRate = daw.getSampleRate();
  const [drag, setDrag] = useState<EffectDrag | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const effectCount = track.effects.length;
  const previousEffectCountRef = useRef(effectCount);
  const draggedIndex = drag ? track.effects.findIndex(({ id }) => id === drag.effectId) : -1;

  // Reveals added effects, which are appended at the end of the chain.
  useEffect(() => {
    const row = rowRef.current;

    if (row && effectCount > previousEffectCountRef.current) {
      row.scrollTo({ left: row.scrollWidth, behavior: "smooth" });
    }

    previousEffectCountRef.current = effectCount;
  }, [effectCount]);

  const handleDragStart = useCallback((effectId: EffectId) => setDrag({ effectId, gap: null }), []);
  const handleDragEnd = useCallback(() => setDrag(null), []);

  function getDropGap(clientX: number): number {
    const cards = rowRef.current?.querySelectorAll("[data-effect-card]") ?? [];
    const centers = Array.from(cards, card => {
      const bounds = card.getBoundingClientRect();

      return bounds.left + bounds.width / 2;
    });

    return getEffectDropGap(centers, clientX);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!drag || !event.dataTransfer.types.includes(EFFECT_DRAG_TYPE)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";

    const gap = getDropGap(event.clientX);

    if (gap !== drag.gap) {
      setDrag({ ...drag, gap });
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (drag && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
      setDrag({ ...drag, gap: null });
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!drag || draggedIndex === -1) {
      return;
    }

    event.preventDefault();
    setDrag(null);

    const index = getDroppedEffectIndex(draggedIndex, getDropGap(event.clientX));

    if (index !== draggedIndex) {
      daw.moveEffect(track.id, drag.effectId, index);
    }
  }

  // Gaps next to the dragged card would leave the chain unchanged.
  function showsDropIndicator(gap: number): boolean {
    return drag?.gap === gap && gap !== draggedIndex && gap !== draggedIndex + 1;
  }

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={`Effects of ${track.name}`}
      className="flex min-h-0 flex-1 items-start overflow-x-auto p-3"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {track.effects.map((effect, index) => (
        <div key={effect.id} className="flex shrink-0 self-stretch">
          <ChainConnector showsDropIndicator={showsDropIndicator(index)} />
          <EffectCard
            trackId={track.id}
            effect={effect}
            index={index}
            effectCount={effectCount}
            sampleRate={sampleRate}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          />
        </div>
      ))}
      <div className="flex shrink-0 self-stretch">
        <ChainConnector showsDropIndicator={showsDropIndicator(effectCount)} />
        <AddEffectMenu hint={effectCount === 0} onAdd={type => daw.addEffect(track.id, type)} />
      </div>
    </div>
  );
}

/** Arrow of the signal flow between two devices, replaced by the drop position while an effect is dragged. */
function ChainConnector({ showsDropIndicator }: { showsDropIndicator: boolean }) {
  return (
    <div className="flex w-5 shrink-0 items-center justify-center self-stretch" aria-hidden>
      {showsDropIndicator ? (
        <div data-testid="effect-drop-indicator" className="h-full w-1 rounded-full bg-cyan-300" />
      ) : (
        <svg viewBox="0 0 8 12" className="w-2 text-slate-600" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 2l4 4-4 4" />
        </svg>
      )}
    </div>
  );
}

type AddEffectMenuProps = {
  /** Explains the chain while it has no effects. */
  hint: boolean;
  onAdd: (type: EffectType) => void;
};

function AddEffectMenu({ hint, onAdd }: AddEffectMenuProps) {
  return (
    <div className="flex w-44 shrink-0 flex-col gap-2 self-start rounded-xl border border-dashed border-white/15 p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Add effect</p>
      {EFFECT_TYPES.map(type => (
        <button
          key={type}
          type="button"
          aria-label={`Add ${getEffectLabel(type)}`}
          className="rounded-md bg-white/5 px-3 py-1.5 text-left text-sm text-slate-200 transition hover:bg-white/10"
          onClick={() => onAdd(type)}
        >
          <span aria-hidden className="mr-1.5 text-cyan-300">
            +
          </span>
          {getEffectLabel(type)}
        </button>
      ))}
      {hint && <p className="text-xs text-slate-500">The signal flows from left to right through the effects.</p>}
    </div>
  );
}
