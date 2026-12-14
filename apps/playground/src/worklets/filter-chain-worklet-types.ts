import type { BiquadCoefficients } from "@sonic-kit/audio-core";

export const FILTER_CHAIN_PROCESSOR_NAME = "filter-chain";

/** Message from the main thread to the filter chain processor with the next coefficients of all stages. */
export type FilterChainMessage = {
  stages: readonly Readonly<BiquadCoefficients>[];
  outputGainDb: number;
};
