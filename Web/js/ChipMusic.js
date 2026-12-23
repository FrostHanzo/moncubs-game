// Port of ChipMusic.cs: 8-bit music written by the game itself. Four channels like an old handheld:
// two pulse waves (melody + harmony), a triangle (bass) and noise (drums). Same seeds, same tunes as Unity.
import { NetRandom } from "./NetRandom.js";

const Rate = 22050;
const Style = { Town: 0, Route: 1, Gym: 2, League: 3, Wild: 4, Trainer: 5, Leader: 6, EvilBattle: 7, Legend: 8, Evil: 9, Cave: 10, Surf: 11, Victory: 12, Title: 13, Lab: 14 };
const Ch = { Melody: 0, Harmony: 1, Bass: 2, Drum: 3 };

const Major = [0, 2, 4, 5, 7, 9, 11], Minor = [0, 2, 3, 5, 7, 8, 10], Dorian = [0, 2, 3, 5, 7, 9, 10];
const Mixo = [0, 2, 4, 5, 7, 9, 10], HarmMinor = [0, 2, 3, 5, 7, 8, 11], Lydian = [0, 2, 4, 6, 7, 9, 11];

function Pitch(s, baseMidi, degree) { const oct = Math.floor(degree / 7), d = degree - oct * 7; return baseMidi + s.Key + s.Scale[d] + 12 * oct; }
function Freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
// C# Math.Round rounds halves to even
function RoundEven(x) { const f = Math.floor(x), d = x - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; }

const MajorProgA = [[0, 5, 3, 4, 0, 5, 3, 4], [0, 3, 4, 0, 5, 3, 4, 4], [0, 4, 5, 3, 0, 4, 3, 4], [3, 4, 0, 5, 3, 4, 0, 0], [0, 2, 3, 4, 0, 2, 3, 4], [0, 0, 3, 3, 4, 4, 0, 4]];
const MajorProgB = [[3, 3, 0, 0, 3, 3, 4, 4], [5, 3, 0, 4, 5, 3, 1, 4], [3, 4, 2, 5, 1, 4, 0, 4], [5, 5, 3, 3, 1, 1, 4, 4]];
const MinorProgA = [[0, 5, 6, 0, 0, 5, 6, 4], [0, 3, 4, 0, 0, 3, 6, 4], [0, 6, 5, 6, 0, 6, 5, 4], [0, 0, 5, 6, 0, 0, 5, 4]];
const MinorProgB = [[5, 6, 0, 0, 5, 6, 4, 4], [3, 3, 0, 0, 5, 5, 4, 4], [5, 3, 6, 0, 5, 3, 4, 4]];

const CalmRhythms = [
  [0, 4, 4, 2, 6, 2, 8, 6, 14, 2, 16, 4, 20, 4, 24, 8], [0, 6, 6, 2, 8, 4, 12, 4, 16, 2, 18, 2, 20, 4, 24, 8],
  [0, 2, 2, 2, 4, 4, 8, 2, 10, 2, 12, 4, 16, 4, 20, 4, 24, 4, 28, 4], [0, 3, 3, 3, 6, 2, 8, 8, 16, 3, 19, 3, 22, 2, 24, 4, 28, 4],
  [0, 4, 4, 4, 8, 2, 10, 2, 12, 4, 16, 6, 22, 2, 24, 8]];
const UpRhythms = [
  [0, 2, 2, 2, 4, 2, 6, 2, 8, 4, 12, 2, 14, 2, 16, 4, 20, 2, 22, 2, 24, 8], [0, 3, 3, 3, 6, 2, 8, 3, 11, 3, 14, 2, 16, 2, 18, 2, 20, 2, 22, 2, 24, 6, 30, 2],
  [0, 2, 2, 1, 3, 1, 4, 2, 6, 2, 8, 2, 10, 2, 12, 4, 16, 2, 18, 2, 20, 4, 24, 2, 26, 2, 28, 4], [0, 4, 4, 2, 6, 4, 10, 2, 12, 4, 16, 2, 18, 2, 20, 2, 22, 2, 24, 8],
  [0, 3, 3, 1, 4, 2, 6, 2, 8, 3, 11, 1, 12, 4, 16, 3, 19, 1, 20, 2, 22, 2, 24, 8]];
