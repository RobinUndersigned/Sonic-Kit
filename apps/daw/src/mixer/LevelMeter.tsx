import { useCallback, useRef, type CSSProperties } from "react";
import { useDaw, useLevelMeter } from "../daw-hooks";
import type { MeterSource } from "./level-meter-loop";
import { hasStereoMeterClipped, type StereoMeter } from "./meter-ballistics";
import { createMeterGradient, formatPeakDb, getLevelPosition } from "./mixer-scales";

const METER_GRADIENT = createMeterGradient();
const STEREO_CHANNELS = ["left", "right"] as const;

type LevelMeterProps = {
  source: MeterSource;
  /** Size of the meter. */
  className?: string;
  /** For example padding that aligns the bars with a scale. */
  style?: CSSProperties;
};

/**
 * Stereo peak meter with a peak hold line per channel. It updates the DOM directly on every animation frame, so it
 * does not re-render.
 */
export function LevelMeter({ source, className = "", style }: LevelMeterProps) {
  const coverRefs = useRef<(HTMLDivElement | null)[]>([]);
  const holdRefs = useRef<(HTMLDivElement | null)[]>([]);

  const update = useCallback((meter: StereoMeter) => {
    STEREO_CHANNELS.forEach((channelName, index) => {
      const channel = meter[channelName];
      const cover = coverRefs.current[index];
      const hold = holdRefs.current[index];

      if (cover && hold) {
        cover.style.transform = `scaleY(${1 - getLevelPosition(channel.level)})`;
        // The line sits at the bottom of the bar and moves up by its height, minus its own thickness at the top.
        hold.style.transform = `translateY(calc(${-getLevelPosition(channel.peakHold)} * (100% - 1px)))`;
        hold.style.visibility = channel.peakHold > 0 ? "visible" : "hidden";
      }
    });
  }, []);

  useLevelMeter(source, update);

  return (
    <div className={`flex shrink-0 gap-px ${className}`} style={style} aria-hidden>
      {STEREO_CHANNELS.map((channelName, index) => (
        <div
          key={channelName}
          className="relative h-full flex-1 overflow-hidden rounded-[1px]"
          style={{ background: METER_GRADIENT }}
        >
          <div
            ref={element => {
              coverRefs.current[index] = element;
            }}
            className="absolute inset-0 origin-top bg-slate-950/85"
          />
          <div
            ref={element => {
              holdRefs.current[index] = element;
            }}
            className="invisible absolute inset-0"
          >
            <div className="absolute inset-x-0 bottom-0 h-px bg-white/90" />
          </div>
        </div>
      ))}
    </div>
  );
}

type PeakReadoutProps = {
  source: MeterSource;
  /** Name of the track or master in the accessible name. */
  label: string;
};

/** Highest peak since the last reset, red after a peak above 0 dB. A click resets it. */
export function PeakReadout({ source, label }: PeakReadoutProps) {
  const { meters } = useDaw();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const update = useCallback((meter: StereoMeter) => {
    const button = buttonRef.current;

    if (!button) {
      return;
    }

    const text = formatPeakDb(meter.maxPeak);
    const hasClipped = String(hasStereoMeterClipped(meter));

    if (button.textContent !== text) {
      button.textContent = text;
    }

    if (button.dataset.clipped !== hasClipped) {
      button.dataset.clipped = hasClipped;
    }
  }, []);

  useLevelMeter(source, update);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`Reset the peak level of ${label}`}
      title="Highest peak in dB since the last reset. Click to reset."
      data-testid="peak-readout"
      className="h-4 min-w-8 rounded-sm bg-slate-950/80 px-1 text-[10px] leading-4 tabular-nums text-slate-300 transition hover:bg-slate-800 data-[clipped=true]:bg-rose-500 data-[clipped=true]:text-white"
      onClick={() => meters.resetMaxPeak(source)}
    />
  );
}
