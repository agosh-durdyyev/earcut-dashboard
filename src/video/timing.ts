// Round absolute boundaries once. Rounding each duration separately can leave
// a missing frame (or overlap) at fractional beat and lyric boundaries.
export function frameRange(from: number, to: number, fps: number) {
  const start = Math.round(from * fps);
  return { from: start, durationInFrames: Math.max(0, Math.round(to * fps) - start) };
}
