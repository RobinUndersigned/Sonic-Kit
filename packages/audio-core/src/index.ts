export { AudioProject } from "./audio-project";
export type {
  AudioOperation,
  EightBandEqBand,
  EightBandEqOptions,
  EightBandEqPreset,
  FilterType,
  RenderedAudio,
  ThreeBandEqOptions,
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
  IDENTITY_BIQUAD,
  type BiquadCoefficients,
} from "./dsp-math";

export {
  EIGHT_BAND_EQ_BAND_COUNT,
  getEightBandEqResponseDb,
} from "./eight-band-eq";

export {
  THREE_BAND_EQ_BAND_COUNT,
  createThreeBandEqCoefficients,
} from "./three-band-eq";

export {
  StreamingFilterChain,
  type StreamingFilterChainOptions,
} from "./streaming-filter-chain";

export {
  DEFAULT_EIGHT_BAND_EQ_BANDS,
  EIGHT_BAND_EQ_PRESETS,
} from "./eight-band-eq-presets";

export {
  computeWaveformPeaks,
  readWaveformColumns,
  type WaveformColumns,
  type WaveformPeakLevel,
  type WaveformPeaks,
  type WaveformPeaksOptions,
} from "./waveform-peaks";
