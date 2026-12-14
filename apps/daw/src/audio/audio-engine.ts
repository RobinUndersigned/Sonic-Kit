import { getProjectDuration } from "../project/project";
import type { ProjectStore } from "../project/project-store";
import type { Clip, Project, TrackId } from "../project/project-types";
import type { AssetLibrary } from "./asset-library";
import { getClipPlayback } from "./clip-playback";
import { EffectChainNode, loadEffectChainModule } from "./effect-chain-node";

// Lead time for starting sources, so that all clips of a start begin on the same audio frame.
const START_DELAY = 0.05;
// Gain ramp that avoids clicks where playback starts or stops inside the audio.
const FADE_TIME = 0.005;
// Delay before a removed track leaves the graph, so that its clips can fade out.
const CHANNEL_RELEASE_DELAY_MS = 100;
// The end check runs on the main thread clock, which may be slightly ahead of the audio clock.
const MIN_END_CHECK_INTERVAL_MS = 10;

export type TransportState = {
  isPlaying: boolean;
  /** Position in seconds at the last transport change. During playback, {@link AudioEngine.getPosition} advances. */
  position: number;
};

/** Availability of the track effects, which need the effect chain processor in the audio context. */
export type EffectsStatus = { kind: "idle" | "loading" | "ready" } | { kind: "failed"; message: string };

type AudioGraph = {
  context: AudioContext;
  master: GainNode;
};

type Voice = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Context time when the voice becomes audible. */
  startTime: number;
  /** Context time when the fade-in ends, equal to the start time for voices without fade-in. */
  fadeInEnd: number;
};

type TrackChannel = {
  /** Sums the clips of the track. */
  input: GainNode;
  /** Effects between the input and the master, `null` while the input is connected to the master directly. */
  effects: EffectChainNode | null;
  /** Clips the voices were scheduled for. */
  clips: readonly Clip[];
  voices: Set<Voice>;
};

/**
 * Plays the project of the store. Every track gets a channel in the audio graph, which runs the clips of the track
 * through its effects. The clips are scheduled as buffer sources on the audio clock. Project changes take effect
 * immediately, also during playback.
 */
export class AudioEngine {
  private readonly getContext: () => AudioContext;
  private readonly assets: AssetLibrary;
  private readonly channels = new Map<TrackId, TrackChannel>();
  private readonly listeners = new Set<() => void>();
  private project: Project;
  private graph: AudioGraph | null = null;
  private state: TransportState = { isPlaying: false, position: 0 };
  private effectsStatus: EffectsStatus = { kind: "idle" };
  /** Context time at which the position of the state is played. */
  private startTime = 0;
  private endCheckTimer: number | undefined;