const FastRhythms = [
  [0, 2, 2, 2, 4, 1, 5, 1, 6, 2, 8, 2, 10, 2, 12, 2, 14, 2, 16, 3, 19, 3, 22, 2, 24, 4, 28, 2, 30, 2],
  [0, 1, 1, 1, 2, 2, 4, 2, 6, 2, 8, 4, 12, 2, 14, 2, 16, 2, 18, 2, 20, 2, 22, 2, 24, 6, 30, 2],
  [0, 3, 3, 3, 6, 2, 8, 2, 10, 2, 12, 2, 14, 2, 16, 3, 19, 3, 22, 2, 24, 2, 26, 2, 28, 2, 30, 2],
  [0, 2, 2, 2, 4, 2, 6, 1, 7, 1, 8, 4, 12, 4, 16, 2, 18, 2, 20, 2, 22, 2, 24, 8]];

class Song {
  constructor(spec, step) { this.S = spec; this.Step = step; this.Notes = []; this.Length = 0; }
  Add(ch, startStep, lenSteps, midi, vol, duty = 0.5, vib = true) {
    let st = startStep;
    if (this.S.Swing && RoundEven(st) % 4 === 2) st += 0.33;
    this.Notes.push({ Ch: ch, Start: st * this.Step, Len: lenSteps * this.Step, Midi: midi, Vol: Math.fround(vol), Duty: duty, Vibrato: vib });
  }
}

function Make(id, spec) {
  spec = spec || SpecFor(id);
  const step = 60 / spec.Bpm / 4, intro = new Song(spec, step), loop = new Song(spec, step);
  Compose(spec, intro, loop);
  return { Id: id, Intro: intro.Length > 0 ? Render(intro) : new Float32Array(0), Loop: Render(loop) };
}

// Every MonCub has its own short cry ("cry:<id>:<stage>"), same as ChipMusic.cs.
function AddCry(song, kind) {
  const parts = kind.split(":"), id = parseInt(parts[1], 10), stage = parts.length > 2 ? parseInt(parts[2], 10) : 1;
  const r = new NetRandom(id * 7919 + 13);
  const basePitch = 76 - stage * 6 + r.Next(-5, 6), n = 4 + r.Next(3);
  const duty = r.Next(3) === 0 ? 0.125 : r.Next(2) === 0 ? 0.25 : 0.5;
  let t = 0; const wob = r.NextDouble() * 3;
  for (let i = 0; i < n; i++) {
    const len = 2 + r.Next(3);
    const pitch = basePitch + Math.round(Math.sin(i * 1.3 + wob) * 6) - (i === n - 1 ? 4 : 0);
    song.Add(Ch.Melody, t, len, pitch, 0.26, duty, false);
    song.Add(Ch.Harmony, t + 0.5, len, pitch + (r.Next(2) === 0 ? 7 : 12), 0.1, 0.125, false);
    t += len * 0.8;
  }
  if (stage >= 2) song.Add(Ch.Drum, 0, 3, 3, 0.12 * stage);
}

