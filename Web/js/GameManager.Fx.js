// Port of GameManager.Fx.cs (move animations) and GameManager.Catch.cs (the Gen 5-style catch and shiny sparkle).
import { Mathf, Time, Vector2, Vector3, Color, Rect, Matrix4x4, Quaternion, GUI, Texture2D, FilterMode, TextureWrapMode, toColor } from "./engine.js";
import { Dex, ElementType } from "./GameData.js";
import { GameManager } from "./GameManager.js";

const V = (x, y) => new Vector2(x, y);
export const Fx = { Tackle: 0, Slam: 1, Charge: 2, Bite: 3, Claw: 4, Punch: 5, Kick: 6, Peck: 7, Whip: 8, Sting: 9, Projectile: 10, Spray: 11, Beam: 12, Bolt: 13,
  Rain: 14, Burst: 15, Wave: 16, Quake: 17, Rocks: 18, Gust: 19, Cloud: 20, Psychic: 21, Shadow: 22, Sparkle: 23, Dig: 24, Dive: 25, Ambush: 26, Spin: 27, Buff: 28 };
export const CatchPhase = { None: 0, Throw: 1, Absorb: 2, Drop: 3, Rest: 4, Wobble: 5, Click: 6, Caught: 7, Burst: 8 };

const MoveFx = new Map();
function AddFx(move, kind, a, b, count = 6, size = 1, big = false) { MoveFx.set(move, { Kind: kind, A: toColor(Dex.Hex(a)), B: toColor(Dex.Hex(b)), Count: count, Size: size, Big: big }); }
function BuildMoveFx() {
  if (MoveFx.size > 0) return;
  const L = [
    ["Tackle", Fx.Tackle, "#FFFFFF", "#FFE082"], ["Quick Bite", Fx.Bite, "#FFFFFF", "#E0E0E0"], ["Fluff Slam", Fx.Slam, "#FFFFFF", "#FFE082", 6, 1.2], ["Crash Charge", Fx.Charge, "#FFFFFF", "#FFD54F", 6, 1, true],
    ["Ember", Fx.Projectile, "#FF7A1A", "#FFD54F", 3], ["Heat Puff", Fx.Spray, "#FF5722", "#FFC107", 18], ["Flare Dash", Fx.Charge, "#FF5722", "#FFC107"], ["Inferno Burst", Fx.Burst, "#FF3D00", "#FFD54F", 16, 1.4, true],
    ["Bubble Jet", Fx.Projectile, "#8FD3FF", "#FFFFFF", 6, 0.9], ["Splash Shot", Fx.Spray, "#3D8BFF", "#BBDEFB", 20], ["Tide Crash", Fx.Charge, "#2979FF", "#B3E5FC"], ["Torrent Wave", Fx.Wave, "#1E88E5", "#E3F2FD", 6, 1, true],
    ["Vine Lash", Fx.Whip, "#43A047", "#A5D6A7"], ["Seed Pelt", Fx.Projectile, "#8D6E63", "#C5E1A5", 8, 0.6], ["Thorn Storm", Fx.Gust, "#66BB6A", "#C5E1A5", 14], ["Bloom Beam", Fx.Beam, "#76FF03", "#FFFDE7", 6, 1.3, true],
    ["Spark", Fx.Charge, "#FFEB3B", "#FFFFFF"], ["Static Zap", Fx.Bolt, "#FFEB3B", "#FFFFFF", 6, 0.7], ["Volt Charge", Fx.Charge, "#FFD600", "#FFFFFF", 6, 1, true], ["Thunder Crash", Fx.Bolt, "#FFEB3B", "#FFFFFF", 6, 1.4, true],
    ["Frost Nip", Fx.Bite, "#B3E5FC", "#FFFFFF"], ["Ice Shard", Fx.Projectile, "#81D4FA", "#FFFFFF", 4, 0.8], ["Hail Storm", Fx.Rain, "#E1F5FE", "#81D4FA", 22, 0.8], ["Glacier Crush", Fx.Rocks, "#B3E5FC", "#FFFFFF", 5, 1.3, true],
    ["Jab", Fx.Punch, "#FFCC80", "#FFFFFF", 6, 0.8], ["Low Kick", Fx.Kick, "#FFCC80", "#FFFFFF"], ["Power Punch", Fx.Punch, "#FF8A65", "#FFFFFF", 6, 1.2], ["Mega Strike", Fx.Punch, "#FF5722", "#FFFFFF", 6, 1.5, true],
    ["Toxic Sting", Fx.Sting, "#AB47BC", "#E1BEE7", 3], ["Sludge Toss", Fx.Projectile, "#8E24AA", "#CE93D8", 2, 1.4], ["Venom Fang", Fx.Bite, "#BA68C8", "#FFFFFF"], ["Miasma", Fx.Cloud, "#7B1FA2", "#CE93D8", 12, 1.3, true],
    ["Mud Slap", Fx.Spray, "#795548", "#BCAAA4", 14], ["Dig Strike", Fx.Dig, "#8D6E63", "#D7CCC8", 10], ["Sand Burst", Fx.Gust, "#D7B56D", "#F5E6C4", 18], ["Earth Rumble", Fx.Quake, "#8D6E63", "#D7CCC8", 14, 1, true],
    ["Peck", Fx.Peck, "#FFFFFF", "#FFE082"], ["Gust", Fx.Gust, "#FFFFFF", "#E3F2FD", 12], ["Wing Slash", Fx.Claw, "#E3F2FD", "#FFFFFF"], ["Sky Dive", Fx.Dive, "#FFFFFF", "#B3E5FC", 6, 1, true],
    ["Mind Poke", Fx.Psychic, "#F06292", "#F8BBD0", 3, 0.7], ["Psi Wave", Fx.Psychic, "#EC407A", "#F8BBD0", 5], ["Dream Pulse", Fx.Psychic, "#BA68C8", "#F8BBD0", 6, 1.2], ["Mind Blast", Fx.Psychic, "#E91E63", "#FFFFFF", 8, 1.4, true],
    ["Bug Bite", Fx.Bite, "#9CCC65", "#FFFFFF"], ["Silk Shot", Fx.Spray, "#FFFFFF", "#E0E0E0", 16, 0.8], ["Swarm Strike", Fx.Projectile, "#9CCC65", "#DCEDC8", 10, 0.6], ["Hive Crash", Fx.Charge, "#8BC34A", "#FFEB3B", 6, 1, true],
    ["Rock Toss", Fx.Rocks, "#8D7B68", "#BCAAA4", 2, 0.9], ["Pebble Burst", Fx.Projectile, "#8D7B68", "#BCAAA4", 5, 0.8], ["Boulder Drop", Fx.Rocks, "#795548", "#A1887F", 1, 2, true], ["Landslide", Fx.Rocks, "#6D5D4B", "#A1887F", 7, 1.1, true],
    ["Spook", Fx.Shadow, "#7E57C2", "#D1C4E9", 1, 0.8], ["Haunt", Fx.Shadow, "#5E35B1", "#B39DDB", 2], ["Phantom Claw", Fx.Claw, "#7E57C2", "#D1C4E9"], ["Night Terror", Fx.Shadow, "#311B92", "#B388FF", 3, 1.4, true],
    ["Drake Bite", Fx.Bite, "#7C4DFF", "#FFFFFF"], ["Scale Slash", Fx.Claw, "#651FFF", "#B388FF"], ["Wyrm Rush", Fx.Charge, "#651FFF", "#B388FF", 6, 1, true], ["Comet Fury", Fx.Rain, "#FF6E40", "#FFD180", 6, 1.5, true],
    ["Sneak Bite", Fx.Bite, "#424242", "#BDBDBD"], ["Dark Swipe", Fx.Claw, "#212121", "#9E9E9E"], ["Shadow Fang", Fx.Bite, "#311B92", "#FFFFFF", 6, 1.2], ["Dusk Ambush", Fx.Ambush, "#212121", "#9E9E9E", 6, 1, true],
    ["Iron Tap", Fx.Punch, "#B0BEC5", "#FFFFFF", 6, 0.8], ["Gear Grind", Fx.Spin, "#90A4AE", "#ECEFF1"], ["Steel Slam", Fx.Slam, "#B0BEC5", "#FFFFFF", 6, 1.3], ["Alloy Cannon", Fx.Beam, "#CFD8DC", "#FFFFFF", 6, 1.2, true],
    ["Twinkle", Fx.Sparkle, "#F48FB1", "#FFFFFF", 6], ["Charm Beam", Fx.Beam, "#F48FB1", "#FFFFFF", 6, 0.9], ["Fairy Gust", Fx.Gust, "#F8BBD0", "#FFFFFF", 14], ["Starlight Burst", Fx.Sparkle, "#FF80AB", "#FFFFFF", 16, 1.4, true],
  ];
  for (const e of L) AddFx(...e);
}
function DefaultFx(mv) {
  const T = ElementType;
  if (mv.IsStatus) {
    if (mv.TargetsSelf) return Fx.Buff;
    return { par: Fx.Bolt, slp: Fx.Sparkle, psn: Fx.Cloud, brn: Fx.Projectile }[mv.Effect] ?? Fx.Psychic;
  }
  if (mv.Effect === "priority") return mv.Type === T.Fighting || mv.Type === T.Steel ? Fx.Punch : Fx.Charge;
  if (mv.Effect === "drain") return mv.Type === T.Fighting ? Fx.Punch : Fx.Psychic;
  const big = mv.Power >= 90;
  switch (mv.Type) {
    case T.Fire: return big ? Fx.Burst : mv.Effect === "recoil" ? Fx.Charge : Fx.Projectile;
    case T.Water: return big ? Fx.Wave : Fx.Spray;
    case T.Grass: return big ? Fx.Beam : Fx.Whip;
    case T.Electric: return mv.Effect === "flinch" ? Fx.Charge : Fx.Bolt;
    case T.Ice: return big ? Fx.Rain : Fx.Projectile;
    case T.Fighting: return mv.Effect === "flinch" ? Fx.Kick : Fx.Punch;
    case T.Poison: return big ? Fx.Cloud : mv.Effect === "twice" ? Fx.Sting : Fx.Projectile;
    case T.Ground: return big ? Fx.Quake : mv.Power >= 75 ? Fx.Dig : Fx.Rocks;
    case T.Flying: return big ? Fx.Gust : mv.Effect === "highcrit" ? Fx.Claw : Fx.Peck;
    case T.Psychic: return Fx.Psychic;
    case T.Bug: return mv.Effect === "twice" ? Fx.Sting : big ? Fx.Charge : Fx.Bite;
    case T.Rock: return Fx.Rocks;
    case T.Ghost: return Fx.Shadow;
    case T.Dragon: return big ? Fx.Beam : mv.Effect === "highcrit" ? Fx.Claw : Fx.Tackle;
    case T.Dark: return mv.Effect === "highcrit" ? Fx.Claw : Fx.Ambush;
    case T.Steel: return big ? Fx.Slam : Fx.Spin;
    case T.Fairy: return big ? Fx.Burst : Fx.Sparkle;
    default: return big ? Fx.Slam : Fx.Tackle;
  }
}
function FxFor(mv) {
  BuildMoveFx();
  if (MoveFx.has(mv.Name)) return MoveFx.get(mv.Name);
  const c = toColor(Dex.TypeColor(mv.Type));
  const spec = { Kind: DefaultFx(mv), A: c, B: Color.Lerp(c, Color.white, 0.6), Count: 8, Size: mv.Power >= 100 ? 1.3 : mv.Power > 0 && mv.Power < 50 ? 0.8 : 1, Big: mv.Power >= 100 };
  if (spec.Kind === Fx.Projectile || spec.Kind === Fx.Sting) spec.Count = mv.Effect === "twice" ? 2 : mv.Power >= 80 ? 5 : 3;
  if ([Fx.Rain, Fx.Spray, Fx.Gust, Fx.Cloud].includes(spec.Kind)) spec.Count = 14;
  if (spec.Kind === Fx.Rocks) spec.Count = mv.Power >= 100 ? 5 : 3;
  MoveFx.set(mv.Name, spec);
  return spec;
}
function FxDuration(k) {
  if ([Fx.Tackle, Fx.Bite, Fx.Claw, Fx.Peck, Fx.Whip].includes(k)) return 0.6;
  if ([Fx.Punch, Fx.Kick, Fx.Sting].includes(k)) return 0.55;
  if ([Fx.Beam, Fx.Wave, Fx.Dig, Fx.Dive].includes(k)) return 1.05;
  if ([Fx.Rain, Fx.Quake, Fx.Psychic, Fx.Shadow, Fx.Cloud].includes(k)) return 0.95;
  return 0.8;
}
function FxHitTime(k) {
  if ([Fx.Projectile, Fx.Spray, Fx.Sting].includes(k)) return 0.55;
  if (k === Fx.Beam) return 0.45;
  if (k === Fx.Charge || k === Fx.Dive) return 0.6;
  if (k === Fx.Rain || k === Fx.Rocks) return 0.5;
  return 0.35;
}
function Bump(p, a, b) { if (p <= a || p >= b) return 0; return Math.sin(((p - a) / (b - a)) * Math.PI); }
function A(c, a) { c = toColor(c); return new Color(c.r, c.g, c.b, c.a * Mathf.Clamp01(a)); }
function Hash(i) { return Mathf.Repeat(Math.sin(i * 127.1 + 311.7) * 43758.55, 1); }
function Smooth(p) { p = Mathf.Clamp01(p); return p * p * (3 - 2 * p); }

