// Port of SpriteFactory.cs: all the pixel art drawn in code (MonCubs, orbs, small effects).
// Map tiles, buildings and people are in SpriteFactory.Overworld.js; the region map in SpriteFactory.RegionMap.js.
import { Mathf, Color, Color32, Vector2, Rect, Texture2D, Sprite, FilterMode, toColor32, toColor } from "./engine.js";
import { Dex } from "./GameData.js";

const T = (v) => Math.trunc(v);   // C#'s (int) cast

// Pixel canvas, row 0 at the bottom (like Unity textures). Colours can be Color or Color32.
import { designCreature } from "./SpriteFactory.Design.js";
export class Canvas {
  constructor(w, h) { this.W = w; this.Ht = h; this.Px = new Uint8ClampedArray(w * h * 4); }

  Set(x, y, c) {
    x = T(x); y = T(y);
    if (x < 0 || y < 0 || x >= this.W || y >= this.Ht) return;
    c = toColor32(c);
    const i = (y * this.W + x) * 4, P = this.Px;
    if (c.a === 255 || P[i + 3] === 0) { P[i] = c.r; P[i + 1] = c.g; P[i + 2] = c.b; P[i + 3] = c.a; return; }
    const t = c.a / 255;   // Color32.Lerp(existing, opaque c, t), truncating like Unity
    P[i] = T(P[i] + (c.r - P[i]) * t); P[i + 1] = T(P[i + 1] + (c.g - P[i + 1]) * t); P[i + 2] = T(P[i + 2] + (c.b - P[i + 2]) * t); P[i + 3] = T(P[i + 3] + (255 - P[i + 3]) * t);
  }
  Get(x, y) {
    x = T(x); y = T(y);
    if (x < 0 || y < 0 || x >= this.W || y >= this.Ht) return new Color32(0, 0, 0, 0);
    const i = (y * this.W + x) * 4, P = this.Px;
    return new Color32(P[i], P[i + 1], P[i + 2], P[i + 3]);
  }
  SetIf(x, y, c, match) { const p = this.Get(x, y); match = toColor32(match); if (p.a > 0 && p.r === match.r && p.g === match.g && p.b === match.b) this.Set(x, y, c); }
  Rect(x0, y0, x1, y1, c) { c = toColor32(c); for (let y = T(y0); y <= y1; y++) for (let x = T(x0); x <= x1; x++) this.Set(x, y, c); }
  Ellipse(cx, cy, rx, ry, c) {
    c = toColor32(c);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.Set(x, y, c); }
  }
  EllipseIf(cx, cy, rx, ry, c, match) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.SetIf(x, y, c, match); }
  }
  Ring(cx, cy, rx, ry, c) { for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; this.Set(Mathf.RoundToInt(cx + Math.cos(a) * rx), Mathf.RoundToInt(cy + Math.sin(a) * ry), c); } }
  // Tri(a, b, c, col) with Vector2s, or Tri(ax, ay, bx, by, cx, cy, col)
  Tri(...args) {
    let ax, ay, bx, by, cx, cy, col;
    if (args.length === 4) { [ax, ay] = [args[0].x, args[0].y]; [bx, by] = [args[1].x, args[1].y]; [cx, cy] = [args[2].x, args[2].y]; col = args[3]; }
    else [ax, ay, bx, by, cx, cy, col] = args;
    col = toColor32(col);
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx)), minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const side = (px, py, x1, y1, x2, y2) => (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const d1 = side(px, py, ax, ay, bx, by), d2 = side(px, py, bx, by, cx, cy), d3 = side(px, py, cx, cy, ax, ay);
        const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(neg && pos)) this.Set(x, y, col);
      }
  }
  Line(x0, y0, x1, y1, c) {
    x0 = T(x0); y0 = T(y0); x1 = T(x1); y1 = T(y1); c = toColor32(c);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 10000; guard++) {
      this.Set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  Outline(c) {
    c = toColor32(c);
    const src = this.Px.slice(), W = this.W, H = this.Ht;
    const A = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 100;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (src[i + 3] > 0) continue;
        if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1)) { this.Px[i] = c.r; this.Px[i + 1] = c.g; this.Px[i + 2] = c.b; this.Px[i + 3] = c.a; }
      }
  }
  MirrorX() {
    const src = this.Px.slice(), W = this.W;
    for (let y = 0; y < this.Ht; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) this.Px[(y * W + x) * 4 + k] = src[(y * W + (W - 1 - x)) * 4 + k];
  }
  ToTexture() { const t = new Texture2D(this.W, this.Ht); t.filterMode = FilterMode.Point; t.SetPixels32(this.Px); t.Apply(); return t; }
}

export const H = (hex) => toColor32(Dex.Hex(hex));
export const Mix = (a, b, t) => toColor32(Color.Lerp(toColor(a), toColor(b), t));
export const Alpha = (c, a) => { c = toColor32(c); return new Color32(c.r, c.g, c.b, a); };