function Sfx(kind) {
  const song = new Song({ Bpm: 120, Key: 0, Scale: Major }, 0.02);
  if (kind.startsWith("cry:")) { AddCry(song, kind); return Render(song, 0.25); }
  switch (kind) {
    case "throw": for (let i = 0; i < 10; i++) song.Add(Ch.Harmony, i, 1, 60 + i * 3, 0.1 + i * 0.01, 0.125, false); break;
    case "pop": for (let i = 0; i < 6; i++) song.Add(Ch.Melody, i, 1, 72 + i * 4, 0.3, 0.25, false); song.Add(Ch.Drum, 0, 3, 3, 0.25); break;
    case "door": song.Add(Ch.Drum, 0, 2, 2, 0.35); song.Add(Ch.Bass, 1, 3, 45, 0.3); song.Add(Ch.Melody, 2, 2, 69, 0.08, 0.5, false); break;   // a door opening as you walk in
    case "drop": song.Add(Ch.Bass, 0, 4, 52, 0.5); song.Add(Ch.Bass, 8, 3, 50, 0.35); song.Add(Ch.Bass, 14, 2, 48, 0.25); break;
    case "wobble":
      song.Add(Ch.Drum, 0, 2, 2, 0.45); song.Add(Ch.Melody, 0, 2, 64, 0.18, 0.5, false);
      song.Add(Ch.Drum, 9, 2, 2, 0.35); song.Add(Ch.Melody, 9, 2, 60, 0.15, 0.5, false); break;
    case "click":
      song.Add(Ch.Drum, 0, 2, 1, 0.5);
      song.Add(Ch.Melody, 3, 6, 84, 0.28, 0.25, false); song.Add(Ch.Melody, 9, 6, 91, 0.28, 0.25, false); song.Add(Ch.Melody, 15, 14, 96, 0.24, 0.25, false); break;
    case "break": song.Add(Ch.Drum, 0, 4, 3, 0.4); for (let i = 0; i < 6; i++) song.Add(Ch.Melody, i, 1, 84 - i * 5, 0.25, 0.25, false); break;
    case "place": song.Add(Ch.Melody, 0, 1.5, 79, 0.16, 0.25, false); song.Add(Ch.Drum, 0, 1, 2, 0.25); break;
    case "heal": {
      const mel = [72, 76, 79, 84, 83, 79, 81, 84], at = [0, 5, 10, 15, 25, 30, 35, 45], ln = [4.5, 4.5, 4.5, 9, 4.5, 4.5, 9, 30];
      for (let i = 0; i < mel.length; i++) { song.Add(Ch.Melody, at[i], ln[i], mel[i], 0.24, 0.5, ln[i] > 9); song.Add(Ch.Harmony, at[i], ln[i], mel[i] - (i % 2 === 0 ? 5 : 3), 0.11, 0.25, false); }
      song.Add(Ch.Bass, 0, 14, 48, 0.4); song.Add(Ch.Bass, 15, 14, 53, 0.4); song.Add(Ch.Bass, 30, 14, 55, 0.4); song.Add(Ch.Bass, 45, 30, 48, 0.4);
      break;
    }
    case "lowhp": song.Add(Ch.Melody, 0, 3, 93, 0.13, 0.5, false); song.Add(Ch.Melody, 5, 3, 93, 0.13, 0.5, false); break;   // the low-HP warning beep
    case "shiny": {
      const sp = [88, 95, 100, 93, 98, 103];
      for (let i = 0; i < sp.length; i++) song.Add(Ch.Melody, i * 2.5, 3, sp[i], 0.18, 0.125, false);
      for (let i = 0; i < sp.length; i++) song.Add(Ch.Harmony, i * 2.5 + 1.2, 2, sp[i] + 7, 0.1, 0.125, false);
      break;
    }
    default: song.Add(Ch.Melody, 0, 2, 84, 0.2, 0.5, false); break;
  }
  return Render(song, 0.25);
}

