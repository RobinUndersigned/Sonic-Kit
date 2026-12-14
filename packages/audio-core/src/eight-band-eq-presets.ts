import { EightBandEqBand, EightBandEqPreset } from "./types";

const BUTTERWORTH_Q = Math.SQRT1_2;
const BELL_Q = 1;
const ONE_OCTAVE_BELL_Q = Math.SQRT2;
const NOTCH_Q = 10;
const NEUTRAL_GAIN_DB = 0;
const OCTAVE_CENTER_FREQUENCIES = [63, 125, 250, 500, 1_000, 2_000, 4_000, 8_000];

/**
 * Neutral eight-band layout: low cut (off), low shelf, four bells, high shelf and high cut (off).
 */
export const DEFAULT_EIGHT_BAND_EQ_BANDS: readonly Required<EightBandEqBand>[] = [
  disabled(lowCut(30)),
  lowShelf(80, NEUTRAL_GAIN_DB),
  bell(200, NEUTRAL_GAIN_DB),
  bell(500, NEUTRAL_GAIN_DB),
  bell(1_200, NEUTRAL_GAIN_DB),
  bell(3_000, NEUTRAL_GAIN_DB),
  highShelf(8_000, NEUTRAL_GAIN_DB),
  disabled(highCut(18_000)),
];

/**
 * Predefined band configurations. Every preset defines all eight bands.
 */
export const EIGHT_BAND_EQ_PRESETS: readonly EightBandEqPreset[] = [
  {
    id: "standard",
    label: "Standard",
    description: "Neutral layout with two shelves and four bells at 0 dB. Low cut and high cut are off.",
    bands: DEFAULT_EIGHT_BAND_EQ_BANDS,
    outputGainDb: 0,
  },
  {
    id: "octave-bells",
    label: "Octave bells",
    description: "Eight bells spaced one octave apart from 63 Hz to 8 kHz, like a graphic EQ.",
    bands: OCTAVE_CENTER_FREQUENCIES.map(frequency =>
      bell(frequency, NEUTRAL_GAIN_DB, ONE_OCTAVE_BELL_Q),
    ),
    outputGainDb: 0,
  },
  {
    id: "vocal-presence",
    label: "Vocal presence",
    description: "Cuts rumble and mud, tames sibilance and adds presence around 3 kHz and air above 10 kHz.",
    bands: [
      lowCut(90),
      lowShelf(150, -2),
      bell(300, -3, 1.2),
      bell(800, -1.5, 1.5),
      bell(3_000, 3),
      bell(7_000, -2, 4),
      highShelf(10_000, 2.5),
      disabled(highCut(18_000)),
    ],
    outputGainDb: -1,
  },
  {
    id: "bass-boost",
    label: "Bass boost",
    description: "Lifts the low end, removes subsonic rumble and cuts mud around 250 Hz to keep clarity.",
    bands: [
      lowCut(25),
      lowShelf(100, 6),
      bell(250, -2),
      bell(500, NEUTRAL_GAIN_DB),
      bell(1_200, NEUTRAL_GAIN_DB),
      bell(3_000, NEUTRAL_GAIN_DB),
      highShelf(8_000, NEUTRAL_GAIN_DB),
      disabled(highCut(18_000)),
    ],
    outputGainDb: -4,
  },
  {
    id: "telephone",
    label: "Telephone",
    description: "Narrow 300 Hz to 3.4 kHz band with stacked cut filters and a nasal mid boost.",
    bands: [
      lowCut(300),
      lowCut(300),
      bell(500, -2),
      bell(1_000, 3),
      bell(1_800, 6, 1.4),
      bell(2_600, 3, 1.8),
      highCut(3_400),
      highCut(3_400),
    ],
    outputGainDb: -3,
  },
  {
    id: "hum-removal",
    label: "Hum removal (50 Hz)",
    description: "Notches 50 Hz mains hum and its harmonics up to 300 Hz, plus a rumble low cut.",
    bands: [
      lowCut(30),
      notch(50),
      notch(100),
      notch(150),
      notch(200),
      notch(250),
      notch(300),
      disabled(highCut(18_000)),
    ],
    outputGainDb: 0,
  },
];

function lowCut(frequency: number): Required<EightBandEqBand> {
  return { type: "highpass", frequency, gainDb: NEUTRAL_GAIN_DB, q: BUTTERWORTH_Q, enabled: true };
}

function highCut(frequency: number): Required<EightBandEqBand> {
  return { type: "lowpass", frequency, gainDb: NEUTRAL_GAIN_DB, q: BUTTERWORTH_Q, enabled: true };
}

function lowShelf(frequency: number, gainDb: number): Required<EightBandEqBand> {
  return { type: "lowshelf", frequency, gainDb, q: BUTTERWORTH_Q, enabled: true };
}

function highShelf(frequency: number, gainDb: number): Required<EightBandEqBand> {
  return { type: "highshelf", frequency, gainDb, q: BUTTERWORTH_Q, enabled: true };
}

function bell(frequency: number, gainDb: number, q = BELL_Q): Required<EightBandEqBand> {
  return { type: "peaking", frequency, gainDb, q, enabled: true };
}

function notch(frequency: number): Required<EightBandEqBand> {
  return { type: "notch", frequency, gainDb: NEUTRAL_GAIN_DB, q: NOTCH_Q, enabled: true };
}

function disabled(band: Required<EightBandEqBand>): Required<EightBandEqBand> {
  return { ...band, enabled: false };
}
