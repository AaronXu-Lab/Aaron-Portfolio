// Optional phone control. The browser supplies orientation in degrees.
// Only an active balloon samples the sensor, and only after an explicit tap.
// Nothing is saved or sent. A left/right key or finger takes priority.
import { clamp } from './runtime.mjs';

export function tiltSample(value, angle, raw = 0) {
  if (!Number.isFinite(value) || !Number.isFinite(angle)) return 0;
  const radians = (angle * Math.PI) / 180;
  return clamp((value * Math.cos(radians) + raw * Math.sin(radians)) / 35, -1, 1);
}
export class Tilt {
  constructor() {
    this.enabled = false;
    this.listening = false;
    this.sample = 0;
    this.filtered = 0;
    this.read = (e) => {
      if (!this.listening || e.gamma == null || !Number.isFinite(e.gamma)) return;
      const a = screen.orientation?.angle ?? window.orientation ?? 0;
      this.sample = tiltSample(e.gamma, a, e.beta || 0);
    };
  }
  get supported() {
    return (
      window.isSecureContext &&
      navigator.maxTouchPoints > 0 &&
      typeof window.DeviceOrientationEvent !== 'undefined'
    );
  }
  async toggle() {
    if (this.enabled) {
      this.enabled = false;
      this.watch(false);
      return true;
    }
    if (!this.supported) return false;
    try {
      const Sensor = window.DeviceOrientationEvent;
      if (
        typeof Sensor.requestPermission === 'function' &&
        (await Sensor.requestPermission()) !== 'granted'
      )
        return false;
      this.enabled = true;
      return true;
    } catch {
      return false;
    }
  }
  watch(active) {
    const listen = this.enabled && active;
    if (listen === this.listening) return;
    this.listening = listen;
    if (listen) window.addEventListener('deviceorientation', this.read);
    else {
      window.removeEventListener('deviceorientation', this.read);
      this.sample = this.filtered = 0;
    }
  }
  direction() {
    if (!this.listening) return 0;
    // Apply the same 90% history, 10% new sample filter as the game.
    const raw = Math.round(this.sample * 12288);
    this.filtered = Math.trunc((this.filtered * 90) / 100) + Math.trunc(raw / 10);
    return (this.filtered >> 10) / 12;
  }
}
