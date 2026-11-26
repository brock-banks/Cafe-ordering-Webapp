// Audio runs as a looping Web Audio buffer, so repeat timing doesn't depend
// on background-tab JavaScript timers. Polling still needs a live connection.
export function createOrderAlert(context) {
  let source = null;
  const gain = context.createGain();
  gain.connect(context.destination);
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (const start of [0, 0.32]) {
    for (let i = 0; i < context.sampleRate * 0.18; i++) {
      const t = i / context.sampleRate;
      const envelope = Math.min(1, t / 0.01) * Math.min(1, (0.18 - t) / 0.03);
      samples[Math.floor(start * context.sampleRate) + i] = Math.sin(2 * Math.PI * 740 * t) * envelope * 0.35;
    }
  }
  return {
    volume(value) { gain.gain.value = Math.max(0.1, Math.min(1, value)); },
    start() {
      if (source) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
    },
    stop() { if (source) { source.stop(); source.disconnect(); source = null; } },
    test() {
      const test = context.createBufferSource();
      test.buffer = buffer;
      test.connect(gain);
      test.start(0, 0, 0.6);
      test.onended = () => test.disconnect();
    },
    dispose() { this.stop(); gain.disconnect(); context.close(); }
  };
}