function Compose(s, intro, loop) {
  const rng = new NetRandom(s.Seed);
  const minorish = s.Scale === Minor || s.Scale === HarmMinor || s.Scale === Dorian;
  const progA = minorish ? MinorProgA[rng.Next(MinorProgA.length)] : MajorProgA[rng.Next(MajorProgA.length)];
  const progB = minorish ? MinorProgB[rng.Next(MinorProgB.length)] : MajorProgB[rng.Next(MajorProgB.length)];
  const battle = [Style.Wild, Style.Trainer, Style.Leader, Style.EvilBattle, Style.Legend].includes(s.Style);
  const calm = [Style.Town, Style.Cave, Style.Lab, Style.Surf, Style.Victory, Style.Title].includes(s.Style);
  const lib = battle ? FastRhythms : calm ? CalmRhythms : UpRhythms;
  const rhyA = lib[rng.Next(lib.length)];
  let rhyB = lib[rng.Next(lib.length)];
  if (rhyB === rhyA) rhyB = lib[(lib.indexOf(rhyA) + 1) % lib.length];
  const motifA = MakeContour(rng, rhyA.length / 2), motifB = MakeContour(rng, rhyB.length / 2);
  if (battle) BattleIntro(s, intro);
  else if (s.Style === Style.Victory || s.Fanfare) FanfareIntro(s, intro);
  let bar = 0;
  for (let half = 0; half < 2; half++) {
    const prog = half === 0 ? progA : progB, rhy = half === 0 ? rhyA : rhyB, motif = half === 0 ? motifA : motifB;
    for (let phrase = 0; phrase < 4; phrase++)
      WriteMelody(s, loop, rhy, motif, prog[phrase * 2], prog[phrase * 2 + 1], bar + phrase * 2, phrase === 1 || phrase === 3, phrase === 3, half === 1);
    for (let b = 0; b < 8; b++) {
      WriteHarmony(s, loop, prog[b], bar + b);
      WriteBass(s, loop, prog[b], b + 1 < 8 ? prog[b + 1] : half === 0 ? progB[0] : progA[0], bar + b);
      WriteDrums(s, loop, bar + b, b === 7);
    }
    bar += 8;
  }
  loop.Length = bar * 16 * loop.Step;
}

