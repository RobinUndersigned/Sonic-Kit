/** Peak levels of the left and right channel as linear gains. */
export type StereoPeaks = readonly [left: number, right: number];

/** Samples per measurement, about 43 ms at 48 kHz. Longer than a display frame, so no peak falls between frames. */
const WINDOW_SIZE = 2048;
const STEREO_CHANNEL_COUNT = 2;

export const SILENT_PEAKS: StereoPeaks = [0, 0];

/** Measures the sample peaks of a stereo signal that is connected to {@link PeakMeter.input}. It has no output. */
export class PeakMeter {
  readonly input: ChannelSplitterNode;
  private readonly analysers: readonly AnalyserNode[];
  private readonly samples = new Float32Array(WINDOW_SIZE);

  constructor(context: BaseAudioContext) {
    this.input = new ChannelSplitterNode(context, { numberOfOutputs: STEREO_CHANNEL_COUNT });
    this.analysers = Array.from({ length: STEREO_CHANNEL_COUNT }, (_, channel) => {
      const analyser = new AnalyserNode(context, { fftSize: WINDOW_SIZE });

      this.input.connect(analyser, channel);

      return analyser;
    });
  }

  /** @returns Highest absolute sample of each channel in the latest window. */
  getPeaks(): StereoPeaks {
    const [left, right] = this.analysers.map(analyser => {
      analyser.getFloatTimeDomainData(this.samples);

      return getSamplePeak(this.samples);
    });

    return [left, right];
  }

  dispose(): void {
    this.input.disconnect();
  }
}

/** @returns Highest absolute sample, 0 for no samples. */
export function getSamplePeak(samples: ArrayLike<number>): number {
  let peak = 0;

  for (let index = 0; index < samples.length; index++) {
    peak = Math.max(peak, Math.abs(samples[index]));
  }

  return peak;
}
