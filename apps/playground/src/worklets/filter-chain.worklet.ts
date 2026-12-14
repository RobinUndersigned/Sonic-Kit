import { StreamingFilterChain, type StreamingFilterChainOptions } from "@sonic-kit/audio-core";
import { FILTER_CHAIN_PROCESSOR_NAME, type FilterChainMessage } from "./filter-chain-worklet-types";

// The DOM library has no types for the AudioWorkletGlobalScope.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}

declare function registerProcessor(
  name: string,
  processorConstructor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor,
): void;

/** Runs its input through a {@link StreamingFilterChain} whose coefficients the main thread sends via the port. */
class FilterChainProcessor extends AudioWorkletProcessor {
  private readonly filterChain: StreamingFilterChain;

  constructor(options: AudioWorkletNodeOptions) {
    super();
    this.filterChain = new StreamingFilterChain(options.processorOptions as StreamingFilterChainOptions);
    this.port.onmessage = (event: MessageEvent<FilterChainMessage>) => {
      this.filterChain.setChain(event.data.stages, event.data.outputGainDb);
    };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    this.filterChain.process(inputs[0], outputs[0]);
    return true;
  }
}

registerProcessor(FILTER_CHAIN_PROCESSOR_NAME, FilterChainProcessor);