export const SpriteFactory = {
  Tile: 16,
  MapFrames: 4,
  Canvas, H, Mix, Alpha,

  // a soft oval of light for people to stand on in the intro
  Spotlight() {
    const cv = new Canvas(64, 16);
    cv.Ellipse(32, 8, 31, 7.5, new Color32(255, 255, 255, 40));
    cv.Ellipse(32, 8, 26, 6, new Color32(255, 255, 255, 70));
    cv.Ellipse(32, 8, 19, 4.4, new Color32(255, 255, 255, 110));
    return cv.ToTexture();
  },
  // a black shape of a MonCub with a glowing outline (the legendary on the title screen)
  Silhouette(src, fill, edge) {
    const P = 3, w = src.width, h = src.height, px = src.GetPixels32();
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[y * w + x].a > 40;
    const cv = new Canvas(w + 2 * P, h + 2 * P);
    for (let y = 0; y < h + 2 * P; y++)
      for (let x = 0; x < w + 2 * P; x++) {
        const sx = x - P, sy = y - P;
        if (solid(sx, sy)) {   // the inked lines (eyes, limbs) show faintly inside the dark shape
          const c = px[sy * w + sx];
          cv.Set(x, y, c.r + c.g + c.b < 150 ? new Color(fill.r + (edge.r - fill.r) * 0.45, fill.g + (edge.g - fill.g) * 0.45, fill.b + (edge.b - fill.b) * 0.45, 1) : fill);
          continue;
        }
        let best = 99;
        for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) if (solid(sx + dx, sy + dy)) best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
        if (best <= P) cv.Set(x, y, new Color(edge.r, edge.g, edge.b, best === 1 ? 1 : best === 2 ? 0.45 : 0.16));
      }
    return cv.ToTexture();
  },
  // a small amethyst gem for the logo
  Gem() {
    const cv = new Canvas(10, 12);
    const d = H("#4A1F7A"), m = H("#8E5BD9"), l = H("#C9A6FF"), w = H("#FFFFFF");
    cv.Tri(1, 7, 9, 7, 5, 0, m); cv.Tri(5, 7, 9, 7, 5, 0, d);
    cv.Rect(1, 7, 8, 9, l); cv.Rect(3, 10, 6, 11, l); cv.Rect(1, 10, 2, 10, m); cv.Rect(7, 10, 8, 10, m);
    cv.Set(3, 9, w); cv.Set(4, 10, w);
    cv.Outline(H("#1B0A33"));
    return cv.ToTexture();
  },
  Solid(c) { const t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply(); return t; },
  ToSprite(tex, pivot) { return Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), pivot, SpriteFactory.Tile); },

  Exclaim() {
    const cv = new Canvas(10, 12);
    cv.Rect(1, 2, 8, 11, H("#FFFFFF")); cv.Tri(3, 2, 6, 2, 3, 0, H("#FFFFFF"));
    cv.Rect(4, 6, 5, 10, H("#E53935")); cv.Rect(4, 3, 5, 4, H("#E53935"));
    cv.Outline(H("#222222"));
    return cv.ToTexture();
  },
  Leaf(c) { const cv = new Canvas(3, 3); cv.Set(1, 0, c); cv.Set(0, 1, c); cv.Set(1, 1, c); cv.Set(2, 2, c); return cv.ToTexture(); },
  Butterfly(c, frame) {
    const cv = new Canvas(7, 5);
    cv.Rect(3, 0, 3, 4, H("#222222"));
    if (frame === 0) { cv.Rect(0, 1, 2, 4, c); cv.Rect(4, 1, 6, 4, c); } else { cv.Rect(1, 1, 2, 3, c); cv.Rect(4, 1, 5, 3, c); }
    return cv.ToTexture();
  },
  ItemBall() {
    const cv = new Canvas(16, 16);
    cv.Ellipse(8, 5, 5, 4.5, H("#B07A45")); cv.Ellipse(8, 5, 3.5, 3, H("#C99560"));
    cv.Tri(5, 8, 11, 8, 8, 11, H("#B07A45")); cv.Rect(6, 8, 10, 9, H("#6B4423"));
    cv.Tri(8, 11, 5, 13, 7, 10, H("#C99560")); cv.Tri(8, 11, 11, 13, 9, 10, H("#C99560"));
    cv.Outline(H("#3E2A18"));
    cv.Set(12, 12, H("#FFFFFF")); cv.Set(13, 13, H("#FFF59D")); cv.Set(11, 13, H("#FFF59D")); cv.Set(12, 14, H("#FFF59D"));
    for (let x = 4; x <= 11; x++) if (cv.Get(x, 0).a === 0) cv.Set(x, 0, new Color32(0, 0, 0, 60));
    return cv.ToTexture();
  },
  // a MonCub Egg: cream with soft green spots
  Egg() {
    const cv = new Canvas(16, 18);
    cv.Ellipse(8, 8, 6, 7.5, H("#FFF8E1"));
    cv.Ellipse(6.5, 10.5, 2.4, 2.6, H("#FFFDF5"));
    cv.Ellipse(10, 5, 1.8, 1.5, H("#9CCC65")); cv.Ellipse(5, 6, 1.4, 1.2, H("#9CCC65")); cv.Ellipse(9, 12.5, 1.3, 1.1, H("#9CCC65"));
    cv.Ellipse(8, 2.5, 4, 1.4, H("#EADFC4"));
    cv.Outline(H("#5D4A2E"));
    return cv.ToTexture();
  },
  Surfboard() {
    const cv = new Canvas(16, 16);
    cv.Ellipse(8, 5, 7.5, 3.2, H("#FFB300")); cv.Ellipse(8, 5, 6, 2, H("#FFD54F")); cv.Rect(2, 5, 13, 5, H("#E65100"));
    cv.Outline(H("#3E2A18"));
    return cv.ToTexture();
  },
  Bobber() {
    const cv = new Canvas(8, 8);
    cv.Ellipse(4, 3, 2.5, 2.5, H("#FFEB3B")); cv.Rect(2, 3, 6, 5, H("#E53935")); cv.Rect(4, 6, 4, 7, H("#333333"));
    cv.Outline(H("#222222"));
    return cv.ToTexture();
  },
  Dot(c, size) { const cv = new Canvas(size, size); cv.Rect(0, 0, size - 1, size - 1, c); return cv.ToTexture(); },

  // A glassy orb with a silver ring around it, like a tiny planet. Colour = how well it catches.
  Orb(main, light, style) {
    if (main === undefined) return SpriteFactory.Orb(Dex.Hex("#3D8BFF"), Dex.Hex("#BFE0FF"), "");
    const cv = new Canvas(16, 16);
    const m = toColor32(main), dark = Mix(main, Color.black, 0.35), lt = toColor32(light), ring = H("#D9DEE6"), ringD = H("#9AA3B0");
    for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; if (Math.sin(t) > 0) cv.Set(Mathf.RoundToInt(8 + Math.cos(t) * 7.5), Mathf.RoundToInt(7 + Math.sin(t) * 2.2), ringD); }
    cv.Ellipse(8, 8, 6.5, 6.5, dark);
    cv.Ellipse(7.3, 8.7, 5.4, 5.4, m);
    switch (style) {
      case "net": for (let k = 3; k <= 13; k += 3) { for (let y = 0; y < 16; y++) cv.SetIf(k, y, lt, m); for (let x = 0; x < 16; x++) cv.SetIf(x, k, lt, m); } break;
      case "stars": cv.Set(9, 10, lt); cv.Set(6, 6, lt); cv.Set(10, 6, H("#FFFFFF")); cv.Set(5, 9, lt); break;
      case "ticks": cv.Set(8, 13, lt); cv.Set(8, 3, lt); cv.Set(3, 8, lt); cv.Set(13, 8, lt); cv.Line(8, 8, 8, 11, lt); cv.Line(8, 8, 10, 8, lt); break;
      case "streak": cv.Line(3, 6, 7, 6, lt); cv.Line(4, 9, 9, 9, lt); break;
      case "leaf": cv.Ellipse(9, 7, 2.5, 1.5, lt); cv.Line(7, 6, 11, 8, Mix(light, Color.black, 0.3)); break;
      case "ring2": cv.Ring(8, 8, 3, 3, lt); break;
      case "cross": cv.Rect(7, 5, 8, 10, H("#FFFFFF")); cv.Rect(5, 7, 10, 8, H("#FFFFFF")); break;
    }
    cv.Ellipse(5.5, 10.5, 1.8, 1.3, lt);
    cv.Set(5, 11, H("#FFFFFF"));
    for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; if (Math.sin(t) <= 0) cv.Set(Mathf.RoundToInt(8 + Math.cos(t) * 7.5), Mathf.RoundToInt(7 + Math.sin(t) * 2.2), ring); }
    cv.Outline(H("#1E1A24"));
    if (style === "sparkle") { cv.Set(14, 14, H("#FFFFFF")); cv.Set(13, 15, H("#FFF59D")); cv.Set(15, 13, H("#FFF59D")); cv.Set(1, 2, H("#FFFFFF")); cv.Set(2, 1, H("#FFF59D")); }
    return cv.ToTexture();
  },

  // A shiny's colours: hue turned by a species-set amount; outlines, eyes and shine stay.
  Shiny(src, speciesId) {
    const d = src.data.slice();
    const h1 = Mathf.Repeat(Math.sin(speciesId * 91.7 + 12.3) * 4375.85, 1);
    const shift = 0.18 + h1 * 0.64, tint = Mathf.Repeat(h1 * 7.31 + 0.13, 1);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      let [h, s, v] = rgbToHsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
      if (v < 0.2 || (s < 0.08 && v > 0.93)) continue;
      if (s < 0.12) { h = tint; s = 0.28; } else { h = Mathf.Repeat(h + shift, 1); s = Math.min(1, s * 1.08); }
      const [r, g, b] = hsvToRgb(h, s, v);
      d[i] = T(r * 255); d[i + 1] = T(g * 255); d[i + 2] = T(b * 255);
    }
    const t = new Texture2D(src.width, src.height); t.filterMode = FilterMode.Point; t.SetPixels32(d); t.Apply();
    return t;
  },

  // =============================== MONCUBS ===============================
  Creature(s, back) {
    const cv = new Canvas(48, 48);
    if (s.Design) designCreature(cv, s, back); else if (s.Feature) legacyCreature(cv, s, back); else partsCreature(cv, s, back);
    cv.Outline(H("#1E181E"));
    if (back) cv.MirrorX();
    return cv.ToTexture();
  },
};

