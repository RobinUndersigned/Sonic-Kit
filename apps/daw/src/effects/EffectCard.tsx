import { memo, useRef, type DragEvent, type ReactNode } from "react";
import { useDaw } from "../daw-hooks";
import type { Effect, EffectId, TrackId } from "../project/project-types";
import { getEffectLabel } from "./effect-catalog";
import type { EffectEditorProps } from "./effect-editor";
import { EightBandEqEditor } from "./EightBandEqEditor";
import { FilterEditor } from "./FilterEditor";
import { ThreeBandEqEditor } from "./ThreeBandEqEditor";

/** Data transfer type of dragged effect cards. Drops of other data, like files, are ignored by the chain. */
export const EFFECT_DRAG_TYPE = "application/x-sonic-kit-effect";

type EffectCardProps = {
  trackId: TrackId;
  effect: Effect;
  /** Position of the effect in the chain. */
  index: number;
  effectCount: number;
  sampleRate: number;
  onDragStart: (effectId: EffectId) => void;
  onDragEnd: () => void;
};

/** Device with the settings of an effect. Its header is the drag handle, so knobs and charts stay draggable. */
export const EffectCard = memo(function EffectCard({
  trackId,
  effect,
  index,
  effectCount,
  sampleRate,
  onDragStart,
  onDragEnd,
}: EffectCardProps) {
  const daw = useDaw();
  const cardRef = useRef<HTMLElement>(null);
  const label = getEffectLabel(effect.type);

  function handleDragStart(event: DragEvent<HTMLElement>) {
    const card = cardRef.current;

    event.dataTransfer.setData(EFFECT_DRAG_TYPE, effect.id);
    event.dataTransfer.effectAllowed = "move";

    // Shows the whole card instead of only the header under the pointer.
    if (card) {
      const bounds = card.getBoundingClientRect();

      event.dataTransfer.setDragImage(card, event.clientX - bounds.left, event.clientY - bounds.top);
    }

    onDragStart(effect.id);
  }

  return (
    <article
      ref={cardRef}
      data-effect-card
      data-testid="effect"
      aria-label={label}
      className="flex shrink-0 flex-col rounded-xl border border-white/10 bg-slate-900"
    >
      <header
        draggable
        title="Drag to move the effect"
        className="flex cursor-grab items-center gap-2 border-b border-white/10 px-2 py-1.5 active:cursor-grabbing"
        onDragStart={handleDragStart}
        onDragEnd={onDragEnd}
      >
        <button
          type="button"
          aria-pressed={effect.enabled}
          aria-label={`${label} on`}
          title={effect.enabled ? "Bypass effect" : "Enable effect"}
          className={`flex size-5 items-center justify-center rounded-full transition ${
            effect.enabled ? "bg-cyan-400 text-slate-950" : "bg-white/10 text-slate-400 hover:bg-white/20"
          }`}
          onClick={() => daw.updateEffect(trackId, { ...effect, enabled: !effect.enabled })}
        >
          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M8 2v6M4.5 4.5a5 5 0 1 0 7 0" />
          </svg>
        </button>
        <h3 className="flex-1 truncate text-sm font-semibold text-slate-100">{label}</h3>
        <HeaderButton
          label={`Move ${label} left`}
          title="Move left"
          disabled={index === 0}
          onClick={() => daw.moveEffect(trackId, effect.id, index - 1)}
        >
          <path d="M10 3L5 8l5 5" />
        </HeaderButton>
        <HeaderButton
          label={`Move ${label} right`}
          title="Move right"
          disabled={index === effectCount - 1}
          onClick={() => daw.moveEffect(trackId, effect.id, index + 1)}
        >
          <path d="M6 3l5 5-5 5" />
        </HeaderButton>
        <HeaderButton label={`Remove ${label}`} title="Remove effect" onClick={() => daw.removeEffect(trackId, effect.id)}>
          <path d="M4 4l8 8M12 4l-8 8" />
        </HeaderButton>
      </header>
      {/* Bypassed effects stay editable, so they can be prepared before switching them on. */}
      <div className={`p-3 transition-opacity ${effect.enabled ? "" : "opacity-50"}`}>
        <EffectEditor effect={effect} sampleRate={sampleRate} onChange={next => daw.updateEffect(trackId, next)} />
      </div>
    </article>
  );
});

type HeaderButtonProps = {
  label: string;
  title: string;
  disabled?: boolean;
  onClick: () => void;
  /** Paths of the 16 × 16 icon. */
  children: ReactNode;
};

function HeaderButton({ label, title, disabled = false, onClick, children }: HeaderButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      disabled={disabled}
      className="rounded-md p-1 text-slate-400 transition enabled:hover:bg-white/10 enabled:hover:text-slate-100 disabled:opacity-30"
      onClick={onClick}
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function EffectEditor({ effect, sampleRate, onChange }: EffectEditorProps<Effect>) {
  switch (effect.type) {
    case "filter":
      return <FilterEditor effect={effect} sampleRate={sampleRate} onChange={onChange} />;
    case "three-band-eq":
      return <ThreeBandEqEditor effect={effect} sampleRate={sampleRate} onChange={onChange} />;
    case "eight-band-eq":
      return <EightBandEqEditor effect={effect} sampleRate={sampleRate} onChange={onChange} />;
  }
}
