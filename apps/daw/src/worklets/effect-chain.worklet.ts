import { EffectChainRenderer, type EffectChainRendererOptions } from "./effect-chain-renderer";
import { EFFECT_CHAIN_PROCESSOR_NAME, type EffectChainMessage } from "./effect-chain-worklet-types";

// The DOM library has no types for the AudioWorkletGlobalScope.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}

declare function registerProcessor(
  name: string,
  processorConstructor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor,
): void;

/** Runs the audio of a track through its effect chain, which the main thread sends via the port. */
class EffectChainProcessor extends AudioWorkletProcessor {
  private readonly renderer: EffectChainRenderer;
  private isDisposed = false;

  constructor(options: AudioWorkletNodeOptions) {
    super();
    this.renderer = new EffectChainRenderer(options.processorOptions as EffectChainRendererOptions);
    this.port.onmessage = (event: MessageEvent<EffectChainMessage>) => this.handleMessage(event.data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    this.renderer.process(inputs[0] ?? [], outputs[0]);

    // Keeps the processor alive while no source plays, until the node is disposed.
    return !this.isDisposed;
  }

  private handleMessage(message: EffectChainMessage): void {
    switch (message.type) {
      case "set-chain":
        this.renderer.setChain(message.effects);
        break;
      case "update-effect":
        this.renderer.updateEffect(message.effect);
        break;
      case "dispose":
        this.isDisposed = true;
        this.port.close();
        break;
    }
  }
}

registerProcessor(EFFECT_CHAIN_PROCESSOR_NAME, EffectChainProcessor);