function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const v = mx, s = mx <= 0 ? 0 : d / mx;
  if (d <= 0) return [0, s, v];
  let h;
  if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  return [h / 6, s, v];
}
function hsvToRgb(h, s, v) {
  let f = h * 6; const i = Math.floor(f) % 6; f -= Math.floor(f);
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  switch (i) { case 0: return [v, t, p]; case 1: return [q, v, p]; case 2: return [p, v, t]; case 3: return [p, q, v]; case 4: return [t, p, v]; default: return [v, p, q]; }
}

const V = (x, y) => new Vector2(x, y);

// ---------- the original 8 keep their hand-made look ----------
function legacyCreature(cv, s, back) {
  const main = s.Main, acc = s.Accent, mainC = toColor32(main), accC = toColor32(acc);
  const dark = Mix(main, Color.black, 0.35), light = Mix(main, Color.white, 0.45), white = H("#FFFFFF"), black = H("#1A1A1A");
  const f = s.Feature;
  if (f === "flame") {
    cv.Ellipse(39, 22, 5, 8, H("#E53935")); cv.Tri(V(35, 26), V(43, 26), V(41, 37), H("#E53935")); cv.Ellipse(39, 21, 3, 5, accC);
    cv.Tri(V(13, 24), V(20, 29), V(13, 35), mainC); cv.Tri(V(35, 24), V(28, 29), V(35, 35), mainC);
  } else if (f === "ears") {
    cv.Ellipse(18, 36, 3, 9, mainC); cv.Ellipse(30, 36, 3, 9, mainC); cv.Ellipse(18, 37, 1.5, 6, accC); cv.Ellipse(30, 37, 1.5, 6, accC); cv.Ellipse(38, 12, 4, 4, light);
  } else if (f === "fin") {
    cv.Tri(V(11, 18), V(2, 27), V(2, 9), accC); cv.Tri(V(18, 27), V(30, 27), V(26, 40), accC);
  } else if (f === "antenna") {
    cv.Line(20, 28, 15, 38, dark); cv.Line(28, 28, 33, 38, dark); cv.Ellipse(15, 38, 2, 2, accC); cv.Ellipse(33, 38, 2, 2, accC);
  }
  const snail = f === "shell";
  const bx = 24, by = snail ? 12 : 18, rx = snail ? 17 : 14, ry = snail ? 8 : 12;
  cv.Ellipse(bx, by, rx, ry, mainC);
  cv.Ellipse(16, 5, 4, 2.5, dark); cv.Ellipse(32, 5, 4, 2.5, dark);
  if (f === "drop") { cv.Tri(V(14, 24), V(34, 24), V(24, 42), mainC); cv.Ellipse(19, 31, 1.5, 3, white); }
  else if (f === "leaf") { cv.Line(24, 29, 24, 35, H("#2E7D32")); cv.Ellipse(29, 37, 6, 3, accC); cv.Ellipse(19, 35, 4, 2, accC); cv.Line(24, 36, 33, 38, H("#2E7D32")); }
  else if (f === "rock") { cv.Tri(V(18, 28), V(31, 28), V(25, 36), accC); cv.Line(13, 14, 17, 20, dark); cv.Line(31, 24, 35, 18, dark); cv.Ellipse(33, 11, 2, 1.5, accC); }
  else if (f === "antenna") { cv.Ellipse(15, 15, 2, 2, black); cv.Ellipse(33, 15, 2, 2, black); cv.Ellipse(24, 9, 2, 1.5, black); }
  else if (f === "fin") { cv.Tri(V(26, 13), V(35, 9), V(33, 16), accC); }
  else if (snail) {
    cv.Ellipse(31, 22, 11, 11, accC); cv.Ellipse(31, 22, 7, 7, Mix(acc, Color.black, 0.3)); cv.Ellipse(31, 22, 5, 5, accC); cv.Ellipse(32, 22, 2, 2, Mix(acc, Color.black, 0.3));
    cv.Ellipse(11, 16, 7, 7, mainC);
  }
  if (!back) {
    if (snail) { cv.Line(9, 21, 8, 29, dark); cv.Line(14, 21, 15, 29, dark); eye(cv, 8, 30, "normal"); eye(cv, 15, 30, "normal"); cv.Set(10, 13, dark); cv.Set(11, 12, dark); cv.Set(12, 13, dark); }
    else { cv.Ellipse(24, 12, 8, 5, light); eye(cv, 18, 22, "normal"); eye(cv, 30, 22, "normal"); smile(cv, 24, 15, dark); }
  } else if (!snail) cv.Ellipse(24, 24, 6, 2, Mix(main, Color.black, 0.15));
  cv.Ellipse(snail ? 14 : 19, snail ? 19 : 26, 3, 1.5, light);
}

