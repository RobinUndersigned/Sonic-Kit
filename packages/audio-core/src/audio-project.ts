import {
  AudioData,
  AudioOperation,
  EightBandEqOptions,
  FilterOptions,
  RenderedAudio,
  ThreeBandEqOptions,
  TimeRange,
} from "./types";
import {
  eightBandEqBuffer,
  fadeBuffer,
  filterBuffer,
  gainBuffer,
  normalizeBuffer,
  reverseBuffer,
  threeBandEqBuffer,
  trimBuffer
} from "./buffer-operations";

export class AudioProject {
  private constructor(
    private readonly source: AudioData,
    private readonly operations: AudioOperation[] = [],
  ) {}

  static fromAudioData(audio: AudioData): AudioProject {
    return new AudioProject(audio);
  }

  trim(range: TimeRange): AudioProject {
    return this.withOperation({ type: "trim", range });
  }

  gain(db: number): AudioProject {
    return this.withOperation({ type: "gain", db });
  }

  fadeIn(duration: number): AudioProject {
    return this.withOperation({ type: "fade-in", duration });
  }

  fadeOut(duration: number): AudioProject {
    return this.withOperation({ type: "fade-out", duration });
  }

  reverse(): AudioProject {
    return this.withOperation({ type: "reverse" });
  }

  normalize(peakDb = -1): AudioProject {
    return this.withOperation({ type: "normalize", peakDb });
  }

  filter(options: FilterOptions): AudioProject {
    return this.withOperation({ type: "filter", options });
  }

  threeBandEq(options: ThreeBandEqOptions): AudioProject {
    return this.withOperation({
      type: "three-band-eq",
      options,
    });
  }

  eightBandEq(options: EightBandEqOptions): AudioProject {
    return this.withOperation({
      type: "eight-band-eq",
      options,
    });
  }

  render(): RenderedAudio {
    let audio = this.source;

    for (const operation of this.operations) {
      audio = applyOperation(audio, operation);
    }

    return {
      audio,
      sampleRate: audio.sampleRate,
      duration: audio.duration,
    };
  }

  getOperations(): readonly AudioOperation[] {
    return this.operations;
  }

  private withOperation(operation: AudioOperation): AudioProject {
    return new AudioProject(this.source, [...this.operations, operation]);
  }
}

function applyOperation(
  audio: AudioData,
  operation: AudioOperation,
): AudioData {
  switch (operation.type) {
    case "trim":
      return trimBuffer(audio, operation.range);
    case "gain":
      return gainBuffer(audio, operation.db);
    case "fade-in":
      return fadeBuffer(audio, operation.duration, "in");
    case "fade-out":
      return fadeBuffer(audio, operation.duration, "out");
    case "reverse":
      return reverseBuffer(audio);
    case "normalize":
      return normalizeBuffer(audio, operation.peakDb);
    case "filter":
      return filterBuffer(audio, operation.options);
    case "three-band-eq":
      return threeBandEqBuffer(audio, operation.options);
    case "eight-band-eq":
      return eightBandEqBuffer(audio, operation.options);
  }
}