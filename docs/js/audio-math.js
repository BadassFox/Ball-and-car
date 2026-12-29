// Recordings start and end with a bit of silence (finger to button). Find the part with speech in it.
export function trimRange(samples, rate, threshold = 0.02, pad = 0.08) {
  let a = 0, b = samples.length - 1;
  while (a < samples.length && Math.abs(samples[a]) < threshold) a++;
  if (a === samples.length) return null;
  while (b > a && Math.abs(samples[b]) < threshold) b--;
  const p = Math.round(pad * rate);
  return { start: Math.max(0, a - p) / rate, end: Math.min(samples.length, b + 1 + p) / rate };
}
// Lift quiet recordings towards the same loudness, without blowing up near-silence.
export function gainFor(samples, target = 0.85, max = 6) {
  let peak = 0;
  for (const s of samples) if (Math.abs(s) > peak) peak = Math.abs(s);
  return peak ? Math.min(max, target / peak) : 1;
}