function MakeContour(rng, n) {
  const c = [];
  let cur = [0, 2, 4, 7][rng.Next(4)];
  for (let i = 0; i < n; i++) {
    c.push(cur);
    const r = rng.Next(10), step = r < 3 ? 1 : r < 6 ? -1 : r < 7 ? 2 : r < 8 ? -2 : r < 9 ? 0 : 3;
    cur += step;
    if (cur > 9) cur -= 3;
    if (cur < -3) cur += 3;
  }
  return c;
}
function SnapChordTone(deg, root) {
  let best = deg, bestD = 99;
  for (let o = -14; o <= 21; o += 7) for (const t of [0, 2, 4]) { const cand = root + t + o, d = Math.abs(cand - deg); if (d < bestD) { bestD = d; best = cand; } }
  return best;
}
function WriteMelody(s, song, rhy, motif, chord1, chord2, bar0, vary, cadence, partB) {
  const n = rhy.length / 2, vol = s.Style === Style.Cave || s.Style === Style.Evil ? 0.16 : 0.2;
  for (let i = 0; i < n; i++) {
    const st = rhy[i * 2], len = rhy[i * 2 + 1], chord = st < 16 ? chord1 : chord2;
    let deg = 7 + (chord1 % 7 > 4 ? (chord1 % 7) - 7 : chord1 % 7) + motif[i];
    if (vary && i >= n - 3) deg += (i % 2 === 0 ? 1 : -1) * (1 + (bar0 % 3));
    const strong = st % 8 === 0 || len >= 4;
    if (strong) deg = SnapChordTone(deg, chord);
    if (cadence && i === n - 1) deg = partB ? SnapChordTone(deg, 4) : SnapChordTone(deg, 0);
    while (deg > 13) deg -= 7;
    while (deg < 3) deg += 7;
    const gate = len <= 1 ? 0.9 : len <= 2 ? 0.85 : 0.92;
    song.Add(Ch.Melody, bar0 * 16 + st, len * gate, Pitch(s, 60, deg), Math.fround(vol) * (strong ? 1 : Math.fround(0.88)), s.MelodyDuty, len >= 3);
  }
}
function WriteHarmony(s, song, chord, bar) {
  const b = bar * 16, r = Pitch(s, 60, chord), t3 = Pitch(s, 60, chord + 2), t5 = Pitch(s, 60, chord + 4), r8 = r + 12;
  switch (s.Style) {
    case Style.Town: case Style.Lab: case Style.Title: {
      const seq = [r, t5, t3, t5, r8, t5, t3, t5];
      for (let i = 0; i < 8; i++) song.Add(Ch.Harmony, b + i * 2, 1.6, seq[i] - 12, 0.075, 0.125, false);
      break;
    }
    case Style.Victory: case Style.Surf: song.Add(Ch.Harmony, b, 6, t3 - 12, 0.08, 0.25, true); song.Add(Ch.Harmony, b + 8, 6, t5 - 12, 0.08, 0.25, true); break;
    case Style.Route: case Style.Gym: case Style.League: {
      const up = [r, t3, t5, r8];
      for (let i = 0; i < 16; i++) song.Add(Ch.Harmony, b + i, 0.8, up[i % 8 < 4 ? i % 4 : 3 - (i % 4)], 0.055, 0.125, false);
      break;
    }
    case Style.Cave: case Style.Evil:
      song.Add(Ch.Harmony, b, 7, t3 - 12, 0.06, 0.25, true); song.Add(Ch.Harmony, b + 8, 7, (bar % 2 === 0 ? t5 : r8) - 12, 0.06, 0.25, true); break;
    default: {
      const arp = [r, r8, t5, t3, r, t5, r8, t5];
      for (let i = 0; i < 16; i++) song.Add(Ch.Harmony, b + i, 0.7, arp[i % 8] - 12, 0.06, 0.25, false);
      break;
    }
  }
}
function WriteBass(s, song, chord, next, bar) {
  const b = bar * 16, r = Pitch(s, 36, chord), f = Pitch(s, 36, chord + 4), o = r + 12, nx = Pitch(s, 36, next), v = 0.42;
  switch (s.Style) {
    case Style.Town: case Style.Lab: case Style.Title: case Style.Victory:
      song.Add(Ch.Bass, b, 3.5, r, v); song.Add(Ch.Bass, b + 4, 3.5, f, v); song.Add(Ch.Bass, b + 8, 3.5, o, v); song.Add(Ch.Bass, b + 12, 3.5, f, v); break;
    case Style.Surf: song.Add(Ch.Bass, b, 5.5, r, v); song.Add(Ch.Bass, b + 6, 1.5, f, v); song.Add(Ch.Bass, b + 8, 5.5, o, v); song.Add(Ch.Bass, b + 14, 1.5, f, v); break;
    case Style.Route: for (let i = 0; i < 8; i++) song.Add(Ch.Bass, b + i * 2, 1.6, i % 2 === 0 ? r : o, v); break;
    case Style.Gym: case Style.League:
      song.Add(Ch.Bass, b, 1.8, r, v); song.Add(Ch.Bass, b + 2, 1.8, r, v); song.Add(Ch.Bass, b + 4, 3.5, f, v);
      song.Add(Ch.Bass, b + 8, 1.8, r, v); song.Add(Ch.Bass, b + 10, 1.8, o, v); song.Add(Ch.Bass, b + 12, 3.5, f, v); break;
    case Style.Cave: case Style.Evil:
      song.Add(Ch.Bass, b, 7.5, r, v); song.Add(Ch.Bass, b + 8, 3.5, r, v); song.Add(Ch.Bass, b + 12, 3.5, s.Style === Style.Evil ? r + 1 : f, v); break;
    default:
      for (let i = 0; i < 8; i++) { const p = i === 7 ? (nx > r ? nx - 1 : nx + 1) : i % 4 === 2 ? o : r; song.Add(Ch.Bass, b + i * 2, 1.5, p, v); }
      break;
  }
}
function WriteDrums(s, song, bar, fill) {
  const b = bar * 16;
  let pat;
  switch (s.Style) {
    case Style.Town: case Style.Lab: pat = "k.h.s.h.k.h.s.h."; break;
    case Style.Title: pat = "k...s...k.k.s..."; break;
    case Style.Victory: pat = "k.h.s.h.k.hks.h."; break;
    case Style.Surf: pat = "k..h..s.k..h..s."; break;
    case Style.Route: pat = "k.hhs.hhk.hks.hh"; break;
    case Style.Gym: case Style.League: pat = "k.s.k.s.k.ssk.ss"; break;
    case Style.Cave: pat = "k.......h......."; break;
    case Style.Evil: pat = "k..k..s.k..k..s."; break;
    case Style.Legend: pat = "k.h.h.h.s.h.h.h."; break;
    default: pat = "k.hks.hkk.hks.hs"; break;
  }
  if (fill && s.Style !== Style.Cave) pat = pat.substring(0, 8) + "s.s.ssss";
  const quiet = s.Style === Style.Town || s.Style === Style.Lab || s.Style === Style.Cave ? 0.6 : 1;
  for (let i = 0; i < 16; i++) {
    const c = pat[i];
    if (c === "k") song.Add(Ch.Drum, b + i, 2, 0, 0.55 * quiet);
    else if (c === "s") song.Add(Ch.Drum, b + i, 2, 1, 0.3 * quiet);
    else if (c === "h") song.Add(Ch.Drum, b + i, 1, 2, 0.1 * quiet);
  }
  if (bar === 0 && s.Style !== Style.Cave && s.Style !== Style.Town) song.Add(Ch.Drum, b, 8, 4, 0.18);
}
function BattleIntro(s, song) {
  const top = Pitch(s, 72, 0) + 12;
  for (let i = 0; i < 16; i++) { const m = top - i; song.Add(Ch.Melody, i, 0.9, m, 0.18, 0.5, false); song.Add(Ch.Harmony, i, 0.9, m - 3, 0.09, 0.25, false); }
  const home = Pitch(s, 60, 0), bassHome = Pitch(s, 36, 0);
  for (const h of [16, 19, 22, 24, 28]) {
    song.Add(Ch.Melody, h, 1.6, home + 12, 0.2, 0.5, false); song.Add(Ch.Harmony, h, 1.6, Pitch(s, 60, 4), 0.1, 0.25, false);
    song.Add(Ch.Bass, h, 1.6, bassHome, 0.45); song.Add(Ch.Drum, h, 2, h === 16 ? 4 : 1, 0.35);
  }
  for (let i = 0; i < 4; i++) song.Add(Ch.Drum, 28 + i, 1, 1, 0.22 + i * 0.04);
  song.Length = 32 * song.Step;
}
function FanfareIntro(s, song) {
  const degs = [0, 2, 4, 7, 4, 7, 9, 11];
  for (let i = 0; i < degs.length; i++) { song.Add(Ch.Melody, i * 2, 1.8, Pitch(s, 60, degs[i]), 0.2, 0.5, false); song.Add(Ch.Harmony, i * 2, 1.8, Pitch(s, 60, degs[i] - 2), 0.1, 0.25, false); }
  song.Add(Ch.Melody, 16, 14, Pitch(s, 72, 0), 0.22, 0.5, true); song.Add(Ch.Harmony, 16, 14, Pitch(s, 60, 4), 0.1, 0.25, true);
  song.Add(Ch.Bass, 16, 14, Pitch(s, 36, 0), 0.45); song.Add(Ch.Drum, 16, 8, 4, 0.25);
  for (let i = 0; i < 4; i++) song.Add(Ch.Drum, i * 4, 2, 1, 0.25);
  song.Length = 32 * song.Step;
}

