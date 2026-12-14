/**
 * Returns a getter that creates the audio context on first use. Browsers only start audio output after a user
 * gesture, so the context is created when the user imports a file or starts playback.
 */
export function createLazyAudioContext(): () => AudioContext {
  let context: AudioContext | null = null;

  return () => {
    context ??= new AudioContext();

    return context;
  };
}
