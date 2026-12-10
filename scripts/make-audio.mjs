// Generates a short lo-fi loop for the demo "3AM Loops" post.
// Run with: node scripts/make-audio.mjs
import fs from "node:fs";
import path from "node:path";

const sampleRate = 22050;
const bpm = 84;
const beat = 60 / bpm;
const bars = 8;
const duration = bars * 4 * beat;
const total = Math.floor(duration * sampleRate);

const chords = [
  [220.0, 261.63, 329.63, 392.0], // Am7
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [174.61, 220.0, 261.63, 329.63],
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [261.63, 329.63, 392.0, 493.88],
  [196.0, 246.94, 293.66, 349.23], // G
  [196.0, 246.94, 293.66, 349.23],
];

const buffer = new Float64Array(total);

let seed = 1337;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

function addPad() {
  for (let bar = 0; bar < bars; bar++) {
    const start = Math.floor(bar * 4 * beat * sampleRate);
    const end = Math.min(total, Math.floor((bar + 1) * 4 * beat * sampleRate));
    const notes = chords[bar];
    for (let i = start; i < end; i++) {
      const t = (i - start) / sampleRate;
      const barLen = end - start;
      const pos = (i - start) / barLen;
      const env = Math.min(1, pos * 8) * Math.min(1, (1 - pos) * 5);
      let s = 0;
      for (const f of notes) {
        s += Math.sin(2 * Math.PI * f * t) * 0.5;
        s += Math.sin(2 * Math.PI * f * 1.004 * t) * 0.35;
        s += Math.sin(2 * Math.PI * f * 2 * t) * 0.12;
      }
      buffer[i] += (s / notes.length) * env * 0.22;
    }
  }
}

function addKick(atBeat, gain = 0.8) {
  const start = Math.floor(atBeat * beat * sampleRate);
  const len = Math.floor(0.22 * sampleRate);
  for (let n = 0; n < len && start + n < total; n++) {
    const t = n / sampleRate;
    const f = 120 * Math.exp(-t * 22) + 42;
    const env = Math.exp(-t * 14);
    buffer[start + n] += Math.sin(2 * Math.PI * f * t) * env * gain;
  }
}

function addSnare(atBeat, gain = 0.25) {
  const start = Math.floor(atBeat * beat * sampleRate);
  const len = Math.floor(0.16 * sampleRate);
  let prev = 0;
  for (let n = 0; n < len && start + n < total; n++) {
    const t = n / sampleRate;
    const white = rand() * 2 - 1;
    const hp = white - prev * 0.7;
    prev = white;
    const env = Math.exp(-t * 26);
    buffer[start + n] += (hp * 0.7 + Math.sin(2 * Math.PI * 180 * t) * 0.3) * env * gain;
  }
}

function addHat(atBeat, gain = 0.09) {
  const start = Math.floor(atBeat * beat * sampleRate);
  const len = Math.floor(0.05 * sampleRate);
  for (let n = 0; n < len && start + n < total; n++) {
    const t = n / sampleRate;
    const env = Math.exp(-t * 90);
    buffer[start + n] += (rand() * 2 - 1) * env * gain;
  }
}

addPad();

for (let bar = 0; bar < bars; bar++) {
  const b = bar * 4;
  addKick(b, 0.85);
  addKick(b + 2.5, 0.65);
  if (bar % 2 === 1) addKick(b + 3.5, 0.45);
  addSnare(b + 1, 0.22);
  addSnare(b + 3, 0.26);
  for (let h = 0; h < 8; h++) {
    addHat(b + h * 0.5, h % 2 === 0 ? 0.075 : 0.045);
  }
}

// vinyl crackle + low room noise
for (let i = 0; i < total; i++) {
  buffer[i] += (rand() * 2 - 1) * 0.0035;
  if (rand() < 0.00018) buffer[i] += (rand() * 2 - 1) * 0.12;
}

// one-pole low pass for warmth
let y = 0;
const a = 0.22;
for (let i = 0; i < total; i++) {
  y += a * (buffer[i] - y);
  buffer[i] = y;
}

// fade in / out
const fade = Math.floor(0.03 * sampleRate);
for (let i = 0; i < fade; i++) {
  buffer[i] *= i / fade;
  buffer[total - 1 - i] *= i / fade;
}

// normalize
let max = 0;
for (let i = 0; i < total; i++) max = Math.max(max, Math.abs(buffer[i]));
const scale = max > 0 ? 0.82 / max : 1;

const data = Buffer.alloc(44 + total * 2);
data.write("RIFF", 0);
data.writeUInt32LE(36 + total * 2, 4);
data.write("WAVE", 8);
data.write("fmt ", 12);
data.writeUInt32LE(16, 16);
data.writeUInt16LE(1, 20);
data.writeUInt16LE(1, 22);
data.writeUInt32LE(sampleRate, 24);
data.writeUInt32LE(sampleRate * 2, 28);
data.writeUInt16LE(2, 32);
data.writeUInt16LE(16, 34);
data.write("data", 36);
data.writeUInt32LE(total * 2, 40);

for (let i = 0; i < total; i++) {
  const s = Math.max(-1, Math.min(1, buffer[i] * scale));
  data.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
}

const out = path.join(process.cwd(), "public", "seed", "loop.wav");
fs.writeFileSync(out, data);
console.log(`wrote ${out} (${(data.length / 1024).toFixed(0)} KB, ${duration.toFixed(1)}s)`);