// ---------- part-based MonCubs ----------
function makePlan(body) {
  const P = (o) => Object.assign({ bcx: 0, bcy: 0, brx: 0, bry: 0, hx: 0, hy: 0, hr: 0, headSeparate: false, eyeL: 0, eyeR: 0, eyeY: 0, mouthX: 0, mouthY: 0, top: 0, tx: 0, ty: 0, wlx: 0, wrx: 0, wy: 0 }, o);
  switch (body) {
    case "tall": return P({ bcx: 24, bcy: 15, brx: 10, bry: 12, headSeparate: true, hx: 24, hy: 30, hr: 9, eyeL: 20, eyeR: 28, eyeY: 31, mouthX: 24, mouthY: 26, top: 38, tx: 32, ty: 9, wlx: 14, wrx: 34, wy: 20 });
    case "wide": return P({ bcx: 24, bcy: 13, brx: 18, bry: 9, hx: 24, hy: 13, hr: 9, eyeL: 16, eyeR: 32, eyeY: 16, mouthX: 24, mouthY: 10, top: 21, tx: 41, ty: 10, wlx: 9, wrx: 39, wy: 17 });
    case "pear": return P({ bcx: 24, bcy: 12, brx: 14, bry: 10, headSeparate: true, hx: 24, hy: 26, hr: 9, eyeL: 20, eyeR: 28, eyeY: 27, mouthX: 24, mouthY: 22, top: 34, tx: 37, ty: 9, wlx: 12, wrx: 36, wy: 16 });
    case "quad": return P({ bcx: 28, bcy: 15, brx: 14, bry: 7, headSeparate: true, hx: 13, hy: 23, hr: 8, eyeL: 10, eyeR: 16, eyeY: 24, mouthX: 12, mouthY: 19, top: 30, tx: 40, ty: 17, wlx: 24, wrx: 33, wy: 20 });
    case "bird": return P({ bcx: 24, bcy: 15, brx: 12, bry: 10, headSeparate: true, hx: 24, hy: 27, hr: 8, eyeL: 21, eyeR: 27, eyeY: 28, mouthX: 24, mouthY: 24, top: 34, tx: 34, ty: 8, wlx: 11, wrx: 37, wy: 17 });
    case "serpent": return P({ bcx: 22, bcy: 13, brx: 7, bry: 6, headSeparate: true, hx: 33, hy: 28, hr: 8, eyeL: 30, eyeR: 37, eyeY: 29, mouthX: 34, mouthY: 24, top: 35, tx: 6, ty: 6, wlx: 22, wrx: 40, wy: 22 });
    case "blob": return P({ bcx: 24, bcy: 13, brx: 17, bry: 11, hx: 24, hy: 15, hr: 11, eyeL: 18, eyeR: 30, eyeY: 18, mouthX: 24, mouthY: 12, top: 29, tx: 40, ty: 9, wlx: 8, wrx: 40, wy: 18 });
    default: return P({ bcx: 24, bcy: 17, brx: 14, bry: 12, hx: 24, hy: 18, hr: 12, eyeL: 18, eyeR: 30, eyeY: 21, mouthX: 24, mouthY: 14, top: 29, tx: 37, ty: 13, wlx: 10, wrx: 38, wy: 21 });
  }
}

