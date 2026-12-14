import { createAudioData } from "./audio-data";
import { AudioData } from "./types";

export async function audioDataFromFile(file: File): Promise<AudioData> {
  const arrayBuffer = await file.arrayBuffer();
  const context = new AudioContext();

  try {
    const audioBuffer = await context.decodeAudioData(arrayBuffer);
    return audioDataFromAudioBuffer(audioBuffer);
  } finally {
    await context.close();
  }
}

export function audioDataFromAudioBuffer(buffer: AudioBuffer): AudioData {
  const channelData: Float32Array[] = [];

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    channelData.push(new Float32Array(buffer.getChannelData(channel)));
  }

  return createAudioData({
    sampleRate: buffer.sampleRate,
    channelData,
  });
}

export function audioBufferFromAudioData(context: BaseAudioContext, audio: AudioData,): AudioBuffer {
  const buffer = context.createBuffer(
    audio.numberOfChannels,
    audio.length,
    audio.sampleRate,
  );

  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const source = new Float32Array(audio.channelData[channel]);
    buffer.copyToChannel(source, channel);
  }

  return buffer;
}