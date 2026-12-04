export function createMeterBuffer(analyser: AnalyserNode) {
  return new Uint8Array(new ArrayBuffer(analyser.fftSize));
}

export function readAnalyserLevel(
  analyser: AnalyserNode,
  buffer: ReturnType<typeof createMeterBuffer>,
): number {
  analyser.getByteTimeDomainData(buffer);

  let sumSquares = 0;
  for (let i = 0; i < buffer.length; i++) {
    const normalized = (buffer[i] - 128) / 128;
    sumSquares += normalized * normalized;
  }

  const rms = Math.sqrt(sumSquares / buffer.length);
  if (rms <= 0.0025) {
    return 0;
  }

  const db = 20 * Math.log10(rms);
  return Math.max(0, Math.min(100, ((db + 52) / 48) * 100));
}