// ---------------- the synth ----------------
function Render(song, tail = 0) {
  let len = song.Length > 0 ? song.Length : 0;
  if (len <= 0) for (const n of song.Notes) len = Math.max(len, n.Start + n.Len);
  len += tail;
  const total = Math.max(1, Math.trunc(len * Rate)), buf = new Float32Array(total);
  const st = { lfsr: 0x7fff, phase: 0 };
  for (const n of song.Notes) {
    const s0 = Math.trunc(n.Start * Rate);
    const count = n.Ch === Ch.Drum ? DrumLen(n.Midi) : Math.trunc(n.Len * Rate);
    const freq = n.Ch === Ch.Drum ? 0 : Freq(n.Midi);
    st.phase = 0;
    for (let i = 0; i < count; i++) {
      let idx = s0 + i;
      if (idx >= total) { if (song.Length <= 0) break; idx -= total; if (idx >= total) break; }
      const t = i / Rate;
      let smp;
      if (n.Ch === Ch.Drum) smp = Drum(n.Midi, t, st) * n.Vol;
      else if (n.Ch === Ch.Bass) {
        st.phase += freq / Rate; st.phase -= Math.floor(st.phase);
        let tri = st.phase < 0.5 ? st.phase * 4 - 1 : 3 - st.phase * 4;
        tri = RoundEven(tri * 8) / 8;
        smp = tri * n.Vol * Env(t, n.Len, 0.004, 0, 1, 0.02);
      } else {
        let f = freq;
        if (n.Vibrato && t > 0.16) f *= 1 + 0.005 * Math.sin(2 * Math.PI * 5.5 * (t - 0.16));
        st.phase += f / Rate; st.phase -= Math.floor(st.phase);
        const sq = st.phase < n.Duty ? 1 : -1;
        const env = n.Ch === Ch.Melody ? Env(t, n.Len, 0.004, 0.18, 0.62, 0.03) : Env(t, n.Len, 0.003, 0.1, 0.5, 0.02);
        smp = sq * n.Vol * env;
      }
      buf[idx] += smp;
    }
  }
  let lp = 0;
  for (let i = 0; i < total; i++) { lp += 0.55 * (buf[i] - lp); const x = lp * 0.9; buf[i] = x / (1 + Math.abs(x) * 0.6); }
  return buf;
}
function Env(t, len, attack, decay, sustain, release) {
  let e;
  if (t < attack) e = t / attack;
  else if (decay > 0 && t < attack + decay) e = 1 - (1 - sustain) * ((t - attack) / decay);
  else e = decay > 0 ? sustain : 1;
  if (t > len) e *= Math.max(0, 1 - (t - len) / release);
  return e;
}
function DrumLen(k) { const s = k === 0 ? 0.12 : k === 1 ? 0.11 : k === 2 ? 0.035 : k === 3 ? 0.14 : 0.6; return Math.trunc(s * Rate); }
function Drum(kind, t, st) {
  const bit = (st.lfsr ^ (st.lfsr >>> 1)) & 1;
  st.lfsr = (st.lfsr >>> 1) | (bit << 14);
  const noise = (st.lfsr & 1) === 0 ? 1 : -1;
  switch (kind) {
    case 0: { const f = 140 * Math.exp(-t * 28) + 45; st.phase += f / Rate; st.phase -= Math.floor(st.phase); const tri = st.phase < 0.5 ? st.phase * 4 - 1 : 3 - st.phase * 4; return tri * Math.exp(-t * 18) * 1.1; }
    case 1: { const f = 220 * Math.exp(-t * 20) + 120; st.phase += f / Rate; st.phase -= Math.floor(st.phase); const tone = st.phase < 0.5 ? 0.4 : -0.4; return (noise * 0.8 + tone * Math.exp(-t * 40)) * Math.exp(-t * 26); }
    case 2: return noise * Math.exp(-t * 90);
    case 3: return noise * Math.exp(-t * 16) * 0.7;
    default: return noise * Math.exp(-t * 5) * 0.6;
  }
}

