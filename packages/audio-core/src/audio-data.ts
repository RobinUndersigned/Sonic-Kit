import {AudioData} from "./types";

export function createAudioData(options: {
  sampleRate: number;
  channelData: Float32Array[];
}): AudioData {
  const length = options.channelData[0]?.length ?? 0;

  return {
    sampleRate: options.sampleRate,
    numberOfChannels: options.channelData.length,
    length,
    duration: length / options.sampleRate,
    channelData: options.channelData.map(channel => new Float32Array(channel)),
  };
}

export function cloneEmptyAudioData(audio: AudioData): AudioData {
  return createAudioData({
    sampleRate: audio.sampleRate,
    channelData: Array.from(
      { length: audio.numberOfChannels },
      () => new Float32Array(audio.length),
    ),
  });
}