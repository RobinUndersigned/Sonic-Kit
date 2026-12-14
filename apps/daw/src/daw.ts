import { AssetLibrary } from "./audio/asset-library";
import { AudioEngine } from "./audio/audio-engine";
import { createLazyAudioContext } from "./audio/create-lazy-audio-context";
import { createEffect } from "./effects/effect-catalog";
import { createRandomId } from "./project/create-random-id";
import { addAudioTracks, removeTrack as removeProjectTrack } from "./project/project";
import { createProjectStore, type ProjectStore } from "./project/project-store";
import type { AudioAsset, Effect, EffectId, EffectType, Project, TrackId } from "./project/project-types";
import { addTrackEffect, moveTrackEffect, removeTrackEffect, replaceTrackEffect } from "./project/track-effects";

export type ImportResult = {
  importedCount: number;
  /** Names of the files that the browser could not decode. */
  failedFileNames: string[];
};

/** Connects the project store, the decoded assets and the audio engine of a DAW session. */
export class Daw {
  readonly store: ProjectStore;
  readonly assets: AssetLibrary;
  readonly engine: AudioEngine;
  private readonly getContext: () => AudioContext;

  constructor() {
    this.getContext = createLazyAudioContext();
    this.store = createProjectStore();
    this.assets = new AssetLibrary(this.getContext);
    this.engine = new AudioEngine(this.getContext, this.store, this.assets);
  }

  /**
   * Sample rate of the audio output in Hz. Response charts use it to show exactly what is heard. Creates the audio
   * context if needed, so call it only after a user gesture, for example once a track exists.
   */
  getSampleRate(): number {
    return this.getContext().sampleRate;
  }

  /**
   * Decodes audio files and adds a track for every decodable file, in the order of the files.
   *
   * @param files Files to import.
   * @param start Timeline position of the new clips in seconds.
   * @returns Number of imported files and names of the files that could not be decoded.
   */
  async importAudioFiles(files: readonly File[], start: number): Promise<ImportResult> {
    const results = await Promise.allSettled(files.map(file => this.assets.importFile(file)));
    const assets: AudioAsset[] = [];
    const failedFileNames: string[] = [];

    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        assets.push(result.value);
      } else {
        failedFileNames.push(files[index].name);
        console.warn(`Could not decode ${files[index].name}.`, result.reason);
      }
    });

    if (assets.length > 0) {
      this.store.setState(({ project }) => ({ project: addAudioTracks(project, assets, start) }));
    }

    return { importedCount: assets.length, failedFileNames };
  }

  /** Removes a track and frees the audio that no other track uses. */
  removeTrack(trackId: TrackId): void {
    const { project } = this.store.getState();
    const nextProject = removeProjectTrack(project, trackId);

    this.store.setState({ project: nextProject });
    this.assets.release(Object.keys(project.assets).filter(assetId => !(assetId in nextProject.assets)));
  }

  /**
   * Adds an effect with default settings to the end of the effect chain of a track.
   *
   * @returns Identifier of the new effect.
   */
  addEffect(trackId: TrackId, type: EffectType): EffectId {
    const effect = createEffect(type, createRandomId());

    this.updateProject(project => addTrackEffect(project, trackId, effect));

    return effect.id;
  }

  removeEffect(trackId: TrackId, effectId: EffectId): void {
    this.updateProject(project => removeTrackEffect(project, trackId, effectId));
  }

  /**
   * Moves an effect to another position in the effect chain of a track.
   *
   * @param trackId Identifier of the track that has the effect.
   * @param effectId Identifier of the effect to move.
   * @param index Position of the effect in the chain after the move.
   * @throws RangeError If the index is not an integer between 0 and the last position of the chain.
   */
  moveEffect(trackId: TrackId, effectId: EffectId, index: number): void {
    this.updateProject(project => moveTrackEffect(project, trackId, effectId, index));
  }

  /** Replaces the settings of the effect with the identifier of the given effect. */
  updateEffect(trackId: TrackId, effect: Effect): void {
    this.updateProject(project => replaceTrackEffect(project, trackId, effect));
  }

  private updateProject(update: (project: Project) => Project): void {
    this.store.setState(({ project }) => ({ project: update(project) }));
  }
}
