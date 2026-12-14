export { AudioProject } from "./audio-project";
export type {
  AudioOperation,
  EightBandEqBand,
  EightBandEqOptions,
  EightBandEqPreset,
  FilterType,
  RenderedAudio,
  TimeRange,
} from "./types";

export {
  createAudioData,
  cloneEmptyAudioData,
} from "./audio-data";

export {
  type AudioData
} from "./types"

export {
  audioDataFromFile,
  audioDataFromAudioBuffer,
  audioBufferFromAudioData,
} from "./browser-audio-adapter";

export {
  createBiquadCoefficients,
  clampFrequency,
  getBiquadMagnitudeDb,
  filterTypeUsesGain,
  filterTypeUsesQ,
  type BiquadCoefficients,
} from "./dsp-math";

export {
  EIGHT_BAND_EQ_BAND_COUNT,
  getEightBandEqResponseDb,
} from "./eight-band-eq";

export {
  DEFAULT_EIGHT_BAND_EQ_BANDS,
  EIGHT_BAND_EQ_PRESETS,
} from "./eight-band-eq-presets";
