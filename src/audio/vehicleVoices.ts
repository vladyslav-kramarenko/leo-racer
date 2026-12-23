import type { TrafficVehicle } from '../traffic/TrafficVehicle';

type Voice = 'police' | 'fireEngine' | 'sportsCar' | 'plane';
type Plane = { distance: number; side: number };

/** One foreground vehicle at a time. All voices feed the normal mute/duck bus. */
export class VehicleVoices {
  private current?: { voice: Voice; osc: OscillatorNode; gain: GainNode; pan: StereoPannerNode };
  private elapsed = 0;

  stop(): void {
    const old = this.current;
    if (!old) return;
    const now = old.osc.context.currentTime;
    old.gain.gain.setTargetAtTime(0, now, 0.025);
    old.osc.stop(now + 0.15);
    this.current = undefined;
  }

  update(ctx: AudioContext, master: GainNode, dt: number, vehicles: readonly Readonly<TrafficVehicle>[],
    s: number, d: number, plane?: Plane): void {
    let voice: Voice | undefined;
    let level = 0, side = 0, pitch = 1;
    for (const v of vehicles) {
      if (!v.active) continue;
      const kind = v.kind;
      if (kind !== 'sportsCar' && kind !== 'fireEngine' && kind !== 'police') continue;
      if (kind === 'sportsCar' ? !v.overtaking : !v.responding) continue;
      const delta = v.s - s;
      const distance = Math.hypot(delta, v.d - d);
      const range = kind === 'sportsCar' ? 39 : kind === 'fireEngine' ? 24 : 62;
      const strength = Math.max(0, 1 - distance / range) ** 1.5 * Math.min(1, v.speedScale * 2);
      if (strength <= level) continue;
      level = strength;
      voice = kind;
      side = (v.d - d) / 5;
      pitch = 1 - Math.tanh(delta / 7) * Math.sign(v.speed) * 0.12;
    }
    if (plane && plane.distance < 165 && !voice) {
      voice = 'plane';
      side = plane.side;
      level = Math.min(1, (165 - plane.distance) / 100);
    }
    if (!voice || typeof ctx.createStereoPanner !== 'function') return this.stop();
    const now = ctx.currentTime;
    if (voice !== this.current?.voice) {
      this.stop();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      gain.gain.value = 0;
      osc.type = voice === 'police' ? 'sine' : 'triangle';
      osc.connect(gain).connect(pan).connect(master);
      osc.start();
      this.current = { voice, osc, gain, pan };
      this.elapsed = 0;
    }
    const { osc, gain, pan } = this.current;
    this.elapsed += dt;
    const t = this.elapsed;
    const hz = voice === 'fireEngine' ? (Math.floor(t * 2.6) % 2 ? 390 : 515)
      : voice === 'police' ? 710 + 175 * Math.sin(8 * t)
      : voice === 'plane' ? 96 + 4 * Math.sin(32 * t) : 198 + 24 * Math.sin(3 * t);
    const siren = voice === 'fireEngine' || voice === 'police';
    const envelope = Math.max(0, Math.min(1, (siren ? 4 : 8) - t));
    gain.gain.setTargetAtTime(level * envelope * (siren ? 0.044 : 0.085), now, 0.08);
    osc.frequency.setTargetAtTime(hz * pitch, now, 0.04);
    pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, side)), now, 0.08);
  }
}