  constructor(getContext: () => AudioContext, store: ProjectStore, assets: AssetLibrary) {
    this.getContext = getContext;
    this.assets = assets;
    this.project = store.getState().project;
    store.subscribe(({ project }) => this.applyProject(project));
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  getTransportState = (): TransportState => this.state;

  getEffectsStatus = (): EffectsStatus => this.effectsStatus;

  /** Transport position in seconds that is audible right now. */
  getPosition = (): number => {
    if (!this.state.isPlaying || !this.graph) {
      return this.state.position;
    }

    const { context } = this.graph;
    const audibleTime = context.currentTime - getOutputLatency(context);

    return this.state.position + Math.max(0, audibleTime - this.startTime);
  };

  /** Starts playback at the position, or at the beginning if the position is at or after the project end. */
  play(): void {
    const duration = getProjectDuration(this.project);

    if (this.state.isPlaying || duration === 0) {
      return;
    }

    const graph = this.getGraph();

    void graph.context.resume();
    this.startPlayback(graph, this.state.position < duration ? this.state.position : 0);
  }

  pause(): void {
    if (this.state.isPlaying) {
      this.stopPlayback(this.getPosition());
    }
  }

  /** Stops playback and returns to the beginning. */
  stop(): void {
    this.stopPlayback(0);
  }

  /**
   * Moves the transport to a position. Running playback continues from there.
   *
   * @param position Position in seconds. Negative positions move to the beginning.
   * @throws RangeError If the position is not a finite number.
   */
  seek(position: number): void {
    if (!Number.isFinite(position)) {
      throw new RangeError(`Position must be a finite number of seconds, but was ${position}.`);
    }

    const target = Math.max(0, position);

    if (this.state.isPlaying && this.graph) {
      this.startPlayback(this.graph, target);
    } else {
      this.setState({ isPlaying: false, position: target });
    }
  }

  private applyProject(project: Project): void {
    if (project === this.project) {
      return;
    }

    this.project = project;

    if (this.graph) {
      this.syncChannels(this.graph);
      this.checkEnd();
    } else if (project.tracks.length > 0) {
      // Loads the effects before the first playback, so it starts with them.
      this.getGraph();
    }
  }

  private getGraph(): AudioGraph {
    if (!this.graph) {
      const context = this.getContext();
      const master = new GainNode(context);

      master.connect(context.destination);
      this.graph = { context, master };
      this.syncChannels(this.graph);
      void this.loadEffects(this.graph);
    }

    return this.graph;
  }

  /** Routes all channels through effect chain nodes once the processor is loaded. Until then, effects are bypassed. */
  private async loadEffects(graph: AudioGraph): Promise<void> {
    this.setEffectsStatus({ kind: "loading" });

    try {
      await loadEffectChainModule(graph.context);
    } catch (error) {
      console.error("Could not load the effect chain processor.", error);
      this.setEffectsStatus({ kind: "failed", message: error instanceof Error ? error.message : String(error) });

      return;
    }

    this.setEffectsStatus({ kind: "ready" });
    this.syncChannels(graph);
  }

  /** Creates and removes channels for the tracks of the project and updates their clips and effects. */
  private syncChannels(graph: AudioGraph): void {
    const trackIds = new Set(this.project.tracks.map(track => track.id));

    for (const [trackId, channel] of this.channels) {
      if (!trackIds.has(trackId)) {
        this.channels.delete(trackId);
        this.stopVoices(channel, graph.context.currentTime);
        window.setTimeout(() => {
          channel.input.disconnect();
          channel.effects?.dispose();
        }, CHANNEL_RELEASE_DELAY_MS);
      }
    }

    // Changed tracks continue at the earliest possible start time, in sync with the other tracks.
    const rescheduleTime = Math.max(this.startTime, graph.context.currentTime + START_DELAY);

    for (const track of this.project.tracks) {
      let channel = this.channels.get(track.id);

      if (!channel) {
        channel = { input: new GainNode(graph.context), effects: null, clips: [], voices: new Set() };
        channel.input.connect(graph.master);
        this.channels.set(track.id, channel);
      }

      if (!channel.effects && this.effectsStatus.kind === "ready") {
        // The new node starts transparent and glides to the effects, so this does not click during playback.
        channel.effects = new EffectChainNode(graph.context);
        channel.input.disconnect();
        channel.input.connect(channel.effects.node).connect(graph.master);
      }

      channel.effects?.update(track.effects);

      if (channel.clips !== track.clips) {
        channel.clips = track.clips;

        if (this.state.isPlaying) {
          this.stopVoices(channel, rescheduleTime);
          this.scheduleVoices(graph.context, channel, rescheduleTime);
        }
      }
    }
  }

  private startPlayback(graph: AudioGraph, position: number): void {
    window.clearTimeout(this.endCheckTimer);
    this.silence(graph.context.currentTime);
    this.startTime = graph.context.currentTime + START_DELAY;
    this.setState({ isPlaying: true, position });

    for (const channel of this.channels.values()) {
      this.scheduleVoices(graph.context, channel, this.startTime);
    }

    this.checkEnd();
  }

  private stopPlayback(position: number): void {
    window.clearTimeout(this.endCheckTimer);

    if (this.graph) {
      this.silence(this.graph.context.currentTime);
    }

    this.setState({ isPlaying: false, position });
  }

  /** Stops playback at the project end. The project end can move during playback, for example by removing a track. */
  private checkEnd(): void {
    window.clearTimeout(this.endCheckTimer);

    if (!this.state.isPlaying) {
      return;
    }

    const duration = getProjectDuration(this.project);
    const remainingTime = duration - this.getPosition();

    if (remainingTime <= 0) {
      this.stopPlayback(duration);

      return;
    }

    this.endCheckTimer = window.setTimeout(
      () => this.checkEnd(),
      Math.max(remainingTime * 1000, MIN_END_CHECK_INTERVAL_MS),
    );
  }

  /** Schedules the clips of a channel as if the transport had been at its position since the given context time. */
  private scheduleVoices(context: AudioContext, channel: TrackChannel, time: number): void {
    const position = this.state.position + (time - this.startTime);

    for (const clip of channel.clips) {
      const playback = getClipPlayback(clip, position);
      const buffer = this.assets.getBuffer(clip.assetId);

      if (!playback || !buffer) {
        continue;
      }

      const startTime = time + playback.delay;
      const source = new AudioBufferSourceNode(context, { buffer });
      const gain = new GainNode(context);
      // Playback inside the audio fades in, the beginning of a file keeps its attack.
      const fadeInEnd = playback.offset > 0 ? startTime + FADE_TIME : startTime;
      const voice: Voice = { source, gain, startTime, fadeInEnd };

      if (fadeInEnd > startTime) {
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(1, fadeInEnd);
      }

      source.connect(gain).connect(channel.input);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        channel.voices.delete(voice);
      };
      source.start(startTime, playback.offset, playback.duration);
      channel.voices.add(voice);
    }
  }

  private stopVoices(channel: TrackChannel, time: number): void {
    for (const voice of channel.voices) {
      if (time <= voice.startTime) {
        voice.source.stop(time);
        continue;
      }

      // A running fade-in finishes first, so that the gain automation stays in chronological order.
      const fadeOutStart = Math.max(time, voice.fadeInEnd);

      voice.gain.gain.setValueAtTime(1, fadeOutStart);
      voice.gain.gain.linearRampToValueAtTime(0, fadeOutStart + FADE_TIME);
      voice.source.stop(fadeOutStart + FADE_TIME);
    }

    channel.voices.clear();
  }

  private silence(time: number): void {
    for (const channel of this.channels.values()) {
      this.stopVoices(channel, time);
    }
  }

  private setState(state: TransportState): void {
    this.state = state;
    this.notifyListeners();
  }

  private setEffectsStatus(effectsStatus: EffectsStatus): void {
    this.effectsStatus = effectsStatus;
    this.notifyListeners();
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/**
 * Time between rendering audio and hearing it. Without this offset, the playhead would run ahead of the sound, for
 * example by about 200 ms with virtual audio devices.
 */
function getOutputLatency(context: AudioContext): number {
  // Safari does not report the output latency.
  return context.baseLatency + (context.outputLatency ?? 0);
}