// ---------------- the game's tunes ----------------
function Hash(s) { let h = 23; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h & 0x7fffffff; }

function SpecFor(id) {
  const p = id.split(":"), seed = Hash(id);
  const s = { Seed: seed, Key: seed % 12 > 6 ? (seed % 12) - 12 : seed % 12, Scale: Major, Bpm: 120, Swing: false, MelodyDuty: 0.5, Style: Style.Town };
  const theme = p.length > 2 ? p[2] : p.length > 1 ? p[1] : "";
  switch (p[0]) {
    case "town":
      s.Style = Style.Town; s.Bpm = 104 + (seed % 14); s.MelodyDuty = seed % 2 === 0 ? 0.5 : 0.25;
      if (theme === "snow") { s.Scale = Dorian; s.Bpm = 92; }
      else if (theme === "marsh") { s.Scale = Minor; s.Bpm = 96; }
      else if (theme === "volcanic") { s.Scale = Mixo; s.Bpm = 116; }
      else if (theme === "beach") { s.Swing = true; s.Bpm = 108; }
      else if (theme === "city") { s.Bpm = 122; s.Scale = seed % 3 === 0 ? Lydian : Major; }
      else if (theme === "mountain") { s.Scale = Mixo; s.Bpm = 100; }
      break;
    case "route":
      s.Style = Style.Route; s.Bpm = 136 + (seed % 12); s.MelodyDuty = 0.25;
      if (theme === "snow") { s.Scale = Dorian; s.Bpm = 126; }
      else if (theme === "marsh") s.Scale = Dorian;
      else if (theme === "volcanic") { s.Scale = Mixo; s.Bpm = 148; }
      else if (theme === "beach") s.Swing = true;
      break;
    case "gym": Object.assign(s, { Style: Style.Gym, Bpm: 150, Scale: Mixo, MelodyDuty: 0.25 }); break;
    case "league": Object.assign(s, { Style: Style.League, Bpm: 138, Scale: Major }); break;
    case "eventide": Object.assign(s, { Style: Style.Evil, Bpm: 112, Scale: HarmMinor, MelodyDuty: 0.25 }); break;
    case "cave": Object.assign(s, { Style: Style.Cave, Bpm: 84, Scale: Minor }); break;
    case "surf": Object.assign(s, { Style: Style.Surf, Bpm: 112, Swing: true }); break;
    case "bike": Object.assign(s, { Style: Style.Route, Bpm: 164, Key: 9, Scale: Major, MelodyDuty: 0.25 }); break;   // riding the Bike: fast and breezy
    case "lab": Object.assign(s, { Style: Style.Lab, Bpm: 112 }); break;
    case "center": Object.assign(s, { Style: Style.Lab, Bpm: 100, Scale: Major, MelodyDuty: 0.25 }); break;
    case "mart": Object.assign(s, { Style: Style.Lab, Bpm: 120, Scale: Lydian, MelodyDuty: 0.5, Swing: true }); break;
    case "intro": Object.assign(s, { Style: Style.Lab, Bpm: 96, Scale: Major, MelodyDuty: 0.25 }); break;   // Dr. Hazel's gentle welcome
    case "opening": Object.assign(s, { Style: Style.League, Bpm: 146, Key: 2, Scale: Major, MelodyDuty: 0.5, Fanfare: true }); break;   // the Gen 4-style opening: heroic, in D
    case "title": Object.assign(s, { Style: Style.Title, Bpm: 128, Scale: Major, MelodyDuty: 0.5 }); break;
    case "credits": Object.assign(s, { Style: Style.Town, Bpm: 100, Key: 7, Scale: Major, MelodyDuty: 0.25 }); break;   // the end credits
    case "victory": Object.assign(s, { Style: Style.Victory, Bpm: 120, Scale: Major, MelodyDuty: 0.5 }); break;
    case "battle":
      s.MelodyDuty = 0.5;
      switch (theme) {
        case "trainer": Object.assign(s, { Style: Style.Trainer, Bpm: 176, Scale: Minor }); break;
        case "leader": Object.assign(s, { Style: Style.Leader, Bpm: 184, Scale: HarmMinor }); break;
        case "rival": Object.assign(s, { Style: Style.Trainer, Bpm: 180, Key: 9, Scale: Dorian, MelodyDuty: 0.25 }); break;   // Rival Rook's theme
        case "eventide": Object.assign(s, { Style: Style.EvilBattle, Bpm: 172, Scale: HarmMinor, MelodyDuty: 0.25 }); break;
        case "legend": Object.assign(s, { Style: Style.Legend, Bpm: 150, Scale: HarmMinor }); break;
        default: Object.assign(s, { Style: Style.Wild, Bpm: 168, Scale: Minor }); break;
      }
      break;
  }
  return s;
}

export const ChipMusic = { Rate, Make, Sfx, SpecFor };