function partsCreature(cv, s, back) {
  const p = makePlan(s.Body);
  const main = s.Main, acc = s.Accent, mainC = toColor32(main), accC = toColor32(acc);
  const dark = Mix(main, Color.black, 0.35), light = Mix(main, Color.white, 0.45), bone = H("#F2E8C9");
  const has = (x) => s.Parts.includes(x);
  for (const part of s.Parts) backPart(cv, part, p, mainC, accC, dark, light, bone);
  if (s.Body === "bird" && !has("wings_feather") && !has("wings_bat")) backPart(cv, "wings_feather", p, mainC, accC, dark, light, bone);
  if (s.Body === "quad") { for (const lx of [18, 23, 33, 38]) cv.Rect(lx - 1, 2, lx + 1, 10, dark); }
  else if (s.Body === "bird") { cv.Line(21, 2, 21, 7, H("#E08A2E")); cv.Line(27, 2, 27, 7, H("#E08A2E")); cv.Rect(19, 2, 23, 2, H("#E08A2E")); cv.Rect(25, 2, 29, 2, H("#E08A2E")); }
  else if (s.Body !== "serpent") { const fy = p.bcy - p.bry + 1; cv.Ellipse(p.bcx - 8, fy, 4, 2.5, dark); cv.Ellipse(p.bcx + 8, fy, 4, 2.5, dark); }
  if (s.Body === "serpent") { cv.Ellipse(8, 6, 5, 4, mainC); cv.Ellipse(14, 9, 6, 5, mainC); cv.Ellipse(22, 13, 7, 6, mainC); cv.Ellipse(28, 18, 7, 6, mainC); cv.Ellipse(31, 22, 6, 6, mainC); }
  else cv.Ellipse(p.bcx, p.bcy, p.brx, p.bry, mainC);
  if (s.Body === "blob") { cv.Ellipse(16, 20, 7, 6, mainC); cv.Ellipse(31, 21, 8, 7, mainC); }
  if (p.headSeparate) cv.Ellipse(p.hx, p.hy, p.hr, p.hr * 0.9, mainC);
  if (!back) {
    switch (s.Pattern) {
      case "belly": cv.EllipseIf(p.bcx, p.bcy - p.bry * 0.35, p.brx * 0.55, p.bry * 0.45, light, mainC); break;
      case "spots": cv.EllipseIf(p.bcx - p.brx * 0.5, p.bcy, 2.5, 2, accC, mainC); cv.EllipseIf(p.bcx + p.brx * 0.45, p.bcy + 2, 2, 2, accC, mainC); cv.EllipseIf(p.bcx, p.bcy - p.bry * 0.5, 2, 1.5, accC, mainC); break;
      case "stripes": for (let i = -1; i <= 1; i++) for (let y = 0; y < 48; y++) cv.SetIf(T(p.bcx + i * p.brx * 0.45), y, dark, mainC); break;
      case "mask_band": for (let x = 0; x < 48; x++) for (let y = T(p.eyeY) - 2; y <= T(p.eyeY) + 2; y++) cv.SetIf(x, y, dark, mainC); break;
    }
  } else {
    if (s.Pattern === "stripes") { for (let i = -1; i <= 1; i++) for (let y = 0; y < 48; y++) cv.SetIf(T(p.bcx + i * p.brx * 0.45), y, dark, mainC); }
    else cv.EllipseIf(p.hx, p.hy + 2, p.hr * 0.5, 2, Mix(main, Color.black, 0.15), mainC);
  }
  for (const part of s.Parts) frontPart(cv, part, p, mainC, accC, dark, light, bone, back);
  if (!back) { eye(cv, T(p.eyeL), T(p.eyeY), s.Eyes); eye(cv, T(p.eyeR), T(p.eyeY), s.Eyes); if (!has("beak")) smile(cv, T(p.mouthX), T(p.mouthY), dark); }
  cv.Ellipse(p.hx - p.hr * 0.45, p.hy + p.hr * 0.55, 2.5, 1.2, light);
}

