export type AssetId = string;
export type TrackId = string;
export type ClipId = string;

/** Decoded audio file. The samples are kept in the asset library, the project only describes the file. */
export type AudioAsset = {
  id: AssetId;
  /** File name including the extension. */
  name: string;
  /** Length in seconds. */
  duration: number;
};

/** Section of an asset placed on a track. All times are in seconds. */
export type Clip = {
  id: ClipId;
  assetId: AssetId;
  /** Timeline position where the clip starts. */
  start: number;
  /** Position in the asset that is played at the clip start. */
  offset: number;
  /** Played length of the asset. */
  duration: number;
};

export type Track = {
  id: TrackId;
  name: string;
  clips: readonly Clip[];
};

/** Serializable description of the arrangement. Every change creates a new project object. */
export type Project = {
  assets: Readonly<Record<AssetId, AudioAsset>>;
  tracks: readonly Track[];
};
