import { useState } from "react";
import { clampNumber } from "./scale-math";

type EditableValueProps = {
  value: number;
  min: number;
  max: number;
  step: number;
  formatter: (value: number) => string;
  onCommit: (value: number) => void;
};

export function EditableValue({ value, min, max, step, formatter, onCommit }: EditableValueProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(() => value.toString());

  function commit() {
    const parsed = Number(draftValue);
    if (!Number.isFinite(parsed)) {
      setDraftValue(value.toString());
      setIsEditing(false);
      return;
    }

    const clamped = clampNumber(parsed, min, max);
    const rounded = Math.round(clamped / step) * step;
    onCommit(clampNumber(rounded, min, max));
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <input
        autoFocus
        // Stays above neighboring controls when it is wider than its column.
        className="relative z-10 w-24 rounded-md border border-cyan-300/40 bg-slate-900 px-2 py-1 text-right text-xs text-cyan-100 outline-none"
        type="number"
        min={min}
        max={max}
        step={step}
        value={draftValue}
        onChange={event => setDraftValue(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={event => {
          if (event.key === "Enter") {
            commit();
          }
          if (event.key === "Escape") {
            setDraftValue(value.toString());
            setIsEditing(false);
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      className="whitespace-nowrap rounded-md border border-transparent px-2 py-1 text-xs text-cyan-200 hover:border-cyan-300/30"
      onDoubleClick={() => {
        setDraftValue(value.toString());
        setIsEditing(true);
      }}
      title="Double click to type a value"
    >
      {formatter(value)}
    </button>
  );
}

