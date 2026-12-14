import { AssetLibrary } from "./audio/asset-library";
import { AudioEngine } from "./audio/audio-engine";
import { createLazyAudioContext } from "./audio/create-lazy-audio-context";
import { addAudioTracks, removeTrack as removeProjectTrack } from "./project/project";
import { createProjectStore, type ProjectStore } from "./project/project-store";
import type { AudioAsset, TrackId } from "./project/project-types";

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

  constructor() {
    const getContext = createLazyAudioContext();

    this.store = createProjectStore();
    this.assets = new AssetLibrary(getContext);
    this.engine = new AudioEngine(getContext, this.store, this.assets);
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
}
