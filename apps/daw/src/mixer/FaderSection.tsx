import { EditableValue, roundToStep } from "@sonic-kit/audio-ui";
import type { MeterSource } from "./level-meter-loop";
import { LevelMeter, PeakReadout } from "./LevelMeter";
import { FADER_THUMB_HEIGHT } from "./mixer-layout";
import { dbToGain, formatLevelDb, gainToDb, getLevelScaleMarks, VOLUME_DB_RANGE } from "./mixer-scales";
import { VolumeFader } from "./VolumeFader";

const SCALE_MARKS = getLevelScaleMarks();

type FaderSectionProps = {
  source: MeterSource;
  /** Name of the track or master in accessible names. */
  label: string;
  /** Linear gain of the fader. */
  volume: number;
  onChange: (volume: number) => void;
};

/** Fader of a channel next to its meter on the same level scale, below the highest peak since the last reset. */
export function FaderSection({ source, label, volume, onChange }: FaderSectionProps) {
  return (
    <div className="flex min-h-0 shrink-0 flex-col gap-1">
      <div className="flex justify-end">
        <PeakReadout source={source} label={label} />
      </div>
      <div className="flex min-h-0 flex-1 gap-1">
        <VolumeFader label={`Volume of ${label}`} volume={volume} onChange={onChange} />
        <LevelScale />
        <LevelMeter source={source} className="w-[13px]" style={{ paddingBlock: FADER_THUMB_HEIGHT / 2 }} />
      </div>
    </div>
  );
}

type VolumeValueProps = {
  /** Linear gain. */
  volume: number;
  onChange: (volume: number) => void;
};

/** Volume in dB, which can be typed after a double click. */
export function VolumeValue({ volume, onChange }: VolumeValueProps) {
  const levelDb = gainToDb(volume);

  return (
    <EditableValue
      value={Number.isFinite(levelDb) ? roundToStep(levelDb, VOLUME_DB_RANGE.step) : levelDb}
      min={VOLUME_DB_RANGE.min}
      max={VOLUME_DB_RANGE.max}
      step={VOLUME_DB_RANGE.step}
      formatter={formatLevelDb}
      onCommit={typedLevelDb => onChange(dbToGain(typedLevelDb))}
    />
  );
}

/** Decibel labels at the heights of the fader thumb and the meter. */
function LevelScale() {
  return (
    <div className="relative w-5 shrink-0 text-[9px] leading-none text-slate-500" aria-hidden>
      {SCALE_MARKS.map(mark => (
        <span
          key={mark.label}
          className="absolute inset-x-0 translate-y-1/2 text-center tabular-nums"
          style={{
            bottom: `calc(${FADER_THUMB_HEIGHT / 2}px + ${mark.position} * (100% - ${FADER_THUMB_HEIGHT}px))`,
          }}
        >
          {mark.label}
        </span>
      ))}
    </div>
  );
}