let softDotTex = null, ringTex = null;
function EnsureFxTextures() {
  if (softDotTex) return;
  softDotTex = new Texture2D(32, 32); softDotTex.filterMode = FilterMode.Bilinear;
  ringTex = new Texture2D(64, 64); ringTex.filterMode = FilterMode.Bilinear;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16; softDotTex.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(1.4 - d * 1.4))); }
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32); ringTex.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(1 - Math.abs(d - 28) / 3))); }
  softDotTex.Apply(); ringTex.Apply();
}

Object.assign(GameManager.prototype, {
  *PlayFx(mv, fromPlayer) {
    if (!this.BattleAnimsOn) return;
    this.fx = FxFor(mv); this.fxFromPlayer = fromPlayer;
    this.fxDur = FxDuration(this.fx.Kind) * (this.save.textSpeed === 2 ? 0.8 : 1);
    this.fxT = 0;
    while (this.fxT < this.fxDur) { this.fxT += Time.deltaTime; yield null; }
    this.fx = null;
  },
  *Faint(enemy) {
    let t = 0;
    while (t < 0.55) { t += Time.deltaTime; if (enemy) this.faintE = Mathf.Clamp01(t / 0.55); else this.faintP = Mathf.Clamp01(t / 0.55); yield null; }
  },
  FxDir(fromPlayer) { const a = fromPlayer ? this.cP : this.cE, b = fromPlayer ? this.cE : this.cP; return b.sub(a).normalized; },
  MonOffset(enemy) {
    const off = this.ScreenShake(), fx = this.fx;
    if (!fx) return off;
    const attacking = enemy !== this.fxFromPlayer, p = this.FxP, d = this.FxDir(this.fxFromPlayer);
    if (attacking) {
      switch (fx.Kind) {
        case Fx.Tackle: case Fx.Bite: case Fx.Peck: return off.add(d.mul(55 * Bump(p, 0.1, 0.6)));
        case Fx.Punch: case Fx.Kick: return off.add(d.mul(35 * Bump(p, 0.05, 0.5)));
        case Fx.Slam: return off.add(d.mul(70 * Bump(p, 0.05, 0.65))).add(V(0, -60 * Bump(p, 0.05, 0.45)));
        case Fx.Charge:
          if (p < 0.3) return off.sub(d.mul(25 * Math.sin((p / 0.3) * Math.PI * 0.5)));
          return off.add(d.mul(-25 + 140 * Bump(p, 0.3, 0.85) + 25 * Mathf.Clamp01((p - 0.3) * 6)));
        case Fx.Dive:
          if (p < 0.35) return off.add(V(0, -500 * (p / 0.35)));
          if (p < 0.55) return off.add(V(0, -500));
          return off.add(V(0, -500 * Mathf.Clamp01(1 - (p - 0.55) / 0.35)));
        case Fx.Dig: return off.add(V(0, 160 * Bump(p, 0, 1)));
      }
      return off;
    }
    const hitAt = FxHitTime(fx.Kind);
    let r = off.add(d.mul(10 * Bump(p, hitAt, Math.min(1, hitAt + 0.25))));
    if (fx.Kind === Fx.Psychic) r = r.add(V(Math.sin(this.fxT * 30) * 5 * Bump(p, 0.3, 1), 0));
    return r;
  },
  MonAlpha(enemy) {
    const fx = this.fx;
    if (!fx || enemy === this.fxFromPlayer) return 1;
    const p = this.FxP;
    if (fx.Kind === Fx.Ambush) return 1 - Bump(p, 0, 0.9) * 0.95;
    if (fx.Kind === Fx.Dig) return 1 - Bump(p, 0.05, 0.95);
    return 1;
  },
  ScreenShake() {
    const fx = this.fx;
    if (!fx) return Vector2.zero;
    const p = this.FxP;
    let amt = 0;
    if (fx.Kind === Fx.Quake) amt = 9 * Bump(p, 0.05, 1);
    else if (fx.Big && [Fx.Charge, Fx.Rocks, Fx.Dive, Fx.Slam].includes(fx.Kind)) amt = 6 * Bump(p, FxHitTime(fx.Kind), Math.min(1, FxHitTime(fx.Kind) + 0.3));
    return amt > 0 ? V(Math.sin(this.fxT * 80) * amt, Math.cos(this.fxT * 63) * amt * 0.5) : Vector2.zero;
  },
  DrawMon(r, tex, enemy, groundY, vw) {
    const faint = enemy ? this.faintE : this.faintP;
    if (faint >= 1) return;
    const off = this.MonOffset(enemy), br = Math.sin(Time.time * 2.6 + (enemy ? 0 : 1.7)), sy = 1 + br * 0.03, sx = 1 - br * 0.02;
    const rr = new Rect(r.x + off.x + (r.width * (1 - sx)) / 2, r.y + off.y + r.height * (1 - sy) + faint * r.height, r.width * sx, r.height * sy);
    const old = GUI.color;
    GUI.color = new Color(1, 1, 1, this.MonAlpha(enemy) * (1 - faint * 0.4));
    const clip = faint > 0 || (this.fx && this.fx.Kind === Fx.Dig && enemy !== this.fxFromPlayer);
    if (clip) GUI.BeginGroup(new Rect(0, 0, vw + 400, groundY));
    GUI.DrawTexture(rr, tex);
    if (clip) GUI.EndGroup();
    GUI.color = old;
  },

  // ---------------- drawing helpers ----------------
  Dot(c, r, col) { const old = GUI.color; GUI.color = col; GUI.DrawTexture(new Rect(c.x - r, c.y - r, r * 2, r * 2), softDotTex); GUI.color = old; },
  Ring(c, r, col) { const old = GUI.color; GUI.color = col; GUI.DrawTexture(new Rect(c.x - r, c.y - r, r * 2, r * 2), ringTex); GUI.color = old; },
  Line(a, b, w, col) {
    const d = b.sub(a), len = d.magnitude;
    if (len < 0.5) return;
    const m = GUI.matrix;
    GUI.matrix = m.mul(Matrix4x4.TRS(new Vector3(a.x, a.y, 0), Quaternion.Euler(0, 0, Math.atan2(d.y, d.x) * Mathf.Rad2Deg), Vector3.one));
    this.Fill(new Rect(0, -w / 2, len, w), col);
    GUI.matrix = m;
  },
  Star(c, r, col) {
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 4, v = V(Math.cos(ang), Math.sin(ang)).mul(r * (i % 2 === 0 ? 1 : 0.65));
      this.Line(c.sub(v), c.add(v), Math.max(3, r * 0.18), col);
    }
    this.Dot(c, r * 0.45, col);
  },

  // ---------------- the move effects ----------------
  DrawFx(vw) {
    const fx = this.fx;
    if (!fx) return;
    EnsureFxTextures();
    const p = this.FxP, fp = this.fxFromPlayer, fxT = this.fxT;
    const a = (fp ? this.cP : this.cE).add(this.MonOffset(!fp)), b = (fp ? this.cE : this.cP).add(this.MonOffset(fp));
    const d = b.sub(a).normalized, s = fx.Size * (fp ? 1 : 0.85), hit = FxHitTime(fx.Kind), hitA = Bump(p, hit, Math.min(1, hit + 0.35));
    const ca = fx.A, cb = fx.B, n = Math.max(1, fx.Count), W = Color.white;
    const flash = (c, k) => this.Fill(new Rect(0, 0, vw, 400), A(c, k));
    switch (fx.Kind) {
      case Fx.Tackle: case Fx.Slam: case Fx.Charge:
        if (fx.Kind === Fx.Charge && p > 0.3 && p < 0.65) for (let i = 0; i < 5; i++) this.Dot(a.sub(d.mul(20 + i * 18)), 14 * s * (1 - i * 0.15), A(ca, 0.5 - i * 0.08));
        if (fx.Kind === Fx.Charge && !ca.eq(W) && p < 0.35) this.Dot(a, 70 * s * Bump(p, 0, 0.4), A(ca, 0.45));
        this.Star(b, 38 * s * (fx.Kind === Fx.Tackle ? 1 : 1.3) * hitA, A(cb, hitA * 1.3));
        if (fx.Kind !== Fx.Tackle) this.Ring(b, 30 + 70 * s * Mathf.Clamp01((p - hit) * 3), A(ca, hitA));
        break;
      case Fx.Bite: {
        const close = Mathf.Clamp01((p - 0.1) / 0.3), gap = 55 * s * (1 - close), al = Bump(p, 0.05, 0.85) * 1.4;
        for (let jaw = -1; jaw <= 1; jaw += 2) {
          const y = b.y + jaw * (gap + 8);
          this.Line(V(b.x - 45 * s, y), V(b.x + 45 * s, y), 6, A(ca, al));
          for (let t = 0; t < 5; t++) { const x = b.x - 36 * s + t * 18 * s; this.Line(V(x, y), V(x + 4 * s, y - jaw * 16 * s), 7, A(cb, al)); }
        }
        if (close >= 1) this.Star(b, 26 * s * hitA, A(W, hitA));
        break;
      }
      case Fx.Claw:
        for (let i = 0; i < 3; i++) {
          const st = 0.1 + i * 0.08, q = Mathf.Clamp01((p - st) / 0.2), al = Bump(p, st, Math.min(1, st + 0.55)) * 1.3;
          const off = V(-28 + i * 28, 0).mul(s), from = b.add(off).add(V(30, -45).mul(s)), to = b.add(off).add(V(-30, 45).mul(s));
          this.Line(from, Vector2.Lerp(from, to, q), 7 * s, A(ca, al));
          this.Line(from, Vector2.Lerp(from, to, q), 3 * s, A(cb, al));
        }
        break;
      case Fx.Punch: case Fx.Kick: {
        const at = fx.Kind === Fx.Kick ? b.add(V(0, 30 * s)) : b, grow = Bump(p, 0.05, 0.55);
        if (fx.Kind === Fx.Kick) this.Line(at.add(V(-60 * s, 10)), at.add(V(60 * s * (grow * 2 - 1), -10)), 10 * s, A(ca, grow));
        else this.Dot(at, 36 * s * grow, A(ca, grow));
        this.Star(at, 42 * s * hitA, A(cb, hitA * 1.3));
        if (fx.Big) flash(W, hitA * 0.45);
        break;
      }
      case Fx.Peck:
        for (let i = 0; i < 3; i++) { const st = 0.15 + i * 0.17, al = Bump(p, st, st + 0.22); this.Star(b.add(V((Hash(i) - 0.5) * 60, (Hash(i + 9) - 0.5) * 50).mul(s)), 22 * s * al, A(cb, al * 1.3)); }
        break;
      case Fx.Whip:
        for (let k = 0; k < 2; k++) {
          const st = k * 0.2, q = Mathf.Clamp01((p - st) / 0.35), al = Bump(p, st, Math.min(1, st + 0.7)) * 1.3;
          let prev = a;
          for (let i = 1; i <= 10; i++) { const u = (i / 10) * q, pt = Vector2.Lerp(a, b, u).add(V(0, (k === 0 ? -1 : 1) * Math.sin(u * Math.PI) * 70)); this.Line(prev, pt, 6 * s, A(ca, al)); prev = pt; }
          if (q >= 1) this.Star(b, 22 * s * al, A(cb, al));
        }
        break;
      case Fx.Sting: case Fx.Projectile:
        for (let i = 0; i < n; i++) {
          const st = i * (0.45 / n), q = Mathf.Clamp01((p - st) / 0.45);
          if (q <= 0) continue;
          const jitter = V(0, (Hash(i) - 0.5) * 40), pt = Vector2.Lerp(a, b.add(jitter), q).add(V(0, -Math.sin(q * Math.PI) * 40));
          if (q < 1) {
            if (fx.Kind === Fx.Sting) this.Line(pt.sub(d.mul(22)), pt, 4, A(ca, 1));
            else { this.Dot(pt, 14 * s, ca); this.Dot(pt, 6 * s, A(cb, 0.9)); }
          } else { const fade = Mathf.Clamp01(1 - (p - st - 0.45) * 5); this.Dot(b.add(jitter), 28 * s * fade, A(ca, fade * 0.8)); }
        }
        break;
      case Fx.Spray:
        for (let i = 0; i < n; i++) {
          const st = i * (0.5 / n), q = Mathf.Clamp01((p - st) / 0.35);
          if (q <= 0 || q >= 1) continue;
          const side = V(-d.y, d.x).mul((Hash(i) - 0.5) * 40 * q);
          this.Dot(Vector2.Lerp(a, b, q).add(side), (8 + 10 * q) * s, A(i % 2 === 0 ? ca : cb, 0.9));
        }
        this.Dot(b, 50 * s * hitA, A(ca, hitA * 0.5));
        break;
      case Fx.Beam: {
        const charge = Mathf.Clamp01(p / 0.4);
        if (p < 0.45) { this.Dot(a, 50 * s * charge, A(ca, 0.7)); this.Dot(a, 22 * s * charge, A(cb, 0.9)); }
        const fire = Bump(p, 0.4, 1);
        if (fire > 0) {
          const flick = 0.8 + 0.2 * Math.sin(fxT * 60);
          this.Line(a, b, 34 * s * fire * flick, A(ca, 0.85)); this.Line(a, b, 12 * s * fire, A(cb, 1)); this.Dot(b, 60 * s * fire, A(ca, 0.6));
          if (fx.Big) flash(ca, fire * 0.2);
        }
        break;
      }
      case Fx.Bolt: {
        const on = Bump(p, 0.1, 0.9);
        if (on > 0.05 && Mathf.Repeat(fxT * 14, 1) < 0.7) {
          const seed = Math.floor(fxT * 14), segs = 7;
          let prev = V(b.x + (Hash(seed) - 0.5) * 60, fx.Size > 1 ? 0 : b.y - 120);
          for (let i = 1; i <= segs; i++) {
            let pt = Vector2.Lerp(prev, b, 1 / (segs - i + 1)).add(V((Hash(seed * 13 + i) - 0.5) * 50 * s, 0));
            if (i === segs) pt = b;
            this.Line(prev, pt, 9 * s, A(ca, on)); this.Line(prev, pt, 3 * s, A(cb, on));
            prev = pt;
          }
          this.Star(b, 30 * s, A(cb, on));
        }
        if (fx.Big) flash(cb, Bump(p, 0.2, 0.5) * 0.5);
        break;
      }
      case Fx.Rain: case Fx.Rocks:
        for (let i = 0; i < n; i++) {
          const st = i * (0.5 / n), q = Mathf.Clamp01((p - st) / 0.35);
          if (q <= 0 || q >= 1) continue;
          const spread = fx.Kind === Fx.Rain ? 140 : 70;
          const x = b.x + (Hash(i) - 0.5) * spread * s - (fx.Kind === Fx.Rain ? (1 - q) * 60 : 0);
          const y = Mathf.Lerp(b.y - 260, b.y + (Hash(i + 3) - 0.5) * 40, q);
          const r = (fx.Kind === Fx.Rocks ? 18 : 7) * s * (0.7 + Hash(i + 7) * 0.6);
          if (fx.Kind === Fx.Rocks) { this.Fill(new Rect(x - r, y - r, r * 2, r * 2), ca); this.Fill(new Rect(x - r * 0.5, y - r, r, r * 0.6), cb); }
          else { this.Dot(V(x, y), r * 1.6, A(ca, 0.9)); if (fx.Size > 1) this.Line(V(x, y), V(x + 25, y - 45), r, A(cb, 0.5)); }
        }
        if (fx.Kind === Fx.Rain) flash(ca, Bump(p, 0, 1) * 0.18);
        this.Star(b, 30 * s * hitA, A(W, hitA));
        break;
      case Fx.Burst: {
        const q = Mathf.Clamp01((p - 0.15) / 0.6), al = Bump(p, 0.1, 1);
        this.Ring(b, 20 + 90 * s * q, A(ca, al)); this.Ring(b, 10 + 60 * s * q, A(cb, al));
        for (let i = 0; i < n; i++) { const ang = (i * Math.PI * 2) / n; this.Dot(b.add(V(Math.cos(ang), Math.sin(ang)).mul(95 * s * q)), 14 * s * (1 - q * 0.5), A(i % 2 === 0 ? ca : cb, al)); }
        this.Dot(b, 45 * s * al, A(cb, al * 0.8));
        if (fx.Big) flash(ca, al * 0.25);
        break;
      }
      case Fx.Wave: {
        const x = Mathf.Lerp(fp ? -200 : vw + 200, fp ? vw + 200 : -200, p), w = 260, band = new Rect(fp ? x - w : x, 120, w, 280);
        this.Fill(band, A(ca, 0.6));
        for (let i = 0; i < 12; i++) this.Dot(V((fp ? band.xMax : band.x) + (Hash(i) - 0.5) * 30, 120 + i * 24), 14, A(cb, 0.9));
        flash(ca, Bump(p, 0, 1) * 0.15);
        break;
      }
      case Fx.Quake:
        for (let i = 0; i < n; i++) {
          const st = i * (0.6 / n), q = Mathf.Clamp01((p - st) / 0.35);
          if (q <= 0 || q >= 1) continue;
          const g = V(b.x + (Hash(i) - 0.5) * 220, b.y + this.sizeEDraw * 0.35);
          this.Dot(g.add(V(0, -Math.sin(q * Math.PI) * 60)), 18 * (1 - q * 0.4), A(i % 2 === 0 ? ca : cb, 0.9));
        }
        flash(ca, Bump(p, 0, 1) * 0.15);
        break;
      case Fx.Gust: case Fx.Spin:
        for (let i = 0; i < n; i++) {
          const ang = (i * Math.PI * 2) / n + fxT * (fx.Kind === Fx.Spin ? 9 : 7), rad = (fx.Kind === Fx.Spin ? 45 : 25 + 55 * p) * s;
          const pt = b.add(V(Math.cos(ang), Math.sin(ang) * 0.6).mul(rad)).add(V(0, fx.Kind === Fx.Gust ? -30 * p : 0)), al = Bump(p, 0, 1) * 1.3;
          if (fx.Kind === Fx.Spin) {
            const v = V(Math.cos(ang * 2), Math.sin(ang * 2)).mul(14 * s), w2 = V(-v.y, v.x);
            this.Line(pt.sub(v), pt.add(v), 6, A(ca, al)); this.Line(pt.sub(w2), pt.add(w2), 6, A(ca, al)); this.Dot(pt, 6, A(cb, al));
          } else this.Dot(pt, 9 * s, A(i % 2 === 0 ? ca : cb, al));
        }
        break;
      case Fx.Cloud:
        for (let i = 0; i < n; i++) {
          const st = i * (0.4 / n), q = Mathf.Clamp01((p - st) / 0.6);
          if (q <= 0) continue;
          this.Dot(b.add(V((Hash(i) - 0.5) * 120, (Hash(i + 5) - 0.5) * 90).mul(s)), (20 + 25 * q) * s, A(i % 2 === 0 ? ca : cb, Bump(q, 0, 1) * 0.75));
        }
        if (fx.Big) flash(ca, Bump(p, 0, 1) * 0.2);
        break;
      case Fx.Psychic:
        for (let i = 0; i < n; i++) {
          const st = i * (0.5 / n), q = Mathf.Clamp01((p - st) / 0.45);
          if (q <= 0 || q >= 1) continue;
          this.Ring(Vector2.Lerp(a, b, q), (14 + 26 * q) * s, A(i % 2 === 0 ? ca : cb, 1 - q * 0.3));
        }
        this.Ring(b, 40 * s + 20 * Math.sin(fxT * 20), A(ca, Bump(p, 0.4, 1)));
        if (fx.Big) flash(ca, Bump(p, 0.2, 1) * 0.25);
        break;
      case Fx.Shadow:
        this.Fill(new Rect(0, 0, vw, 400), new Color(0.05, 0, 0.12, Bump(p, 0, 1) * 0.55));
        for (let i = 0; i < n; i++) {
          const st = i * 0.15, q = Mathf.Clamp01((p - st) / 0.55);
          if (q <= 0 || q >= 1) continue;
          const pt = Vector2.Lerp(a, b, q).add(V(0, Math.sin(q * 12) * 12));
          this.Dot(pt, 34 * s, A(ca, 0.9)); this.Dot(pt, 16 * s, A(cb, 0.9));
        }
        this.Dot(b, 55 * s * hitA, A(cb, hitA * 0.6));
        break;
      case Fx.Sparkle:
        for (let i = 0; i < n; i++) {
          const st = i * (0.5 / n), al = Bump(p, st, Math.min(1, st + 0.4));
          this.Star(b.add(V((Hash(i) - 0.5) * 150, (Hash(i + 4) - 0.5) * 120).mul(s)), 16 * s * al, A(i % 2 === 0 ? ca : cb, al * 1.3));
        }
        if (fx.Big) flash(ca, Bump(p, 0.3, 0.8) * 0.25);
        break;
      case Fx.Dig: {
        const up = Bump(p, 0.45, 0.9);
        for (let i = 0; i < n; i++) { const ang = Math.PI * (1 + Hash(i)), g = b.add(V(0, 45 * s)); this.Dot(g.add(V(Math.cos(ang), Math.sin(ang)).mul(80 * up * s)), 14 * s, A(i % 2 === 0 ? ca : cb, up)); }
        this.Star(b, 34 * s * up, A(W, up));
        break;
      }
      case Fx.Dive: {
        const al = Bump(p, 0.5, 0.9);
        if (p > 0.45 && p < 0.62) this.Line(b.add(V(0, -300)), b, 20 * s, A(cb, 0.7));
        this.Star(b, 44 * s * al, A(W, al * 1.3));
        break;
      }
      case Fx.Buff: {
        const al = Bump(p, 0, 1);
        this.Dot(a, 70 * s * al, A(ca, 0.35 * al));
        for (let i = 0; i < 10; i++) { const q = Mathf.Repeat(p * 1.6 + Hash(i), 1); this.Star(a.add(V((Hash(i + 3) - 0.5) * 110 * s, 50 - q * 130)), 9 * s * (1 - q), A(i % 2 === 0 ? ca : cb, al * 1.2)); }
        break;
      }
      case Fx.Ambush: {
        this.Fill(new Rect(0, 0, vw, 400), new Color(0, 0, 0, Bump(p, 0.1, 0.9) * 0.45));
        const q = Mathf.Clamp01((p - 0.35) / 0.2), al = Bump(p, 0.35, 0.95) * 1.3, from = b.add(V(55, -55).mul(s)), to = b.add(V(-55, 55).mul(s));
        this.Line(from, Vector2.Lerp(from, to, q), 9, A(cb, al));
        this.Star(b, 30 * s * al, A(W, al));
        break;
      }
    }
  },

  // ---------------- catching (GameManager.Catch.cs) ----------------
  *CatchStep(ph, dur) {
    if (!this.BattleAnimsOn) dur *= 0.5;
    this.catchPhase = ph; this.catchT = 0; this.catchDur = dur;
    while (this.catchT < dur) yield null;
  },
  DrawRotated(r, tex, deg, pivot, col) {
    const m = GUI.matrix, old = GUI.color;
    GUI.color = col;
    GUI.matrix = m.mul(Matrix4x4.TRS(new Vector3(pivot.x, pivot.y, 0), Quaternion.Euler(0, 0, deg), Vector3.one)).mul(Matrix4x4.TRS(new Vector3(-pivot.x, -pivot.y, 0), Quaternion.identity, Vector3.one));
    GUI.DrawTexture(r, tex);
    GUI.matrix = m; GUI.color = old;
  },
  DrawOrbAt(c, size, deg, col, pivot) { this.DrawRotated(new Rect(c.x - size / 2, c.y - size / 2, size, size), this.OrbTex(this.thrownOrb), deg, pivot, col); },
  DrawShadow(ground, os) { const old = GUI.color; GUI.color = new Color(0, 0, 0, 0.22); GUI.DrawTexture(new Rect(ground.x - os * 0.42, ground.y + os * 0.38, os * 0.84, os * 0.22), softDotTex); GUI.color = old; },
  DrawCatch(foeRect, foeTex, ox, sizeE, vw) {
    EnsureFxTextures();
    const p = Mathf.Clamp01(this.catchT / this.catchDur), os = 56;
    const from = V(ox + 170, 420), hover = V(ox + 710, Math.max(60, 250 - sizeE * 0.8 - 10)), ground = V(ox + 710, 250 - os / 2 + 2);
    const foeC = foeRect.center, red = new Color(1, 0.35, 0.35, 1), W = Color.white;
    switch (this.catchPhase) {
      case CatchPhase.Throw: {
        this.DrawMon(foeRect, foeTex, true, 256, vw);
        const c = Vector2.Lerp(from, hover, p).add(V(0, -200 * Math.sin(p * Math.PI)));
        this.DrawOrbAt(c, os * (0.75 + 0.25 * p), p * 900, W, c);
        break;
      }
      case CatchPhase.Absorb: {
        const k = Smooth(p), c = Vector2.Lerp(foeC, hover, k), w = foeRect.width * (1 - k), h = foeRect.height * (1 - k);
        if (w > 2) {
          const old = GUI.color;
          GUI.color = Color.Lerp(new Color(1, 0.6, 0.6, 1), red, k);
          GUI.DrawTexture(new Rect(c.x - w / 2, c.y - h / 2, w, h), foeTex);
          GUI.color = A(W, 0.55 * (1 - k));
          GUI.DrawTexture(new Rect(c.x - w / 2, c.y - h / 2, w, h), foeTex);
          GUI.color = old;
        }
        this.Line(hover, foeC, 14 * (1 - k) + 2, A(new Color(1, 0.55, 0.55, 1), 0.75 * (1 - k * 0.6)));
        this.DrawOrbAt(hover.add(V(0, Math.sin(p * Math.PI * 2) * 3)), os, 0, W, hover);
        this.Dot(hover.add(V(0, -os * 0.35)), 26 + 14 * Math.sin(p * Math.PI), A(W, 0.85 * (1 - p * 0.5)));
        this.Ring(hover, os * 0.6 + 50 * p, A(new Color(1, 0.6, 0.6, 1), 1 - p));
        break;
      }
      case CatchPhase.Drop: {
        let y;
        if (p < 0.45) { const q = p / 0.45; y = Mathf.Lerp(hover.y, ground.y, q * q); }
        else if (p < 0.72) y = ground.y - 34 * Math.sin(((p - 0.45) / 0.27) * Math.PI);
        else if (p < 0.9) y = ground.y - 12 * Math.sin(((p - 0.72) / 0.18) * Math.PI);
        else y = ground.y;
        this.DrawShadow(ground, os);
        this.DrawOrbAt(V(ground.x, y), os, 0, W, ground);
        break;
      }
      case CatchPhase.Rest: this.DrawShadow(ground, os); this.DrawOrbAt(ground, os, 0, W, ground); break;
      case CatchPhase.Wobble: {
        const u = Mathf.Clamp01(this.catchT / 0.55), ang = u < 1 ? 26 * Math.sin(u * Math.PI * 2) * (1 - 0.35 * u) : 0;
        this.DrawShadow(ground, os);
        this.DrawOrbAt(ground.add(V(-ang * 0.4, 0)), os, ang, W, V(ground.x, ground.y + os / 2));
        break;
      }
      case CatchPhase.Click: case CatchPhase.Caught: {
        const clicked = this.catchPhase === CatchPhase.Caught || p > 0.08;
        this.DrawShadow(ground, os);
        this.DrawOrbAt(ground, os, 0, clicked ? new Color(0.62, 0.62, 0.68, 1) : W, ground);
        if (this.catchPhase === CatchPhase.Click && p > 0.08) {
          const q = (p - 0.08) / 0.92, top = ground.add(V(0, -os * 0.35));
          for (const dd of [V(-1, -1.1), V(0, -1.45), V(1, -1.1)]) this.Star(top.add(dd.mul(62 * Smooth(q * 1.4))), 12 * (1 - q * 0.5), A(new Color(1, 0.95, 0.55, 1), 1 - q));
        }
        break;
      }
      case CatchPhase.Burst: {
        const k = Smooth(p);
        this.Ring(ground, os * 0.5 + 90 * p, A(W, 1 - p));
        this.Dot(ground, 40 * (1 - p) + 10, A(W, 1 - p));
        if (p < 0.3) this.DrawOrbAt(ground.add(V(0, (-20 * p) / 0.3)), os, 0, A(W, 1 - p / 0.3), ground);
        const c = Vector2.Lerp(ground, foeC, k), w = foeRect.width * k, h = foeRect.height * k, old = GUI.color;
        GUI.color = Color.Lerp(red, W, k);
        GUI.DrawTexture(new Rect(c.x - w / 2, c.y - h / 2, w, h), foeTex);
        GUI.color = old;
        break;
      }
    }
  },
  DrawSparkles(c, size, t) {
    EnsureFxTextures();
    for (let i = 0; i < 8; i++) {
      const ti = t - i * 0.09;
      if (ti < 0 || ti > 0.55) continue;
      const ang = i * 2.39996, at = c.add(V(Math.cos(ang), Math.sin(ang)).mul(size * 0.3 + ti * 70));
      this.Star(at, 9 + 7 * Math.sin((ti / 0.55) * Math.PI), A(i % 2 === 0 ? new Color(1, 0.92, 0.45, 1) : Color.white, 1 - ti / 0.55));
    }
  },
});
Object.defineProperty(GameManager.prototype, "FxP", { get() { return !this.fx ? 0 : Mathf.Clamp01(this.fxT / this.fxDur); } });
Object.defineProperty(GameManager.prototype, "BattleAnimsOn", { get() { return !this.save || this.save.battleAnims === 0; } });

export { GameManager };
