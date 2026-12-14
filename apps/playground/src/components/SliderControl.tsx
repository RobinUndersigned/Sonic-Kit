import { EditableValue } from "./EditableValue.tsx";
import {
  clampNumber,
  interpolateLogarithmic,
  normalizeLogarithmic,
  roundToStep,
} from "../utils/scale-math";

type SliderScale = "linear" | "logarithmic";

type SliderControlProps = {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  valueFormatter?: (value: number) => string;
  editableValue?: boolean;
  /** Logarithmic sliders give low values more travel. They require a positive `min`. */
  scale?: SliderScale;
  disabled?: boolean;
  onChange: (value: number) => void;
};

const LOGARITHMIC_SLIDER_POSITIONS = 1000;

export function SliderControl({
  label,
  min,
  max,
  step,
  value,
  valueFormatter = defaultValueFormatter,
  editableValue = false,
  scale = "linear",
  disabled = false,
  onChange,
}: SliderControlProps) {
  const isLogarithmic = scale === "logarithmic" && min > 0;
  const rangeProps = isLogarithmic
    ? {
        min: 0,
        max: LOGARITHMIC_SLIDER_POSITIONS,
        step: 1,
        value: Math.round(
          normalizeLogarithmic(clampNumber(value, min, max), min, max) * LOGARITHMIC_SLIDER_POSITIONS,
        ),
      }
    : { min, max, step, value };

  function handleRangeChange(rangeValue: number) {
    if (!isLogarithmic) {
      onChange(rangeValue);
      return;
    }

    const logarithmicValue = interpolateLogarithmic(min, max, rangeValue / LOGARITHMIC_SLIDER_POSITIONS);
    onChange(clampNumber(roundToStep(logarithmicValue, step), min, max));
  }

  return (
    <label
      className={`space-y-2 rounded-xl border border-white/10 bg-slate-950/40 p-3 text-sm text-slate-200${
        disabled ? " opacity-50" : ""
      }`}
    >
      <span className="flex items-center justify-between gap-3 font-medium">
        <span>{label}</span>
        {editableValue && !disabled ? (
          <EditableValue
            value={value}
            min={min}
            max={max}
            step={step}
            formatter={valueFormatter}
            onCommit={onChange}
          />
        ) : (
          <span className="text-xs text-cyan-200">{valueFormatter(value)}</span>
        )}
      </span>
      <input
        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-cyan-400 disabled:cursor-not-allowed"
        type="range"
        {...rangeProps}
        disabled={disabled}
        onChange={event => handleRangeChange(Number(event.currentTarget.value))}
      />
    </label>
  );
}

function defaultValueFormatter(value: number): string {
  return value.toString();
}
