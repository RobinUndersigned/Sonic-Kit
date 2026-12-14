import { describe, expect, it } from "vitest";
import {createAudioData} from "./audio-data";
import {AudioProject} from "./audio-project";

describe("AudioProject", () => {
  it("applies operations in order", () => {
    const audio = createAudioData({
      sampleRate: 10,
      channelData: [new Float32Array([0, 1, 2, 3, 4, 5])],
    });

    const result = AudioProject
      .fromAudioData(audio)
      .trim({ start: 0.1, end: 0.4 })
      .gain(6)
      .render();

    expect([...result.audio.channelData[0]]).toEqual(
      expect.arrayContaining([
        expect.closeTo(1.995, 2),
        expect.closeTo(3.99, 2),
        expect.closeTo(5.986, 2),
      ]),
    );
  });

  it("keeps the original project immutable", () => {
    const audio = createAudioData({
      sampleRate: 10,
      channelData: [new Float32Array([1, 2, 3])],
    });

    const project = AudioProject.fromAudioData(audio);
    const changed = project.reverse();

    expect(project.getOperations()).toHaveLength(0);
    expect(changed.getOperations()).toHaveLength(1);
  });

  it("applies the eight-band EQ", () => {
    const audio = createAudioData({
      sampleRate: 44_100,
      channelData: [new Float32Array([0.5, -0.5, 0.25])],
    });
    const options = {
      bands: [{ type: "peaking" as const, frequency: 1_000, gainDb: 0, q: 1 }],
      outputGainDb: -6,
    };

    const project = AudioProject.fromAudioData(audio).eightBandEq(options);
    const result = project.render();

    expect(project.getOperations()).toEqual([{ type: "eight-band-eq", options }]);
    expect([...result.audio.channelData[0]]).toEqual([
      expect.closeTo(0.5 * Math.pow(10, -6 / 20), 5),
      expect.closeTo(-0.5 * Math.pow(10, -6 / 20), 5),
      expect.closeTo(0.25 * Math.pow(10, -6 / 20), 5),
    ]);
  });
});