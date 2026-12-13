import { test } from "node:test";
import assert from "node:assert/strict";
import { frameRange } from "../src/video/timing.ts";

test("fractional cut boundaries have exactly one clip on every output frame", () => {
  // The old round(duration) produces a missing frame at 3.24 seconds.
  const points = [0, 1.21, 3.24, 5.717, 8.19, 12.713, 15.017];
  for (const fps of [24, 25, 30, 60]) {
    const ranges = points.slice(0, -1).map((start, i) => frameRange(start, points[i + 1], fps));
    for (let frame = 0; frame < Math.round(points.at(-1)! * fps); frame++) {
      assert.equal(ranges.filter((range) => frame >= range.from && frame < range.from + range.durationInFrames).length, 1, `frame ${frame} at ${fps}fps`);
    }
  }
});

test("sub-frame cuts have no artificial overlap", () => {
  assert.equal(frameRange(1, 1.001, 30).durationInFrames, 0);
});