function backPart(cv, part, p, main, acc, dark, light, bone) {
  const tx = p.tx, ty = p.ty, hx = p.hx, top = p.top;
  switch (part) {
    case "flame_tail": cv.Ellipse(tx + 3, ty + 5, 4, 7, H("#E53935")); cv.Tri(tx - 1, ty + 9, tx + 7, ty + 9, tx + 5, ty + 18, H("#E53935")); cv.Ellipse(tx + 3, ty + 4, 2.5, 4.5, H("#FFD34D")); break;
    case "leaf_tail": cv.Line(tx, ty, tx + 5, ty + 6, H("#2E7D32")); cv.Ellipse(tx + 7, ty + 9, 4, 6, acc); cv.Line(tx + 7, ty + 4, tx + 7, ty + 14, H("#2E7D32")); break;
    case "fluffy_tail": cv.Ellipse(tx + 3, ty + 3, 5, 5, light); cv.Ellipse(tx + 6, ty + 6, 3, 3, light); break;
    case "fish_tail": cv.Tri(tx, ty + 2, tx + 9, ty + 10, tx + 9, ty - 5, acc); break;
    case "zig_tail":
      for (let d = 0; d < 2; d++) { cv.Line(tx + d, ty, tx + 4 + d, ty + 5, acc); cv.Line(tx + 4 + d, ty + 5, tx + 1 + d, ty + 8, acc); cv.Line(tx + 1 + d, ty + 8, tx + 6 + d, ty + 14, acc); }
      break;
    case "wisp_tail": cv.Ellipse(tx, ty - 1, 5, 4, light); cv.Ellipse(tx + 5, ty - 4, 3.5, 3, light); cv.Ellipse(tx + 8, ty - 6, 2, 2, light); break;
    case "tail_curl": cv.Ellipse(tx + 5, ty + 5, 5, 5, main); cv.Ellipse(tx + 5, ty + 5, 2.5, 2.5, light); break;
    case "tail_feathers": cv.Tri(tx, ty, tx + 10, ty + 2, tx + 8, ty - 4, acc); cv.Tri(tx, ty, tx + 10, ty + 7, tx + 11, ty + 2, acc); cv.Tri(tx, ty, tx + 6, ty + 10, tx + 9, ty + 7, acc); break;
    case "wings_feather":
      for (const w of [-1, 1]) { const wx = w < 0 ? p.wlx : p.wrx; cv.Ellipse(wx + w * 2, p.wy + 3, 5, 9, acc); cv.Line(T(wx + w * 2), T(p.wy) - 4, T(wx + w * 2), T(p.wy) + 9, Mix(acc, Color.black, 0.25)); }
      break;
    case "wings_bat":
      for (const w of [-1, 1]) { const wx = w < 0 ? p.wlx : p.wrx; cv.Tri(wx, p.wy - 4, wx + w * 13, p.wy + 11, wx + w * 4, p.wy + 8, dark); cv.Tri(wx, p.wy - 4, wx + w * 13, p.wy + 11, wx + w * 12, p.wy - 2, dark); }
      break;
    case "wings_insect":
      for (const w of [-1, 1]) { const wx = w < 0 ? p.wlx : p.wrx; cv.Ellipse(wx + w * 4, p.wy + 7, 4, 8, Alpha(H("#E3F6FF"), 200)); cv.Ellipse(wx + w * 5, p.wy - 1, 3, 5, Alpha(H("#E3F6FF"), 200)); }
      break;
    case "wings_fairy":
      for (const w of [-1, 1]) { const wx = w < 0 ? p.wlx : p.wrx; cv.Ellipse(wx + w * 5, p.wy + 6, 5, 7, Alpha(acc, 220)); cv.Ellipse(wx + w * 4, p.wy - 2, 3, 3.5, Alpha(acc, 220)); }
      break;
    case "ears_long": cv.Ellipse(hx - 5, top + 5, 3, 8, main); cv.Ellipse(hx + 5, top + 5, 3, 8, main); cv.Ellipse(hx - 5, top + 6, 1.5, 5, acc); cv.Ellipse(hx + 5, top + 6, 1.5, 5, acc); break;
    case "ears_pointy":
      cv.Tri(hx - 9, top - 5, hx - 2, top - 3, hx - 7, top + 6, main); cv.Tri(hx + 9, top - 5, hx + 2, top - 3, hx + 7, top + 6, main);
      cv.Tri(hx - 7, top - 3, hx - 4, top - 3, hx - 6.5, top + 3, acc); cv.Tri(hx + 7, top - 3, hx + 4, top - 3, hx + 6.5, top + 3, acc); break;
    case "ears_round": cv.Ellipse(hx - 7, top - 1, 4, 4, main); cv.Ellipse(hx + 7, top - 1, 4, 4, main); cv.Ellipse(hx - 7, top - 1, 2, 2, acc); cv.Ellipse(hx + 7, top - 1, 2, 2, acc); break;
    case "horns_small": cv.Tri(hx - 6, top - 2, hx - 2, top - 2, hx - 5, top + 4, bone); cv.Tri(hx + 6, top - 2, hx + 2, top - 2, hx + 5, top + 4, bone); break;
    case "horns_big": cv.Tri(hx - 6, top - 3, hx - 1, top - 3, hx - 10, top + 9, bone); cv.Tri(hx + 6, top - 3, hx + 1, top - 3, hx + 10, top + 9, bone); break;
    case "antenna":
      cv.Line(hx - 3, top - 2, hx - 7, top + 8, dark); cv.Line(hx + 3, top - 2, hx + 7, top + 8, dark);
      cv.Ellipse(hx - 7, top + 8, 2, 2, acc); cv.Ellipse(hx + 7, top + 8, 2, 2, acc); break;
    case "spikes":
      for (let i = 0; i < 5; i++) {
        const a = Mathf.Lerp(40, 140, i / 4) * Mathf.Deg2Rad, sx = p.bcx + Math.cos(a) * p.brx, sy = p.bcy + Math.sin(a) * p.bry, ox = Math.cos(a) * 6, oy = Math.sin(a) * 6;
        cv.Tri(sx - 2.5, sy - 1, sx + 2.5, sy - 1, sx + ox, sy + oy, acc);
      }
      break;
    case "fin_back": cv.Tri(p.bcx - 6, p.bcy + p.bry - 3, p.bcx + 6, p.bcy + p.bry - 3, p.bcx + 3, p.bcy + p.bry + 9, acc); break;
    case "crest": cv.Tri(hx - 3, top - 3, hx + 1, top - 3, hx - 4, top + 6, acc); cv.Tri(hx - 1, top - 3, hx + 3, top - 3, hx + 1, top + 8, acc); cv.Tri(hx + 1, top - 3, hx + 5, top - 3, hx + 5, top + 5, acc); break;
    case "halo_ring": cv.Ring(hx, top + 5, 7, 2, H("#FFE082")); cv.Ring(hx, top + 5, 6, 1.5, H("#FFE082")); break;
    case "plates":
      cv.Tri(p.bcx - 4, p.bcy + p.bry - 2, p.bcx + 2, p.bcy + p.bry - 2, p.bcx - 1, p.bcy + p.bry + 5, H("#B0BEC5"));
      cv.Tri(p.bcx + 4, p.bcy + p.bry - 3, p.bcx + 10, p.bcy + p.bry - 3, p.bcx + 7, p.bcy + p.bry + 4, H("#B0BEC5")); break;
  }
}

