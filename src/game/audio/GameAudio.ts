import type { GameEvent } from "../sim/types";

export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private wind: AudioBufferSourceNode | null = null;

  resume(): void {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.28;
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 8;
      this.master.connect(limiter);
      limiter.connect(this.context.destination);
      this.startWind();
    }
    void this.context.resume();
  }

  private startWind(): void {
    if (!this.context || !this.master) return;
    const length = this.context.sampleRate * 3;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      channel[i] = last;
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    const gain = this.context.createGain();
    gain.gain.value = 0.16;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.wind = source;
  }

  handle(events: GameEvent[]): void {
    if (!this.context || !this.master) return;
    for (const event of events) {
      const frequency = event.type === "hurt" ? 70 : event.type === "craft" || event.type === "heal" ? 520 : event.type === "defeat" ? 110 : 180;
      const duration = event.type === "craft" || event.type === "heal" ? 0.18 : 0.075;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = event.type === "craft" || event.type === "heal" ? "sine" : "triangle";
      oscillator.frequency.setValueAtTime(frequency, this.context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 0.55), this.context.currentTime + duration);
      gain.gain.setValueAtTime(0.18, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start();
      oscillator.stop(this.context.currentTime + duration);
    }
  }
}