function frontPart(cv, part, p, main, acc, dark, light, bone, back) {
  const hx = p.hx, top = p.top;
  switch (part) {
    case "drop_top": cv.Tri(hx - 8, top - 6, hx + 8, top - 6, hx, top + 11, main); break;
    case "leaf_top": cv.Line(hx, top - 2, hx, top + 4, H("#2E7D32")); cv.Ellipse(hx + 5, top + 5, 5, 2.5, acc); cv.Ellipse(hx - 4, top + 3, 3.5, 2, acc); break;
    case "flower_top":
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; cv.Ellipse(hx + Math.cos(a) * 3.5, top + 3 + Math.sin(a) * 3.5, 2.5, 2.5, acc); }
      cv.Ellipse(hx, top + 3, 2, 2, H("#FFD54F")); break;
    case "crystal_top": cv.Tri(hx - 5, top - 2, hx - 1, top - 2, hx - 4, top + 7, H("#BDEFFF")); cv.Tri(hx - 2, top - 2, hx + 2, top - 2, hx, top + 10, H("#DDF7FF")); cv.Tri(hx + 1, top - 2, hx + 5, top - 2, hx + 4, top + 7, H("#BDEFFF")); break;
    case "rock_top": cv.Tri(hx - 6, top - 2, hx + 7, top - 2, hx + 1, top + 7, acc); break;
    case "gear_top":
      cv.Ellipse(hx, top + 2, 4.5, 4.5, H("#9EA7B3"));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, gx = Mathf.RoundToInt(hx + Math.cos(a) * 5.5), gy = Mathf.RoundToInt(top + 2 + Math.sin(a) * 5.5); cv.Rect(gx - 1, gy - 1, gx, gy, H("#9EA7B3")); }
      cv.Ellipse(hx, top + 2, 1.5, 1.5, H("#5F6873")); break;
    case "shell": cv.Ellipse(p.bcx + p.brx * 0.35, p.bcy + 2, p.brx * 0.6, p.bry * 0.8, acc); cv.Ring(p.bcx + p.brx * 0.35, p.bcy + 2, p.brx * 0.35, p.bry * 0.45, Mix(acc, Color.black, 0.3)); break;
    case "vines": for (let x = T(p.bcx - p.brx); x <= T(p.bcx + p.brx); x++) cv.SetIf(x, T(p.bcy + Math.sin(x * 0.6) * 2), H("#2E7D32"), main); break;
    case "plates": for (let y = T(p.bcy - p.bry * 0.6); y <= T(p.bcy + p.bry * 0.2); y += 4) for (let x = 0; x < 48; x++) cv.SetIf(x, y, light, main); break;
    case "spots_toxic": cv.EllipseIf(p.bcx - 5, p.bcy + 1, 2.5, 2, acc, main); cv.EllipseIf(p.bcx + 6, p.bcy - 2, 2, 2, acc, main); cv.EllipseIf(p.bcx + 1, p.bcy + 5, 1.5, 1.5, acc, main); break;
  }
  if (back) return;
  switch (part) {
    case "gem_forehead": cv.Tri(hx - 2, p.eyeY + 5, hx + 2, p.eyeY + 5, hx, p.eyeY + 9, acc); cv.Tri(hx - 2, p.eyeY + 5, hx + 2, p.eyeY + 5, hx, p.eyeY + 2, acc); break;
    case "headband":
      for (let x = 0; x < 48; x++) { cv.SetIf(x, T(p.eyeY) + 4, H("#D32F2F"), main); cv.SetIf(x, T(p.eyeY) + 5, H("#D32F2F"), main); }
      cv.Line(T(hx + p.hr - 1), T(p.eyeY) + 4, T(hx + p.hr + 4), T(p.eyeY) + 1, H("#D32F2F")); break;
    case "mask": for (let x = 0; x < 48; x++) for (let y = T(p.eyeY) - 3; y <= T(p.eyeY) + 2; y++) cv.SetIf(x, y, dark, main); break;
    case "whiskers": {
      const mx = T(p.mouthX), my = T(p.mouthY);
      cv.Line(mx - 4, my + 2, mx - 10, my + 3, dark); cv.Line(mx - 4, my + 1, mx - 10, my, dark); cv.Line(mx + 4, my + 2, mx + 10, my + 3, dark); cv.Line(mx + 4, my + 1, mx + 10, my, dark); break;
    }
    case "beak": cv.Tri(p.mouthX - 3, p.mouthY + 2, p.mouthX + 3, p.mouthY + 2, p.mouthX, p.mouthY - 3, H("#FFA726")); break;
    case "mandibles": { const mx = T(p.mouthX), my = T(p.mouthY); cv.Line(mx - 3, my, mx - 1, my - 3, bone); cv.Line(mx + 3, my, mx + 1, my - 3, bone); break; }
    case "fists": cv.Ellipse(p.bcx - p.brx - 1, p.bcy, 4, 4, light); cv.Ellipse(p.bcx + p.brx + 1, p.bcy, 4, 4, light); break;
    case "claws": { const fy = Math.max(1, p.bcy - p.bry); for (let i = -1; i <= 1; i++) { cv.Set(T(p.bcx - 8 + i * 2), T(fy) - 1, bone); cv.Set(T(p.bcx + 8 + i * 2), T(fy) - 1, bone); } break; }
    case "brow": cv.Line(T(p.eyeL) - 3, T(p.eyeY) + 6, T(p.eyeL) + 2, T(p.eyeY) + 4, dark); cv.Line(T(p.eyeR) + 3, T(p.eyeY) + 6, T(p.eyeR) - 2, T(p.eyeY) + 4, dark); break;
    case "drip": cv.Ellipse(p.mouthX - 3, p.mouthY - 3, 1, 1.5, acc); cv.Ellipse(p.mouthX + 4, p.mouthY - 4, 1, 1.5, acc); break;
  }
}

function eye(cv, cx, cy, style) {
  const white = H("#FFFFFF"), black = H("#1A1A1A");
  switch (style) {
    case "big": cv.Ellipse(cx, cy, 4, 4.5, white); cv.Rect(cx - 1, cy - 3, cx + 1, cy, black); cv.Set(cx - 1, cy, white); cv.Set(cx, cy, white); break;
    case "sleepy": cv.Rect(cx - 2, cy, cx + 2, cy, black); cv.Set(cx - 3, cy + 1, black); cv.Set(cx + 3, cy + 1, black); break;
    case "fierce": cv.Ellipse(cx, cy, 3, 3, white); cv.Rect(cx - 1, cy - 2, cx, cy, black); cv.Line(cx - 3, cy + 4, cx + 3, cy + 2, black); break;
    default: cv.Ellipse(cx, cy, 3, 3.5, white); cv.Rect(cx - 1, cy - 2, cx, cy, black); cv.Set(cx - 1, cy, white); break;
  }
}
function smile(cv, x, y, c) { cv.Set(x - 2, y + 1, c); cv.Set(x - 1, y, c); cv.Set(x, y, c); cv.Set(x + 1, y, c); cv.Set(x + 2, y + 1, c); }
