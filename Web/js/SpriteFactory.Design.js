// MonCub designs, version 3: every evolution family has its own body plan, so no two families look alike.
// A species' "design" (moncubs.json, made by Tools/gen_designs.py) picks:
//   arch  - the body plan (18 kinds, below)          head  - head shape (0 round, 1 wide, 2 snout, 3 pointed, 4 square)
//   crown - what sits on the head (ears, horns...)   tail  - tail kind          back - wings, shell, fins...
//   pat   - pattern            eyes - eye style      stage - 1, 2 or 3 (bigger and fancier as it evolves)
// The canvas is 48x48 with y counting UP from the bottom (like the rest of SpriteFactory). Port: SpriteFactory.Design.cs.
import { Color, Color32, Mathf } from "./engine.js";
import { Canvas, H, Mix } from "./SpriteFactory.js";
import { Dex } from "./GameData.js";

const T = (v) => Math.trunc(v);
export const ARCHES = ["fox", "lizard", "biped", "ball", "perch", "flyer", "serpent", "fish", "insect", "jelly", "golem", "bulb", "slime", "crab", "shell", "bat", "hopper", "ghost"];

function rgb(c) { return new Color32(c.r, c.g, c.b, 255); }
function shadeOf(c, k) { return new Color32(T(c.r * k), T(c.g * k), T(c.b * k), 255); }
function lightOf(c, k) { return new Color32(T(c.r + (255 - c.r) * k), T(c.g + (255 - c.g) * k), T(c.b + (255 - c.b) * k), 255); }
function same(a, b) { return a.a > 0 && a.r === b.r && a.g === b.g && a.b === b.b; }

// ---------------- the body plans ----------------
// Each draws the body in the main colour and returns where the head, tail and back pieces go.
function body(cv, d, m, dk, k) {
  const A = { acc: cv.acc, hx: 24, hy: 30, hrx: 9, hry: 8, tailX: 36, tailY: 12, backX: 24, backY: 22, side: false, legs: true, floats: false };
  if (d.v === 1 && variant(cv, d, m, dk, k, A)) return A;
  switch (d.arch) {
    case "fox": {   // four legs, body sideways, head up front
      const bx = 27, by = 13 + k, brx = 11 + k * 2, bry = 6 + k;
      for (const lx of [bx - brx + 4, bx - brx + 8, bx + brx - 7, bx + brx - 3]) cv.Rect(lx - 1, 2, lx + 1, by - 2, dk);
      cv.Ellipse(bx, by, brx, bry, m);
      Object.assign(A, { hx: bx - brx + 1, hy: by + bry + 5, hrx: 7 + k, hry: 6 + k, tailX: bx + brx, tailY: by + 2, backX: bx + 2, backY: by + bry - 1 });
      cv.Ellipse(A.hx + 2, by + bry - 1, 4, 5, m);   // neck
      break;
    }
    case "lizard": {   // long and low
      const bx = 26, by = 9 + k, brx = 13 + k * 2, bry = 5 + k;
      for (const lx of [bx - brx + 5, bx - 2, bx + 4, bx + brx - 5]) { cv.Rect(lx - 1, 2, lx + 1, by - 2, dk); cv.Rect(lx - 2, 2, lx + 2, 3, dk); }
      cv.Ellipse(bx, by, brx, bry, m);
      Object.assign(A, { hx: bx - brx - 1, hy: by + 4, hrx: 7 + k, hry: 5 + k, tailX: bx + brx - 1, tailY: by, backX: bx, backY: by + bry });
      break;
    }
    case "biped": {   // stands up, arms out
      const bx = 24, by = 15 + k, brx = 8 + k, bry = 10 + k * 2;
      cv.Rect(bx - 6, 2, bx - 3, by - bry + 4, dk); cv.Rect(bx + 3, 2, bx + 6, by - bry + 4, dk);
      cv.Rect(bx - 8, 2, bx - 2, 4, dk); cv.Rect(bx + 2, 2, bx + 8, 4, dk);
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Ellipse(bx - brx - 1, by + 1, 3, 6, m); cv.Ellipse(bx + brx + 1, by + 1, 3, 6, m);
      Object.assign(A, { hx: bx, hy: by + bry + 6, hrx: 8 + k, hry: 7 + k, tailX: bx + brx - 1, tailY: by - 5, backX: bx, backY: by + 4 });
      break;
    }
    case "ball": {   // round, tiny feet; the face is on the body
      const r = 12 + k * 2;
      cv.Ellipse(16, 3, 4, 2.5, dk); cv.Ellipse(32, 3, 4, 2.5, dk);
      cv.Ellipse(24, 3 + r, r, r - 1, m);
      Object.assign(A, { hx: 24, hy: 5 + r, hrx: r - 2, hry: r - 3, tailX: 24 + r - 2, tailY: r, backX: 24, backY: 3 + r, faceOnBody: true });
      break;
    }
    case "perch": {   // a bird standing
      const bx = 24, by = 14 + k, brx = 10 + k, bry = 9 + k;
      cv.Line(21, 2, 21, by - bry + 2, H("#E08A2E")); cv.Line(27, 2, 27, by - bry + 2, H("#E08A2E")); cv.Rect(18, 2, 23, 2, H("#E08A2E")); cv.Rect(25, 2, 30, 2, H("#E08A2E"));
      cv.Ellipse(bx, by, brx, bry, m);
      Object.assign(A, { hx: bx - 1, hy: by + bry + 4, hrx: 7 + k, hry: 6 + k, tailX: bx + brx - 1, tailY: by - 3, backX: bx, backY: by + 2, beak: true, wingsDefault: "feather" });
      break;
    }
    case "flyer": {   // a bird with its wings spread, in the air
      const bx = 24, by = 18 + k, brx = 7 + k, bry = 8 + k;
      Object.assign(A, { hx: bx, hy: by + bry + 3, hrx: 6 + k, hry: 6 + k, tailX: bx, tailY: by - bry, backX: bx, backY: by + 2, beak: true, wingsDefault: "spread", floats: true, legs: false });
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Line(bx - 3, by - bry, bx - 4, by - bry - 4, H("#E08A2E")); cv.Line(bx + 3, by - bry, bx + 4, by - bry - 4, H("#E08A2E"));
      break;
    }
    case "serpent": {   // an S-shaped coil
      const w = 5 + k;
      cv.Ellipse(10, 6, w + 1, w - 1, m); cv.Ellipse(17, 8, w + 2, w, m); cv.Ellipse(25, 11, w + 2, w, m); cv.Ellipse(31, 16, w + 1, w, m); cv.Ellipse(32, 22, w, w, m);
      Object.assign(A, { hx: 30, hy: 29 + k, hrx: 7 + k, hry: 6 + k, tailX: 5, tailY: 6, backX: 25, backY: 15, legs: false });
      break;
    }
    case "fish": {   // floats, fins and a tail fin
      const bx = 23, by = 20 + k, brx = 13 + k * 2, bry = 9 + k;
      cv.Ellipse(bx, by, brx, bry, m);
      Object.assign(A, { hx: bx - brx + 7, hy: by + 1, hrx: 7, hry: 6, tailX: bx + brx, tailY: by, backX: bx, backY: by + bry - 1, faceOnBody: true, floats: true, legs: false, finsDefault: true });
      break;
    }
    case "insect": {   // head, thorax, big abdomen, six thin legs
      const ax = 30, ay = 13 + k;
      for (const [x0, x1] of [[16, 11], [21, 18], [27, 27]]) { cv.Line(x0, 10, x1, 2, dk); cv.Line(x0 + 4, 10, x1 + 6, 2, dk); }
      cv.Ellipse(ax, ay, 10 + k, 8 + k, m); cv.Ellipse(19, 14 + k, 6, 5 + k, m);
      Object.assign(A, { hx: 14, hy: 22 + k * 2, hrx: 7 + k, hry: 6 + k, tailX: ax + 9, tailY: ay - 2, backX: 24, backY: 20 + k, antennaDefault: true });
      break;
    }
    case "jelly": {   // a dome with tentacles hanging down
      const r = 11 + k * 2, cy = 27 + k;
      for (let i = 0; i < 5; i++) { const x = 24 - r + 4 + i * ((r * 2 - 8) / 4); for (let y = 4; y < cy - 4; y++) cv.Set(T(x + Math.sin(y * 0.6 + i) * 1.6), y, dk), cv.Set(T(x + 1 + Math.sin(y * 0.6 + i) * 1.6), y, dk); }
      cv.Ellipse(24, cy, r, r * 0.8, m); cv.Rect(24 - r + 1, cy - 3, 24 + r - 1, cy - 1, m);
      Object.assign(A, { hx: 24, hy: cy, hrx: r - 3, hry: r * 0.6, tailX: 24, tailY: 6, backX: 24, backY: cy + 2, faceOnBody: true, floats: true, legs: false });
      break;
    }
    case "golem": {   // a blocky stone or metal body with big arms
      const bx = 24, by = 14 + k, bw = 9 + k * 2, bh = 10 + k * 2;
      cv.Rect(bx - 7, 2, bx - 3, 6, dk); cv.Rect(bx + 3, 2, bx + 7, 6, dk);
      cv.Rect(bx - bw, by - bh + 4, bx + bw, by + bh - 4, m);
      cv.Ellipse(bx - bw - 3, by - 1, 4 + k, 6 + k, m); cv.Ellipse(bx + bw + 3, by - 1, 4 + k, 6 + k, m);
      Object.assign(A, { hx: bx, hy: by + bh - 1, hrx: 7 + k, hry: 6, tailX: bx + bw, tailY: by - 6, backX: bx, backY: by + 4, square: true });
      break;
    }
    case "bulb": {   // a plant bulb with leaves on top
      const r = 11 + k * 2;
      cv.Ellipse(17, 3, 4, 2.5, dk); cv.Ellipse(31, 3, 4, 2.5, dk);
      cv.Ellipse(24, 3 + r * 0.9, r, r * 0.9, m);
      Object.assign(A, { hx: 24, hy: 4 + r * 0.8, hrx: r - 3, hry: r - 4, tailX: 24 + r, tailY: r * 0.6, backX: 24, backY: 3 + r * 1.75, faceOnBody: true, leafTop: true });
      break;
    }
    case "slime": {   // a drippy blob
      const r = 13 + k * 2;
      cv.Ellipse(24, 4 + r * 0.6, r, r * 0.65, m); cv.Rect(24 - r + 1, 2, 24 + r - 1, 6, m);
      cv.Ellipse(24 - r + 2, 3, 3, 2, m); cv.Ellipse(24 + r - 3, 3, 3, 2, m); cv.Ellipse(24, 4 + r * 1.15, 4, 4, m);
      Object.assign(A, { hx: 24, hy: 6 + r * 0.55, hrx: r - 4, hry: r * 0.45, tailX: 24 + r, tailY: 6, backX: 24, backY: 4 + r * 1.1, faceOnBody: true, legs: false });
      break;
    }
    case "crab": {   // a wide shell, two big claws, little legs
      const bx = 24, by = 11 + k, brx = 12 + k * 2, bry = 6 + k;
      for (const lx of [-9, -5, 5, 9]) cv.Line(bx + lx, by - 2, bx + lx + (lx < 0 ? -3 : 3), 2, dk);
      cv.Ellipse(bx, by, brx, bry, m);
      for (const s of [-1, 1]) { const cx = bx + s * (brx + 3); cv.Ellipse(cx, by + 8 + k, 5 + k, 4 + k, m); cv.Tri(cx - 2, by + 10 + k, cx + 2, by + 10 + k, cx + s * 3, by + 15 + k, m); cv.Line(bx + s * (brx - 2), by + 2, cx, by + 6, m); }
      Object.assign(A, { hx: bx, hy: by + 3, hrx: 7, hry: 4, tailX: bx + brx, tailY: by, backX: bx, backY: by + bry, faceOnBody: true, stalkEyes: true });
      break;
    }
    case "shell": {   // a snail or turtle: a shell on the back, head out front
      const bx = 27, by = 9 + k;
      cv.Rect(10, 2, 40, 5, dk); cv.Ellipse(14, 6, 5, 4, m);
      Object.assign(A, { hx: 11, hy: 15 + k, hrx: 6 + k, hry: 5 + k, tailX: 40, tailY: 4, backX: bx, backY: by + 4, shellAt: [bx, by + 4, 12 + k * 2, 10 + k * 2], legs: false });
      cv.Ellipse(12, 11 + k, 4, 5, m);
      break;
    }
    case "bat": {   // small furry body, huge ears, membrane wings
      const bx = 24, by = 18 + k;
      Object.assign(A, { hx: bx, hy: by + 9, hrx: 8 + k, hry: 7 + k, tailX: bx, tailY: by - 9, backX: bx, backY: by, wingsDefault: "bat", floats: true, legs: false, crownDefault: "ears_big" });
      cv.Ellipse(bx, by, 7 + k, 8 + k, m);
      cv.Rect(bx - 4, by - 10 - k, bx - 2, by - 7, dk); cv.Rect(bx + 2, by - 10 - k, bx + 4, by - 7, dk);
      break;
    }
    case "hopper": {   // upright with big feet and a long tail, like a kangaroo or rabbit
      const bx = 23, by = 15 + k, brx = 8 + k, bry = 9 + k;
      cv.Ellipse(bx - 5, 4, 7, 3, dk); cv.Ellipse(bx + 6, 4, 7, 3, dk);
      cv.Ellipse(bx - 5, 8, 4, 5, m); cv.Ellipse(bx + 6, 8, 4, 5, m);
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Ellipse(bx - brx, by + 3, 2.5, 4, m); cv.Ellipse(bx + brx, by + 3, 2.5, 4, m);
      Object.assign(A, { hx: bx, hy: by + bry + 5, hrx: 7 + k, hry: 6 + k, tailX: bx + brx, tailY: 7, backX: bx, backY: by + 3 });
      break;
    }
    case "ghost": {   // a floating teardrop with a wavy hem
      const r = 11 + k * 2, cy = 20 + k;
      cv.Ellipse(24, cy, r, r, m); cv.Rect(24 - r + 1, cy - r + 4, 24 + r - 1, cy, m);
      for (let i = 0; i < 4; i++) cv.Ellipse(24 - r + 3 + i * ((r * 2 - 6) / 3), cy - r + 4, 3, 3, i % 2 ? rgb({ r: 0, g: 0, b: 0 }) : m);
      for (let x = 0; x < 48; x++) for (let y = 0; y < 48; y++) { const p = cv.Get(x, y); if (p.a && p.r === 0 && p.g === 0 && p.b === 0) cv.Px[(y * 48 + x) * 4 + 3] = 0; }
      cv.Ellipse(24 - r - 1, cy + 1, 3, 5, m); cv.Ellipse(24 + r + 1, cy + 1, 3, 5, m);
      Object.assign(A, { hx: 24, hy: cy + 2, hrx: r - 3, hry: r - 4, tailX: 24 + r - 2, tailY: cy - r + 3, backX: 24, backY: cy + 4, faceOnBody: true, floats: true, legs: false });
      break;
    }
  }
  return A;
}


// ---------------- second versions of twelve body plans (design.v = 1) ----------------
function variant(cv, d, m, dk, k, A) {
  switch (d.arch) {
    case "bat": {   // a moth: small body, four big round wings with eye spots
      const bx = 24, by = 18 + k;
      for (const sx of [-1, 1]) { cv.Ellipse(bx + sx * (9 + k), by + 6 + k, 8 + k, 7 + k, A.acc || m); cv.Ellipse(bx + sx * (7 + k), by - 6, 5 + k * 0.5, 5, A.acc || m); }
      cv.Ellipse(bx, by, 4 + k * 0.5, 9 + k, m);
      Object.assign(A, { hx: bx, hy: by + 10 + k, hrx: 5 + k * 0.5, hry: 4 + k * 0.5, tailX: bx, tailY: by - 9, backX: bx, backY: by, floats: true, legs: false, antennaDefault: true, wingSpots: [[bx - 9 - k, by + 6 + k], [bx + 9 + k, by + 6 + k]] });
      return true;
    }
    case "fox": {   // a deer: long thin legs, slim body, head held high
      const bx = 26, by = 18 + k, brx = 10 + k * 1.5, bry = 5 + k * 0.6;
      for (const lx of [bx - brx + 3, bx - brx + 6, bx + brx - 6, bx + brx - 3]) { cv.Line(lx, 2, lx, by - 3, dk); cv.Line(lx + 1, 2, lx + 1, by - 3, dk); }
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Ellipse(bx - brx + 3, by + bry + 3, 2.5, 5, m);
      Object.assign(A, { hx: bx - brx + 1, hy: by + bry + 9, hrx: 6 + k * 0.5, hry: 5 + k * 0.5, tailX: bx + brx, tailY: by + 2, backX: bx + 2, backY: by + bry - 1 });
      return true;
    }
    case "crab": {   // a scorpion: low body, pincers in front, tail curled over the back
      const bx = 26, by = 8 + k;
      for (const lx of [-6, -1, 4, 9]) cv.Line(bx + lx, by - 2, bx + lx - 2, 2, dk);
      cv.Ellipse(bx, by, 11 + k * 1.5, 4 + k * 0.6, m);
      cv.Ellipse(bx - 15 - k, by + 3, 4 + k * 0.5, 3, m); cv.Tri(bx - 18 - k, by + 4, bx - 14 - k, by + 6, bx - 21 - k, by + 8, m);
      const segs = [[bx + 10, by + 4], [bx + 13, by + 9], [bx + 13, by + 14], [bx + 10, by + 18], [bx + 6, by + 19]];
      for (const [sx, sy] of segs) cv.Ellipse(sx, sy + k, 3, 3, m);
      cv.Tri(bx + 4, by + 20 + k, bx + 6, by + 22 + k, bx + 1, by + 17 + k, A.acc || dk);
      Object.assign(A, { hx: bx - 8, hy: by + 2, hrx: 6, hry: 4, tailX: bx + 12, tailY: by, backX: bx, backY: by + 4, faceOnBody: true });
      return true;
    }
    case "hopper": {   // a monkey: round body, long dangling arms, curly tail
      const bx = 24, by = 16 + k, r = 8 + k;
      cv.Ellipse(bx - 5, 4, 4, 3, dk); cv.Ellipse(bx + 5, 4, 4, 3, dk); cv.Rect(bx - 6, 4, bx - 4, by - 5, m); cv.Rect(bx + 4, 4, bx + 6, by - 5, m);
      cv.Ellipse(bx, by, r, r + 1, m);
      cv.Line(bx - r, by + 3, bx - r - 4, by - 9, m); cv.Line(bx - r + 1, by + 3, bx - r - 3, by - 9, m); cv.Line(bx + r, by + 3, bx + r + 4, by - 9, m); cv.Line(bx + r - 1, by + 3, bx + r + 3, by - 9, m);
      cv.Ellipse(bx - r - 4, by - 10, 2, 2, dk); cv.Ellipse(bx + r + 4, by - 10, 2, 2, dk);
      Object.assign(A, { hx: bx, hy: by + r + 6, hrx: 7 + k, hry: 6 + k, tailX: bx + r - 1, tailY: by - 4, backX: bx, backY: by + 3, crownDefault: "ears_round" });
      return true;
    }
    case "shell": {   // a turtle: a domed shell on four stubby legs, head out front
      const bx = 26, by = 12 + k;
      for (const lx of [17, 22, 31, 36]) cv.Rect(lx - 2, 2, lx + 1, 7, dk);
      cv.Ellipse(bx, by - 2, 13 + k * 2, 5, m);
      cv.Ellipse(11, 12 + k, 5, 4, m);
      Object.assign(A, { hx: 9, hy: 16 + k, hrx: 6 + k, hry: 5 + k, tailX: 39 + k, tailY: 8, backX: bx, backY: by + 3, shellAt: [bx, by + 3, 12 + k * 2, 8 + k * 1.5], legs: true, dome: true });
      return true;
    }
    case "insect": {   // a ladybird-style beetle: one big round shell, little head
      const bx = 26, by = 14 + k;
      for (const lx of [-7, 0, 7]) { cv.Line(bx + lx - 2, by - 4, bx + lx - 5, 2, dk); cv.Line(bx + lx + 2, by - 4, bx + lx + 5, 2, dk); }
      cv.Ellipse(bx, by, 13 + k * 2, 10 + k * 1.5, m);
      cv.Line(bx, by - 9 - k, bx, by + 9 + k, dk);
      Object.assign(A, { hx: 12, hy: by + 3, hrx: 6 + k, hry: 5 + k, tailX: bx + 12, tailY: by - 3, backX: bx, backY: by + 6, antennaDefault: true });
      return true;
    }
    case "jelly": {   // an octopus: round head, thick curling arms
      const cy = 24 + k, r = 10 + k * 2;
      for (let i = 0; i < 4; i++) { const x0 = 24 - 9 + i * 6; cv.Ellipse(x0, 9, 2.5, 6, m); cv.Ellipse(x0 + (i < 2 ? -2 : 2), 4, 3, 2, m); }
      cv.Ellipse(24, cy, r, r, m);
      Object.assign(A, { hx: 24, hy: cy - 2, hrx: r - 3, hry: r - 4, tailX: 24, tailY: 4, backX: 24, backY: cy + 4, faceOnBody: true, legs: false });
      return true;
    }
    case "golem": {   // a boulder golem: round rocky body, small stubby arms
      const r = 12 + k * 2;
      cv.Ellipse(16, 4, 5, 3, dk); cv.Ellipse(32, 4, 5, 3, dk);
      cv.Ellipse(24, 4 + r, r, r, m);
      cv.Ellipse(24 - r - 2, 4 + r - 2, 4, 4, m); cv.Ellipse(24 + r + 2, 4 + r - 2, 4, 4, m);
      Object.assign(A, { hx: 24, hy: 6 + r, hrx: r - 3, hry: r - 4, tailX: 24 + r, tailY: 6, backX: 24, backY: 4 + r * 1.6, faceOnBody: true });
      return true;
    }
    case "ball": {   // an egg shape, taller than wide
      const rx = 10 + k * 1.5, ry = 14 + k * 2;
      cv.Ellipse(18, 3, 4, 2.5, dk); cv.Ellipse(30, 3, 4, 2.5, dk);
      cv.Ellipse(24, 3 + ry, rx, ry, m);
      Object.assign(A, { hx: 24, hy: 5 + ry, hrx: rx - 2, hry: ry - 6, tailX: 24 + rx, tailY: 8, backX: 24, backY: 3 + ry * 1.7, faceOnBody: true });
      return true;
    }
    case "serpent": {   // a cobra rearing up, hood spread
      cv.Ellipse(14, 5, 9 + k, 4, m); cv.Ellipse(24, 6, 8, 4, m);
      cv.Ellipse(26, 15, 4 + k * 0.5, 8, m);
      cv.Ellipse(26, 27 + k, 8 + k * 1.5, 7 + k, m);
      Object.assign(A, { hx: 26, hy: 30 + k, hrx: 6, hry: 5, tailX: 5, tailY: 5, backX: 26, backY: 22, legs: false, hood: true });
      return true;
    }
    case "ghost": {   // a wisp: a flame-shaped spirit
      const cy = 19 + k, r = 10 + k * 2;
      cv.Ellipse(24, cy, r, r, m);
      cv.Tri(24 - r + 1, cy + 3, 24 + r - 1, cy + 3, 24 + 3, cy + r + 10 + k * 2, m);
      cv.Tri(24 - r + 3, cy + 4, 24 - 2, cy + 4, 24 - r - 1, cy + r + 4, m);
      Object.assign(A, { hx: 24, hy: cy, hrx: r - 3, hry: r - 4, tailX: 24, tailY: cy - r, backX: 24, backY: cy + 3, faceOnBody: true, floats: true, legs: false });
      return true;
    }
    case "lizard": {   // a frog: squat, wide mouth, big back legs
      const bx = 24, by = 10 + k, brx = 12 + k * 2, bry = 7 + k;
      cv.Ellipse(bx - brx + 2, 4, 6, 3, m); cv.Ellipse(bx + brx - 2, 4, 6, 3, m);
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Ellipse(bx - 6, by + bry + 1, 4, 4, m); cv.Ellipse(bx + 6, by + bry + 1, 4, 4, m);
      Object.assign(A, { hx: bx, hy: by + 3, hrx: brx - 3, hry: bry - 2, tailX: bx + brx, tailY: by - 3, backX: bx, backY: by + bry, faceOnBody: true, frog: true });
      return true;
    }
    case "biped": {   // a bear: wide and chunky
      const bx = 24, by = 14 + k, brx = 11 + k * 2, bry = 10 + k * 1.5;
      cv.Ellipse(bx - 7, 4, 5, 3, dk); cv.Ellipse(bx + 7, 4, 5, 3, dk);
      cv.Ellipse(bx, by, brx, bry, m);
      cv.Ellipse(bx - brx, by + 2, 4, 6, m); cv.Ellipse(bx + brx, by + 2, 4, 6, m);
      Object.assign(A, { hx: bx, hy: by + bry + 4, hrx: 8 + k, hry: 7 + k, tailX: bx + brx - 2, tailY: by - 6, backX: bx, backY: by + 5 });
      return true;
    }
    case "perch": {   // a round, chubby bird
      const r = 12 + k * 2;
      cv.Line(20, 2, 20, 5, H("#E08A2E")); cv.Line(28, 2, 28, 5, H("#E08A2E")); cv.Rect(17, 2, 22, 2, H("#E08A2E")); cv.Rect(26, 2, 31, 2, H("#E08A2E"));
      cv.Ellipse(24, 4 + r, r, r, m);
      Object.assign(A, { hx: 24, hy: 6 + r, hrx: r - 3, hry: r - 4, tailX: 24 + r - 1, tailY: 4 + r * 0.6, backX: 24, backY: 4 + r, faceOnBody: true, beak: true, wingsDefault: "feather" });
      return true;
    }
    case "slime": {   // a tall cone-shaped drip
      const h = 26 + k * 4;
      cv.Ellipse(24, 8, 12 + k * 2, 6, m); cv.Tri(24 - 11 - k * 2, 8, 24 + 11 + k * 2, 8, 24, h, m); cv.Ellipse(24, 14, 9 + k, 8, m);
      Object.assign(A, { hx: 24, hy: 13, hrx: 8, hry: 6, tailX: 24 + 12, tailY: 4, backX: 24, backY: h - 2, faceOnBody: true, legs: false });
      return true;
    }
    case "bulb": {   // a cactus: a tall column with arms
      const h = 18 + k * 4;
      cv.Rect(16, 2, 32, 4, dk);
      cv.Ellipse(24, 5 + h * 0.5, 8 + k, h * 0.5 + 1, m);
      cv.Ellipse(13, 13 + k, 3, 6, m); cv.Ellipse(35, 15 + k, 3, 6, m);
      Object.assign(A, { hx: 24, hy: 5 + h * 0.55, hrx: 6 + k, hry: 6, tailX: 34, tailY: 6, backX: 24, backY: 5 + h, faceOnBody: true });
      return true;
    }
  }
  return false;
}

// ---------------- pieces behind the body ----------------
function behind(cv, d, A, m, ac, dk, lt, k) {
  const back = d.back || A.wingsDefault || "";
  const wx = A.backX, wy = A.backY;
  switch (back) {
    case "feather": for (const s of [-1, 1]) { cv.Ellipse(wx + s * (9 + k), wy, 6 + k, 4 + k, ac); cv.Ellipse(wx + s * (12 + k * 2), wy - 2, 4, 3, ac); } break;
    case "spread": for (const s of [-1, 1]) { cv.Tri(wx, wy + 3, wx + s * (21 + k), wy + 10 + k * 2, wx + s * 6, wy - 4, ac); cv.Tri(wx + s * 6, wy - 4, wx + s * (21 + k), wy + 10 + k * 2, wx + s * (18 + k), wy - 1, dk); } break;
    case "bat": for (const s of [-1, 1]) { cv.Tri(wx, wy + 4, wx + s * (20 + k), wy + 9 + k, wx + s * 10, wy - 6, ac); cv.Tri(wx + s * 10, wy - 6, wx + s * (20 + k), wy + 9 + k, wx + s * (17 + k), wy - 3, ac); cv.Line(wx, wy + 4, wx + s * (20 + k), wy + 9 + k, dk); cv.Line(wx + s * 4, wy + 5, wx + s * 12, wy - 5, dk); } break;
    case "bug": for (const s of [-1, 1]) { cv.Ellipse(wx + s * (10 + k), wy + 6 + k, 8 + k, 4, new Color32(225, 245, 255, 170)); cv.Ellipse(wx + s * (9 + k), wy - 1, 6, 3, new Color32(225, 245, 255, 150)); } break;
    case "shell": if (!A.shellAt) cv.Ellipse(wx + 2, wy, 11 + k * 2, 9 + k, ac); break;
    case "spikes": for (let i = -2; i <= 2; i++) cv.Tri(wx + i * 5 - 3, wy + 2, wx + i * 5 + 3, wy + 2, wx + i * 5, wy + 8 + k * 2 - Math.abs(i), ac); break;
    case "fins": cv.Tri(wx - 6, wy, wx + 6, wy, wx + 2, wy + 9 + k * 2, ac); break;
    case "leaves": for (const s of [-1, 1]) cv.Tri(wx, wy + 2, wx + s * (14 + k * 2), wy + 8 + k, wx + s * (10 + k), wy - 3, H("#4FAE4A")); break;
    case "crystal": for (const [ox, h] of [[-6, 7], [0, 11], [6, 8]]) cv.Tri(wx + ox - 3, wy, wx + ox + 3, wy, wx + ox, wy + h + k * 2, lightOf(ac, 0.3)); break;
    case "cloud": for (const [ox, oy] of [[-10, 2], [-4, 5], [3, 4], [9, 1]]) cv.Ellipse(wx + ox, wy + oy, 5 + k, 4 + k, H("#F4F6FB")); break;
    case "flames": for (const [ox, h] of [[-7, 8], [-1, 12], [5, 9]]) { cv.Tri(wx + ox - 3, wy, wx + ox + 3, wy, wx + ox, wy + h + k * 2, H("#F28C28")); cv.Tri(wx + ox - 1, wy, wx + ox + 2, wy, wx + ox, wy + h * 0.6, H("#FFD54F")); } break;
    case "plates": for (let i = -2; i <= 2; i++) cv.Ellipse(wx + i * 5, wy + 3 - Math.abs(i), 3, 4 + k, ac); break;
  }
  if (A.hood) { cv.Ellipse(A.hx, A.hy - 2, A.hrx + 6, A.hry + 3, ac); }
  if (A.finsDefault && !d.back) cv.Tri(wx - 5, wy, wx + 5, wy, wx + 1, wy + 7 + k, ac);
  // the tail
  const tx = A.tailX, ty = A.tailY;
  switch (d.tail) {
    case 1: cv.Line(tx, ty, tx + 5, ty + 3, m); cv.Line(tx + 5, ty + 3, tx + 6, ty + 8, m); cv.Line(tx + 1, ty, tx + 6, ty + 3, m); break;   // thin curl
    case 2: cv.Ellipse(tx + 4, ty + 3, 5 + k, 4 + k, m); cv.Ellipse(tx + 7, ty + 6, 3, 3, ac); break;                                             // fluffy
    case 3: cv.Tri(tx - 1, ty - 2, tx - 1, ty + 3, tx + 8 + k, ty + 5, H("#F28C28")); cv.Tri(tx, ty - 1, tx, ty + 2, tx + 6, ty + 3, H("#FFD54F")); break;   // flame
    case 4: cv.Line(tx, ty, tx + 4, ty + 2, m); cv.Tri(tx + 3, ty, tx + 3, ty + 5, tx + 10 + k, ty + 4, H("#4FAE4A")); break;                      // leaf
    case 5: cv.Tri(tx - 1, ty - 1, tx + 9 + k, ty + 6 + k, tx + 9 + k, ty - 6 - k, ac); break;                                                    // tail fin
    case 6: cv.Line(tx, ty, tx + 6, ty + 1, m); cv.Line(tx, ty + 1, tx + 6, ty + 2, m); cv.Ellipse(tx + 8, ty + 2, 3 + k, 3 + k, ac); break;        // club
    case 7: cv.Line(tx, ty, tx + 3, ty + 4, ac); cv.Line(tx + 3, ty + 4, tx + 1, ty + 6, ac); cv.Line(tx + 1, ty + 6, tx + 6, ty + 11, ac); cv.Line(tx + 1, ty, tx + 4, ty + 4, ac); break;   // zigzag bolt
    case 8: cv.Line(tx, ty, tx + 8, ty - 1, m); cv.Line(tx, ty + 1, tx + 8, ty, m); cv.Line(tx + 7, ty - 1, tx + 9, ty - 1, dk); break;           // long whip
    case 9: for (let i = 0; i < 3; i++) cv.Ellipse(tx + 2 + i * 3, ty + i * 2, 2.5 - i * 0.4, 2.5 - i * 0.4, i % 2 ? ac : m); break;               // segmented
  }
}

// ---------------- the head ----------------
function head(cv, d, A, m, ac, dk, lt, k) {
  if (A.faceOnBody) return;
  const { hx, hy, hrx, hry } = A;
  switch (d.head) {
    case 1: cv.Ellipse(hx, hy, hrx + 2, hry - 1, m); break;                                                    // wide
    case 2: cv.Ellipse(hx, hy, hrx, hry, m); cv.Ellipse(hx - hrx + 1, hy - 2, 4, 3, m); break;                 // snout
    case 3: cv.Ellipse(hx, hy, hrx, hry, m); cv.Tri(hx - hrx, hy - 1, hx - hrx - 5, hy - 3, hx - hrx + 3, hy - 4, m); break;   // pointed muzzle
    case 4: cv.Rect(hx - hrx, hy - hry + 1, hx + hrx, hy + hry - 1, m); break;                                // square
    default: cv.Ellipse(hx, hy, hrx, hry, m);
  }
}

// ---------------- on top of the head ----------------
function crown(cv, d, A, m, ac, dk, lt, k) {
  const c = d.crown || A.crownDefault || "";
  const hx = A.hx, top = A.hy + A.hry - 1, w = A.hrx;
  switch (c) {
    case "ears_pointy": for (const s of [-1, 1]) { cv.Tri(hx + s * (w - 5), top - 1, hx + s * (w + 1), top - 1, hx + s * (w - 1), top + 7 + k, m); cv.Tri(hx + s * (w - 3), top, hx + s * w, top, hx + s * (w - 1), top + 4 + k, lt); } break;
    case "ears_round": for (const s of [-1, 1]) { cv.Ellipse(hx + s * (w - 2), top + 2, 3.5, 3.5, m); cv.Ellipse(hx + s * (w - 2), top + 2, 2, 2, lt); } break;
    case "ears_long": for (const s of [-1, 1]) { cv.Ellipse(hx + s * 4, top + 7 + k, 2.5, 8 + k, m); cv.Ellipse(hx + s * 4, top + 7 + k, 1.2, 6 + k, lt); } break;
    case "ears_big": for (const s of [-1, 1]) { cv.Tri(hx + s * 2, top - 2, hx + s * (w + 8), top + 1, hx + s * (w + 3), top + 10 + k, m); cv.Tri(hx + s * 4, top, hx + s * (w + 5), top + 2, hx + s * (w + 3), top + 7 + k, lt); } break;
    case "horns_small": for (const s of [-1, 1]) cv.Tri(hx + s * 3, top - 1, hx + s * 6, top - 1, hx + s * 5, top + 4 + k, H("#F2E8C9")); break;
    case "horns_big": for (const s of [-1, 1]) { cv.Tri(hx + s * 2, top - 1, hx + s * 6, top - 2, hx + s * (9 + k), top + 8 + k * 2, H("#F2E8C9")); cv.Line(hx + s * 4, top, hx + s * (8 + k), top + 6 + k * 2, H("#C9BA8E")); } break;
    case "horn_one": cv.Tri(hx - 2, top - 1, hx + 2, top - 1, hx, top + 8 + k * 2, H("#F2E8C9")); break;
    case "antennae": for (const s of [-1, 1]) { cv.Line(hx + s * 2, top, hx + s * (5 + k), top + 7 + k, dk); cv.Ellipse(hx + s * (5 + k), top + 8 + k, 1.6, 1.6, ac); } break;
    case "crest": for (let i = 0; i < 3; i++) cv.Tri(hx - 3 + i * 2, top - 1, hx - 1 + i * 2, top - 1, hx - 4 + i * 3, top + 5 + i + k, ac); break;
    case "sprout": cv.Line(hx, top, hx, top + 4, H("#3E8E3A")); cv.Ellipse(hx - 3, top + 5, 3.5, 2, H("#5BC14F")); cv.Ellipse(hx + 3, top + 6, 3.5, 2, H("#5BC14F")); break;
    case "flame": cv.Tri(hx - 4, top - 1, hx + 4, top - 1, hx + 1, top + 8 + k * 2, H("#F28C28")); cv.Tri(hx - 2, top - 1, hx + 2, top - 1, hx, top + 5 + k, H("#FFD54F")); break;
    case "fin": cv.Tri(hx - 4, top - 1, hx + 4, top - 1, hx + 3, top + 7 + k, ac); break;
    case "spikes": for (let i = -1; i <= 1; i++) cv.Tri(hx + i * 4 - 2, top - 1, hx + i * 4 + 2, top - 1, hx + i * 4, top + 4 + k - Math.abs(i), ac); break;
    case "tuft": for (const [ox, h] of [[-2, 4], [0, 6], [2, 4]]) cv.Line(hx + ox, top, hx + ox * 2, top + h + k, ac); break;
    case "crystal": cv.Tri(hx - 3, top - 1, hx + 3, top - 1, hx, top + 8 + k * 2, lightOf(ac, 0.4)); cv.Line(hx, top, hx, top + 6 + k, lightOf(ac, 0.7)); break;
    case "halo": cv.Ring(hx, top + 5, 6 + k, 2, H("#FFE27A")); break;
    case "bolt": cv.Line(hx - 1, top, hx + 2, top + 4, H("#FFD23F")); cv.Line(hx + 2, top + 4, hx - 1, top + 5, H("#FFD23F")); cv.Line(hx - 1, top + 5, hx + 3, top + 10 + k, H("#FFD23F")); cv.Line(hx, top, hx + 3, top + 4, H("#FFD23F")); break;
  }
  if (A.leafTop) for (const [ox, h] of [[-6, 6], [0, 9], [6, 6]]) cv.Tri(hx + ox - 3, A.backY - 2, hx + ox + 3, A.backY - 2, hx + ox, A.backY + h + k, H("#4FAE4A"));
  if (A.antennaDefault && !d.crown) for (const s of [-1, 1]) { cv.Line(hx + s * 2, top, hx + s * 6, top + 6, dk); cv.Set(hx + s * 6, top + 7, ac); }
}

// ---------------- pattern on the body (after shading, so the pattern is shaded too) ----------------
function pattern(cv, d, A, m, ac, dk, lt, box, back) {
  const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, w = x1 - x0 + 1, h = y1 - y0 + 1;
  const sh = shadeOf(m, 0.82), hl = lightOf(m, 0.28);
  const put = (x, y, c) => { const p = cv.Get(x, y); if (same(p, m)) cv.Set(x, y, c); else if (same(p, sh)) cv.Set(x, y, shadeOf(c, 0.82)); else if (same(p, hl)) cv.Set(x, y, lightOf(c, 0.28)); };
  const ell = (ex, ey, rx, ry, c) => { for (let y = Math.floor(ey - ry); y <= Math.ceil(ey + ry); y++) for (let x = Math.floor(ex - rx); x <= Math.ceil(ex + rx); x++) { const a = (x + 0.5 - ex) / rx, b = (y + 0.5 - ey) / ry; if (a * a + b * b <= 1) put(x, y, c); } };
  switch (back && d.pat === "belly" ? "none" : d.pat) {
    case "belly": ell(A.backX, y0 + h * 0.38, w * 0.22, h * 0.24, lt); break;
    case "spots": for (let i = 0; i < 7; i++) ell(x0 + ((i * 37 + 11) % w), y0 + ((i * 23 + 7) % h), 1.6, 1.4, ac); break;
    case "stripes": for (let x = x0; x <= x1; x++) if (((x - x0) % 6) < 2) for (let y = y0; y <= y1; y++) put(x, y, dk); break;
    case "bands": for (let y = y0; y <= y1; y++) if (((y - y0) % 6) < 2) for (let x = x0; x <= x1; x++) put(x, y, ac); break;
    case "split": for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x > cx + (y - y0) * 0.3) put(x, y, ac); break;
    case "chevrons": for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (((y + Math.abs(x - cx)) % 7) < 2) put(x, y, ac); break;
    case "rings": for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const r = Math.hypot(x - cx, y - (y0 + h / 2)); if (r % 6 < 1.4) put(x, y, ac); } break;
    case "socks": for (let y = 0; y < y0 + h * 0.25; y++) for (let x = x0; x <= x1; x++) put(x, y, lt); break;
  }
}

// ---------------- face ----------------
function face(cv, d, A, dk, iris) {
  const white = H("#FFFFFF"), black = H("#1A1A1A");
  const cx = A.hx - (["fox", "lizard", "shell"].includes(d.arch) && !A.frog ? 2 : 0), ey = A.frog ? T(A.hy + A.hry + 3) : T(A.hy + (A.faceOnBody ? A.hry * 0.25 : 1)), sp = Math.max(3, Math.min(6, T(A.hrx * 0.5)));
  if (A.stalkEyes) {
    for (const s of [-1, 1]) { cv.Line(cx + s * 4, ey, cx + s * 5, ey + 5, dk); cv.Ellipse(cx + s * 5, ey + 7, 2.5, 2.5, white); cv.Rect(cx + s * 5 - 1, ey + 6, cx + s * 5, ey + 7, black); }
  } else {
    for (const s of [-1, 1]) {
      const ex = T(cx + s * sp);
      switch (d.eyes) {
        case "big": cv.Ellipse(ex, ey, 3, 3.6, black); cv.Ellipse(ex, ey - 0.5, 2.2, 2.6, iris); cv.Rect(ex - 1, ey - 2, ex, ey - 1, black); cv.Set(ex - 1, ey + 1, white); cv.Set(ex, ey + 1, white); cv.Set(ex + 1, ey - 2, white); break;
        case "sleepy": cv.Rect(ex - 2, ey, ex + 2, ey, black); cv.Set(ex - 3, ey + 1, black); cv.Set(ex + 3, ey + 1, black); break;
        case "fierce": cv.Ellipse(ex, ey, 2.6, 2.4, white); cv.Rect(ex - 1, ey - 1, ex, ey + 1, black); cv.Line(ex - 3 * s * -1, ey + 3, ex + 3 * s * -1, ey + 1, black); break;
        case "visor": cv.Rect(ex - 3, ey - 1, ex + 3, ey + 1, H("#7FE7FF")); cv.Rect(ex - 3, ey, ex + 3, ey, H("#C8F6FF")); break;
        case "dot": cv.Rect(ex - 1, ey - 1, ex, ey, black); break;
        case "glow": cv.Ellipse(ex, ey, 2.5, 2.5, H("#FFF59D")); cv.Rect(ex, ey - 1, ex, ey + 1, H("#F57F17")); break;
        default: cv.Ellipse(ex, ey, 2.5, 3, black); cv.Ellipse(ex, ey - 0.5, 1.6, 2, iris); cv.Set(ex - 1, ey, white); cv.Set(ex - 1, ey + 1, white);
      }
    }
  }
  if ((d.stage || 1) === 1 && (d.eyes === "big" || d.eyes === "normal") && !A.stalkEyes) for (const s2 of [-1, 1]) cv.Ellipse(cx + s2 * (sp + 3), ey - 3, 1.8, 1.1, new Color32(255, 140, 150, 200));
  if (A.beak) { cv.Tri(cx - 2, ey - 2, cx + 2, ey - 2, cx, ey - 6, H("#F2A33A")); return; }
  const my = ey - 4 - (A.hry > 7 ? 1 : 0);
  if (d.mouth === 1) { cv.Set(cx - 1, my, dk); cv.Set(cx + 1, my, dk); cv.Set(cx, my - 1, dk); cv.Tri(cx - 2, my, cx - 1, my, cx - 1.5, my - 2, H("#FFFFFF")); cv.Tri(cx + 1, my, cx + 2, my, cx + 1.5, my - 2, H("#FFFFFF")); }   // fangs
  else if (d.mouth === 2) { cv.Ellipse(cx, my, 1.6, 1.2, H("#3A1E1E")); }   // little o
  else { cv.Set(cx - 2, my + 1, dk); cv.Set(cx - 1, my, dk); cv.Set(cx, my, dk); cv.Set(cx + 1, my, dk); cv.Set(cx + 2, my + 1, dk); }
}

// ---------------- light and shade on the main colour ----------------
function shade(cv, m, dk, lt) {
  let x0 = 48, y0 = 48, x1 = -1, y1 = -1;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (same(cv.Get(x, y), m)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return [0, 0, 47, 47];
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const sh = shadeOf(m, 0.82), hl = lightOf(m, 0.28);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!same(cv.Get(x, y), m)) continue;
    const t = (x - x0) / w * 0.45 + (y1 - y) / h * 0.55;
    // an edge pixel facing down or right gets the shade too
    const edge = !same(cv.Get(x + 1, y), m) && cv.Get(x + 1, y).a === 0 || !same(cv.Get(x, y - 1), m) && cv.Get(x, y - 1).a === 0;
    if (t > 0.66 || (edge && t > 0.45)) cv.Set(x, y, sh);
    else if (t < 0.2) cv.Set(x, y, hl);
  }
  return [x0, y0, x1, y1];
}


// ---------------- the eight legends: hand-designed, filling the frame ----------------
// Each is inspired by a classic kind of legendary creature, made our own. Returns where the eyes go.
function serp(cv, pts, r, c) { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; for (let t = 0; t <= 1; t += 0.12) { const rr = typeof r === "function" ? r((i + t) / (pts.length - 1)) : r; cv.Ellipse(ax + (bx - ax) * t, ay + (by - ay) * t, rr, rr, c); } } }
export const LEGEND_ART = {
  // Lumivale: a sky serpent of amethyst and moonlight. Crystal horns, crescent-moon fins, a starry belly.
  Lumivale(cv, M, AC, dk, lt) {
    const path = [[3, 7], [9, 4], [17, 4], [24, 7], [29, 12], [30, 18], [26, 23], [19, 25], [13, 28], [12, 33], [16, 37], [23, 38]];
    const silver = AC, glint = lightOf(AC, 0.6);
    for (const s2 of [-1, 1]) {   // crescent wing-fins off the middle of the coil
      cv.Tri(26, 21, 26 + s2 * 0 + 16, 30, 40, 18, silver); cv.Tri(28, 21, 44, 27, 40, 19, glint);
      break;
    }
    cv.Tri(14, 27, 2, 36, 6, 24, silver); cv.Tri(13, 27, 3, 34, 6, 26, glint);
    for (let i = 1; i < path.length - 2; i += 2) { const [x, y] = path[i]; cv.Tri(x - 2, y + 3, x + 2, y + 3, x - 1, y + 7, silver); }
    serp(cv, path, (t) => 2.6 + t * 2.6, M);
    serp(cv, path.slice(2, 10).map(([x, y]) => [x - 1, y - 2]), 1.3, lt);                     // pale belly line
    cv.Tri(3, 7, 0, 13, 6, 9, silver); cv.Tri(3, 7, 0, 1, 6, 5, silver);                         // crescent-moon tail fin
    cv.Ellipse(29, 39, 8, 5, M); cv.Tri(33, 36, 33, 42, 45, 38, M); cv.Tri(34, 36, 44, 37, 34, 33, dk);   // head, snout and jaw
    cv.Tri(24, 41, 29, 43, 11, 47, glint); cv.Tri(27, 43, 32, 44, 18, 47, silver);              // long crystal horns sweeping back
    cv.Tri(30, 34, 35, 34, 26, 29, silver);                                                       // cheek fin
    cv.Line(18, 26, 15, 22, dk); cv.Line(25, 22, 24, 18, dk);                                    // little claws
    for (const [x, y] of [[20, 7], [28, 14], [23, 24], [14, 31], [20, 38]]) { cv.Set(x, y, H("#FFF3B0")); cv.Set(x + 1, y, H("#FFE27A")); }
    return { eyes: [[33, 40]], fierce: true };
  },
  // Nocturnis: a shadow of the long night. Tattered wings, a black sun ring, one burning eye.
  Nocturnis(cv, M, AC, dk, lt) {
    cv.Ring(24, 30, 15, 15, AC); cv.Ring(24, 30, 14, 14, AC);
    for (const s of [-1, 1]) { cv.Tri(24, 24, 24 + s * 22, 40, 24 + s * 18, 10, dk); for (let i = 0; i < 3; i++) cv.Tri(24 + s * (10 + i * 4), 14 + i * 2, 24 + s * (13 + i * 4), 14 + i * 2, 24 + s * (11 + i * 4), 6 + i * 3, dk); }
    cv.Ellipse(24, 24, 7, 10, M); cv.Tri(18, 18, 30, 18, 24, 2, M); cv.Tri(20, 14, 23, 14, 17, 4, M); cv.Tri(25, 14, 28, 14, 31, 4, M);
    cv.Ellipse(24, 36, 6, 6, M); cv.Tri(19, 39, 22, 40, 16, 47, M); cv.Tri(26, 40, 29, 39, 32, 47, M);
    cv.Tri(20, 26, 28, 26, 24, 20, AC);
    return { eyes: [[22, 37], [26, 37]], glow: true };
  },
  // Solarmane: a lion of the sunrise with a blazing mane and a crown of rays.
  Solarmane(cv, M, AC, dk, lt) {
    for (const [lx, l] of [[14, 0], [19, 0], [31, 0], [36, 0]]) cv.Rect(lx - 2, 2, lx + 1, 12, dk);
    cv.Ellipse(27, 15, 14, 7, M); cv.Line(41, 16, 46, 24, M); cv.Line(41, 17, 46, 25, M); cv.Ellipse(46, 26, 2, 3, H("#F28C28"));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; cv.Tri(14 + Math.cos(a) * 4, 28 + Math.sin(a) * 4, 14 + Math.cos(a + 0.4) * 4, 28 + Math.sin(a + 0.4) * 4, 14 + Math.cos(a + 0.2) * 13, 28 + Math.sin(a + 0.2) * 13, i % 2 ? H("#F28C28") : AC); }
    cv.Ellipse(14, 28, 9, 8, H("#FFB547")); cv.Ellipse(13, 26, 6, 5, M); cv.Ellipse(9, 24, 3, 2, lt);
    return { eyes: [[11, 28], [16, 28]], fierce: true };
  },
  // Stormcrown: a thunderbird with jagged wings and a crown of lightning.
  Stormcrown(cv, M, AC, dk, lt) {
    for (const s of [-1, 1]) { cv.Tri(24, 22, 24 + s * 23, 38, 24 + s * 8, 14, M); for (let i = 0; i < 4; i++) cv.Tri(24 + s * (9 + i * 4), 20 + i * 4, 24 + s * (13 + i * 4), 21 + i * 4, 24 + s * (12 + i * 4), 14 + i * 3, AC); }
    cv.Ellipse(24, 20, 6, 9, M); cv.Tri(20, 12, 28, 12, 24, 2, AC); cv.Tri(21, 8, 24, 8, 18, 3, AC); cv.Tri(24, 8, 27, 8, 30, 3, AC);
    cv.Ellipse(24, 32, 6, 5, M); cv.Tri(26, 30, 26, 33, 33, 30, H("#F2A33A"));
    for (const [x, h] of [[19, 6], [24, 9], [29, 6]]) { cv.Line(x, 36, x + 2, 36 + h * 0.5, H("#FFE14D")); cv.Line(x + 2, 36 + h * 0.5, x, 36 + h * 0.6, H("#FFE14D")); cv.Line(x, 36 + h * 0.6, x + 2, 36 + h, H("#FFE14D")); }
    return { eyes: [[22, 33], [26, 33]], fierce: true };
  },
  // Glaciel: an ancient titan of ice and steel, studded with glowing core lights.
  Glaciel(cv, M, AC, dk, lt) {
    cv.Rect(12, 2, 19, 8, dk); cv.Rect(29, 2, 36, 8, dk);
    cv.Rect(11, 8, 37, 30, M); cv.Tri(11, 30, 37, 30, 24, 40, M);
    for (const s of [-1, 1]) { cv.Ellipse(24 + s * 17, 22, 5, 8, M); cv.Tri(24 + s * 15, 14, 24 + s * 20, 14, 24 + s * 19, 4, lightOf(AC, 0.5)); cv.Tri(24 + s * 14, 29, 24 + s * 20, 30, 24 + s * 23, 40, lightOf(M, 0.5)); }
    for (const [x, y] of [[17, 15], [24, 12], [31, 15], [24, 20]]) { cv.Ellipse(x, y, 2, 2, AC); cv.Set(x, y, H("#FFFFFF")); }
    cv.Tri(18, 38, 30, 38, 24, 47, lightOf(M, 0.6));
    cv.Rect(15, 33, 33, 35, H("#1E2A4A")); cv.Rect(18, 34, 30, 34, H("#9FF3FF"));   // glowing visor
    return { eyes: [], none: true };
  },
  // Terragon: an armoured earth dragon with plated back and molten seams.
  Terragon(cv, M, AC, dk, lt) {
    for (const lx of [12, 18, 30, 36]) cv.Rect(lx - 2, 2, lx + 2, 10, dk);
    cv.Ellipse(26, 14, 15, 8, M); cv.Line(40, 12, 47, 6, M); cv.Line(40, 13, 47, 7, M); cv.Line(40, 14, 46, 8, M);
    for (let i = 0; i < 5; i++) cv.Tri(16 + i * 5, 20, 21 + i * 5, 20, 18 + i * 5, 28 + (i % 2) * 3, AC);
    cv.Ellipse(10, 22, 7, 6, M); cv.Tri(4, 20, 4, 24, -1, 21, M); cv.Tri(7, 26, 11, 27, 6, 34, H("#F2E8C9")); cv.Tri(11, 27, 14, 26, 15, 33, H("#F2E8C9"));
    cv.Line(18, 10, 34, 10, H("#FF8A3D")); cv.Line(22, 16, 30, 13, H("#FF8A3D"));
    return { eyes: [[7, 23], [11, 23]], fierce: true };
  },
  // Verdantus: a forest stag whose antlers bloom with flowers.
  Verdantus(cv, M, AC, dk, lt) {
    for (const lx of [17, 21, 31, 35]) { cv.Line(lx, 2, lx, 15, dk); cv.Line(lx + 1, 2, lx + 1, 15, dk); }
    cv.Ellipse(26, 18, 11, 5, M); cv.Ellipse(16, 25, 3, 6, M);
    cv.Ellipse(14, 31, 5, 4, M); cv.Tri(10, 29, 10, 32, 6, 30, M);
    for (const s of [-1, 1]) { cv.Line(14 + s, 34, 14 + s * 8, 44, H("#8D6E4A")); cv.Line(14 + s * 4, 38, 14 + s * 10, 39, H("#8D6E4A")); cv.Line(14 + s * 6, 41, 14 + s * 4, 47, H("#8D6E4A")); for (const [fx, fy] of [[14 + s * 8, 45], [14 + s * 10, 40], [14 + s * 4, 47]]) { cv.Ellipse(fx, fy, 2, 2, H("#F7A8D0")); cv.Set(fx, fy, H("#FFE27A")); } }
    cv.Ellipse(37, 19, 3, 2, lt); for (const [x, y] of [[22, 20], [30, 21], [26, 16]]) cv.Ellipse(x, y, 1.5, 1.5, AC);
    return { eyes: [[12, 32], [16, 32]] };
  },
  // Abyssora: a leviathan of the midnight sea, with a great fin and glowing lures.
  Abyssora(cv, M, AC, dk, lt) {
    cv.Ellipse(22, 20, 17, 10, M); cv.Tri(36, 18, 47, 30, 47, 10, M); cv.Tri(18, 28, 26, 28, 20, 42, M);
    cv.Ellipse(20, 15, 13, 5, lightOf(M, 0.55));
    for (const s of [-1, 1]) cv.Tri(14 + s * 2, 14, 18 + s * 2, 14, 10 + s * 6, 6, dk);
    cv.Line(10, 28, 6, 36, AC); cv.Ellipse(6, 37, 2, 2, H("#B8FFF2")); cv.Line(14, 29, 13, 38, AC); cv.Ellipse(13, 39, 2, 2, H("#B8FFF2"));
    cv.Line(6, 16, 14, 17, dk);
    for (const [x, y] of [[26, 23], [31, 21], [21, 25]]) cv.Ellipse(x, y, 1.5, 1.5, AC);
    return { eyes: [[9, 21]], glow: true };
  },
};
function legendEyes(cv, info) {
  if (!info || info.none) return;
  for (const [x, y] of info.eyes) {
    if (info.glow) { cv.Ellipse(x, y, 2.5, 2, H("#FFF59D")); cv.Rect(x, y - 1, x, y, H("#F57F17")); }
    else { cv.Ellipse(x, y, 2.4, 2, H("#FFFFFF")); cv.Rect(x - 1, y - 1, x, y, H("#1A1A1A")); cv.Line(x - 2, y + 2, x + 2, y + 1, H("#1A1A1A")); }
  }
}


// ---------------- the starter lines: hand-designed like the legends ----------------
// Pokémon-style design: one animal + one element, a few bold signature features, a cream belly, and evolutions that
// really change shape (the final forms stand up). Returns where the eyes go: [x, y, style].
const CREAM = () => H("#F7E8C4");
const FLAME = () => H("#F28C28"), FLAME2 = () => H("#FFD54F");
function flame(cv, x, y, h, w) { cv.Tri(x - w, y, x + w, y, x + w * 0.3, y + h, FLAME()); cv.Tri(x - w * 0.5, y, x + w * 0.5, y, x, y + h * 0.6, FLAME2()); }
export const STARTER_ART = {
  // --- Grass: a hedgehog whose spines are leaves ---
  Thornling(cv, M, AC, dk, lt) {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i * 0.12); cv.Tri(24 + Math.cos(a - 0.12) * 8, 12 + Math.sin(a - 0.12) * 7, 24 + Math.cos(a + 0.12) * 8, 12 + Math.sin(a + 0.12) * 7, 24 + Math.cos(a) * 16, 12 + Math.sin(a) * 14, i % 2 ? AC : H("#5BC14F")); }
    cv.Ellipse(17, 3, 3.5, 2, dk); cv.Ellipse(31, 3, 3.5, 2, dk);
    cv.Ellipse(24, 12, 10, 8, M);
    cv.Ellipse(24, 11, 6, 5, CREAM());                                       // pale face
    cv.Ellipse(24, 10, 1.6, 1.1, dk);                                        // little nose
    cv.Line(24, 20, 24, 24, H("#3E8E3A")); cv.Ellipse(21, 25, 3, 1.6, H("#5BC14F")); cv.Ellipse(27, 25.5, 3, 1.6, H("#5BC14F"));   // sprout
    return [[20, 14, "big"], [28, 14, "big"]];
  },
  Thornback(cv, M, AC, dk, lt) {
    for (const lx of [14, 18, 31, 35]) cv.Rect(lx - 1, 2, lx + 1, 9, dk);
    cv.Line(38, 12, 44, 15, M); cv.Line(44, 15, 45, 20, M); cv.Tri(43, 19, 47, 21, 46, 26, H("#5BC14F"));   // vine tail with a leaf
    for (let i = 0; i < 6; i++) cv.Tri(17 + i * 4, 16, 21 + i * 4, 16, 18 + i * 4.5, 26 - Math.abs(i - 2.5) * 1.5, AC);   // leaf spines
    cv.Ellipse(26, 13, 13, 7, M); cv.Ellipse(26, 10, 9, 3, CREAM());
    cv.Ellipse(12, 18, 7.5, 6.5, M); cv.Ellipse(10, 16, 4.5, 3.5, CREAM()); cv.Ellipse(6, 16, 1.6, 1.2, dk);
    cv.Tri(11, 23, 15, 23, 13, 29, AC);
    return [[11, 19, "normal"]];
  },
  Thorncrest(cv, M, AC, dk, lt) {
    for (const lx of [12, 18, 32, 38]) cv.Rect(lx - 2, 2, lx + 2, 10, dk);
    cv.Ellipse(26, 15, 16, 9, M); cv.Ellipse(26, 11, 11, 3.5, CREAM());
    for (const [x, y, r] of [[18, 26, 6], [26, 29, 7], [34, 26, 6], [22, 33, 5], [31, 33, 5]]) cv.Ellipse(x, y, r, r * 0.8, H("#3E8E3A"));   // the leafy bush on its back
    for (const [x, y] of [[18, 28], [26, 32], [34, 28], [22, 35], [30, 36], [26, 26]]) { cv.Ellipse(x, y, 2.6, 2.2, H("#F48FB1")); cv.Set(x, y, H("#FFE27A")); }   // roses
    cv.Ellipse(10, 21, 8.5, 7, M); cv.Ellipse(8, 19, 5, 3.5, CREAM()); cv.Ellipse(3, 19, 1.8, 1.4, dk);
    cv.Tri(7, 27, 11, 27, 6, 34, AC); cv.Tri(11, 27, 15, 27, 15, 33, AC);    // leaf horns
    return [[9, 22, "fierce"]];
  },
  // --- Fire: a fox ---
  Cindercub(cv, M, AC, dk, lt) {
    cv.Ellipse(34, 12, 4, 7, M); flame(cv, 36, 17, 10, 3.5);                // tail curling up with an ember tip
    cv.Ellipse(19, 3, 3, 2, dk); cv.Ellipse(29, 3, 3, 2, dk);
    cv.Ellipse(24, 11, 8, 8, M); cv.Ellipse(24, 10, 5, 6, CREAM());
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 2, 29, 24 + s2 * 8, 28, 24 + s2 * 7, 38, M); cv.Tri(24 + s2 * 4, 30, 24 + s2 * 7, 29.5, 24 + s2 * 6.5, 35, dk); }   // big ears
    cv.Ellipse(24, 25, 8.5, 7, M); cv.Ellipse(24, 22, 4.5, 3, CREAM()); cv.Ellipse(24, 23, 1.6, 1.1, dk);
    flame(cv, 24, 31, 4, 2);                                                 // a little flame tuft
    return [[20, 26, "big"], [28, 26, "big"]];
  },
  Cinderfang(cv, M, AC, dk, lt) {
    for (const [lx, ly] of [[13, 0], [18, 0], [31, 0], [36, 0]]) { cv.Rect(lx - 1, 3, lx + 1, 11, M); flame(cv, lx, 1, 3, 2); }   // flaming paws
    cv.Ellipse(25, 15, 12, 6, M); cv.Ellipse(23, 12, 8, 3, CREAM());
    cv.Line(36, 17, 42, 22, M); cv.Line(36, 18, 42, 23, M); flame(cv, 43, 21, 12, 4);   // big flame tail
    cv.Ellipse(14, 20, 4, 4, CREAM());                                       // neck ruff
    cv.Ellipse(11, 25, 6, 5, M); cv.Tri(6, 24, 6, 27, 1, 24, M); cv.Ellipse(5, 24, 2, 1.5, CREAM());
    for (const ex of [9, 14]) cv.Tri(ex - 2, 28, ex + 1, 28, ex - 1, 34, M);
    return [[9, 26, "fierce"]];
  },
  Cindermaw(cv, M, AC, dk, lt) {
    flame(cv, 36, 10, 16, 4);                                                // flame tail behind
    cv.Rect(18, 2, 21, 11, M); cv.Rect(27, 2, 30, 11, M); cv.Rect(16, 2, 21, 3, dk); cv.Rect(27, 2, 32, 3, dk);
    cv.Ellipse(24, 18, 8, 9, M); cv.Ellipse(24, 16, 5, 6, CREAM());
    cv.Rect(19, 12, 29, 13, AC);                                             // belt
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 10, 20, 3, 6, M); cv.Ellipse(24 + s2 * 11, 13, 3.2, 3.2, AC); flame(cv, 24 + s2 * 11, 14, 5, 2); }   // flaming fists
    for (let i = 0; i < 5; i++) flame(cv, 17 + i * 3.5, 31, 7 + (i % 2) * 4, 2.2);   // flame mane
    cv.Ellipse(24, 32, 7.5, 6.5, M); cv.Ellipse(24, 29, 4, 2.6, CREAM()); cv.Ellipse(24, 30, 1.5, 1, dk);
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 3, 37, 24 + s2 * 7, 36, 24 + s2 * 7, 44, M);
    return [[21, 33, "fierce"], [27, 33, "fierce"]];
  },
  // --- Water: an otter ---
  Driplet(cv, M, AC, dk, lt) {
    cv.Tri(31, 6, 31, 9, 40, 5, AC);                                         // little fin tail
    cv.Ellipse(19, 3, 3, 2, dk); cv.Ellipse(29, 3, 3, 2, dk);
    cv.Ellipse(24, 11, 8, 8, M); cv.Ellipse(24, 10, 5, 6, CREAM());
    cv.Ellipse(24, 24, 8.5, 7.5, M); cv.Tri(20, 30, 28, 30, 25, 38, M);      // droplet-shaped head
    cv.Ellipse(24, 21, 5, 3.2, CREAM()); cv.Ellipse(24, 22, 1.6, 1.1, dk);
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 8, 28, 2, 2, M); cv.Line(24 + s2 * 3, 21, 24 + s2 * 8, 22, dk); }   // ears, whiskers
    return [[20, 25, "big"], [28, 25, "big"]];
  },
  Dripfin(cv, M, AC, dk, lt) {
    cv.Tri(37, 12, 47, 20, 47, 5, AC);                                       // fin tail
    cv.Ellipse(24, 12, 15, 6, M); cv.Ellipse(22, 9, 10, 2.6, CREAM());
    for (const lx of [14, 19, 28, 33]) { cv.Ellipse(lx, 4, 2.5, 3, M); cv.Ellipse(lx, 2, 3, 1.4, dk); }
    cv.Tri(20, 17, 30, 17, 26, 25, AC);                                      // back fin
    cv.Ellipse(9, 17, 7, 5.5, M); cv.Ellipse(7, 15, 4, 2.6, CREAM()); cv.Ellipse(3, 16, 1.5, 1.1, dk);
    cv.Tri(8, 21, 12, 21, 12, 27, AC);                                       // head fin
    cv.Line(5, 14, 0, 13, dk); cv.Line(5, 15, 0, 16, dk);                   // whiskers
    return [[8, 18, "normal"]];
  },
  Driptitan(cv, M, AC, dk, lt) {
    cv.Tri(33, 4, 45, 10, 44, 0, AC);                                        // tail fin
    cv.Rect(17, 2, 21, 10, M); cv.Rect(27, 2, 31, 10, M); cv.Rect(15, 2, 21, 3, dk); cv.Rect(27, 2, 33, 3, dk);
    cv.Ellipse(24, 19, 10, 10, M); cv.Ellipse(24, 17, 6, 7, CREAM());
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 7, 26, 24 + s2 * 15, 27, 24 + s2 * 11, 32, lightOf(AC, 0.5)); cv.Ellipse(24 + s2 * 12, 18, 3.5, 7, M); }   // ice pauldrons, arms
    cv.Ellipse(36, 15, 6, 8, lightOf(AC, 0.3)); cv.Ring(36, 15, 3.5, 5, shadeOf(AC, 0.7));   // shell shield
    cv.Ellipse(24, 33, 8, 6.5, M); cv.Ellipse(24, 30, 5, 3, CREAM()); cv.Ellipse(24, 31, 1.6, 1.1, dk);
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 2, 29, 24 + s2 * 4, 29, 24 + s2 * 3, 24, H("#EAF8FF"));   // ice tusks
    cv.Tri(20, 38, 28, 38, 24, 46, lightOf(AC, 0.5)); cv.Line(24, 39, 24, 44, H("#EAF8FF"));   // ice crest
    return [[21, 34, "fierce"], [27, 34, "fierce"]];
  },
};
function bespokeEyes(cv, eyes, iris) {
  const white = H("#FFFFFF"), black = H("#1A1A1A");
  for (const [x, y, st] of eyes) {
    if (st === "big") { cv.Ellipse(x, y, 2.2, 2.8, black); cv.Set(x - 1, y + 1, white); cv.Set(x, y + 1, white); cv.Set(x - 1, y, white); cv.Set(x + 1, y - 1, H("#9AA0B4")); }
    else if (st === "glowy") { cv.Ellipse(x, y, 2, 2, H("#FFF59D")); cv.Set(x, y, H("#F57F17")); }
    else if (st === "fierce") { cv.Ellipse(x, y, 2.2, 2, white); cv.Rect(x - 1, y - 1, x, y, black); cv.Line(x - 2, y + 2, x + 2, y + 1, black); }
    else { cv.Ellipse(x, y, 1.8, 2.2, black); cv.Set(x - 1, y + 1, white); cv.Set(x - 1, y, white); }
  }
}


// ---------------- hand-designed families, batch 1 (MonDex 10-45) ----------------
// One function per family: f(cv, M, AC, dk, lt, st, n) where st is the stage (1..n). The body keeps its idea and grows;
// only some families change shape. Returns the eyes as [x, y, style] like STARTER_ART.
const WHITE = () => H("#FFFFFF"), BEAK = () => H("#F2A33A"), BONE = () => H("#F2E8C9");
function g3(st, n, a, b, c) { const t = n <= 1 ? 1 : (st - 1) / (n - 1); return t < 0.5 ? a + (b - a) * t * 2 : b + (c - b) * (t - 0.5) * 2; }
export const FAMILY_ART = {
  Ripplefin(cv, M, AC, dk, lt, st, n) {   // a koi with ribbon fins -> a jagged shark-fish
    const big = st > 1, cx = 22, cy = 20, rx = big ? 15 : 12, ry = big ? 8 : 7;
    if (big) { cv.Tri(cx + rx - 2, cy, 47, cy + 11, 47, cy - 11, M); cv.Tri(cx - 4, cy + ry - 1, cx + 6, cy + ry - 1, cx + 5, cy + ry + 9, M); for (let i = 0; i < 3; i++) cv.Tri(cx - 6 + i * 5, cy - ry + 1, cx - 3 + i * 5, cy - ry + 1, cx - 6 + i * 5, cy - ry - 4, dk); }
    else { cv.Tri(cx + rx - 2, cy, 44, cy + 9, 44, cy - 9, AC); cv.Tri(cx + rx, cy, 41, cy + 5, 41, cy - 5, lightOf(AC, 0.4)); cv.Ellipse(cx + 2, cy - ry - 2, 5, 2, AC); cv.Ellipse(cx + 2, cy + ry + 2, 5, 2, AC); }
    cv.Ellipse(cx, cy, rx, ry, M); cv.Ellipse(cx - 2, cy - 3, rx - 4, ry - 4, CREAM());
    if (big) { for (let i = 0; i < 3; i++) cv.Line(cx + i * 4, cy + ry - 1, cx + i * 4 + 2, cy + 2, dk); cv.Tri(cx - rx + 2, cy - 2, cx - rx + 4, cy - 2, cx - rx + 3, cy - 4, WHITE()); cv.Tri(cx - rx + 5, cy - 2, cx - rx + 7, cy - 2, cx - rx + 6, cy - 4, WHITE()); }
    else for (const [x, y] of [[cx + 3, cy + 3], [cx + 7, cy - 1]]) cv.Ellipse(x, y, 2, 1.6, AC);
    return [[cx - rx + 5, cy + 2, big ? "fierce" : "big"]];
  },
  Surfpip(cv, M, AC, dk, lt, st, n) {   // a seal pup riding a wave -> a horned narwhal-seal
    const big = st > 1, w = big ? 15 : 11;
    for (let x = 4; x < 44; x++) { const h = 4 + Math.sin(x * 0.35) * 1.5; cv.Rect(x, 2, x, h, AC); }
    cv.Tri(36, 6, 30, 14, 46, 14, lightOf(AC, 0.5));
    cv.Ellipse(24, 10 + (big ? 2 : 0), w, big ? 7 : 6, M); cv.Ellipse(36 + (big ? 4 : 2), 9, 5, 3, M); cv.Tri(40 + (big ? 4 : 2), 9, 46, 13, 46, 5, M);
    cv.Ellipse(14, 18 + (big ? 3 : 0), big ? 8 : 7, big ? 7 : 6, M); cv.Ellipse(12, 15 + (big ? 3 : 0), 4.5, 3, CREAM()); cv.Ellipse(9, 16 + (big ? 3 : 0), 1.5, 1.1, dk);
    cv.Ellipse(20, 6, 4, 2, dk);
    if (big) { cv.Tri(9, 25, 12, 25, 4, 38, BONE()); cv.Line(10, 26, 6, 35, H("#C9BA8E")); }
    return [[12, big ? 22 : 19, big ? "normal" : "big"], [17, big ? 22 : 19, big ? "normal" : "big"]];
  },
  Kelpkit(cv, M, AC, dk, lt, st, n) {   // a seahorse with kelp fronds -> a kelp-maned seahorse knight
    const f = g3(st, n, 0.75, 0.95, 1.15), cx = 24;
    cv.Ellipse(cx + 4 * f, 6, 4 * f, 3 * f, M); cv.Ellipse(cx + 6 * f, 9, 2, 2, lt);   // curled tail
    cv.Ellipse(cx + 1, 10 * f + 2, 5 * f, 6 * f, M);
    cv.Ellipse(cx, 20 * f + 2, 7 * f, 8 * f, M); cv.Ellipse(cx - 2 * f, 19 * f + 2, 4 * f, 6 * f, CREAM());
    for (let i = 0; i < 3 + st; i++) cv.Tri(cx + 6 * f, 12 * f + i * 4 * f, cx + 6 * f, 15 * f + i * 4 * f, cx + 13 * f, 13 * f + i * 4 * f, AC);   // kelp fronds down its back
    cv.Ellipse(cx - 1, 31 * f + 2, 6 * f, 5 * f, M); cv.Tri(cx - 5 * f, 30 * f + 2, cx - 5 * f, 33 * f + 2, cx - 13 * f, 30 * f + 2, M);   // long snout
    cv.Tri(cx + 1, 35 * f + 2, cx + 5 * f, 35 * f + 2, cx + 4 * f, 40 * f + 2, AC);
    if (st === n && n > 1) { cv.Ellipse(cx - 9, 18, 4, 7, lightOf(AC, 0.4)); cv.Line(cx - 9, 12, cx - 9, 24, shadeOf(AC, 0.7)); }   // a kelp shield
    return [[cx - 1, 32 * f + 2, st === n && n > 1 ? "fierce" : "big"]];
  },
  Puddlelet(cv, M, AC, dk, lt, st, n) {   // a tadpole -> a horned frog -> a bullfrog guarding with a lily-pad shield
    if (st === 1) {
      cv.Tri(30, 12, 45, 18, 45, 6, lightOf(M, 0.4)); cv.Line(30, 12, 44, 12, M);
      cv.Ellipse(22, 13, 10, 9, M); cv.Ellipse(21, 10, 6, 4, CREAM());
      return [[18, 15, "big"], [25, 15, "big"]];
    }
    const big = st === 3, bx = 24, by = big ? 13 : 11, rx = big ? 15 : 12, ry = big ? 9 : 7;
    cv.Ellipse(bx - rx + 2, 4, 6, 3, M); cv.Ellipse(bx + rx - 2, 4, 6, 3, M);
    cv.Ellipse(bx, by, rx, ry, M); cv.Ellipse(bx, by - 3, rx - 5, ry - 4, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(bx + s2 * 6, by + ry, 4.5, 4.5, M);
    cv.Line(bx - 5, by + 1, bx + 5, by + 1, dk);
    cv.Tri(bx - 2, by + ry + 3, bx + 2, by + ry + 3, bx, by + ry + 9, BONE());   // the horn
    if (big) { cv.Ellipse(bx + rx + 2, by + 1, 6, 8, H("#5BC14F")); cv.Tri(bx + rx + 2, by + 1, bx + rx + 8, by + 5, bx + rx + 8, by - 3, shadeOf(H("#5BC14F"), 0.8)); }
    return [[bx - 6, by + ry + 1, big ? "fierce" : "normal"], [bx + 6, by + ry + 1, big ? "fierce" : "normal"]];
  },
  Splashbud(cv, M, AC, dk, lt, st, n) {   // a duckling -> a long-necked swan-duck with a splash tail
    const big = st > 1;
    for (const x of [19, 27]) { cv.Line(x, 2, x, 6, BEAK()); cv.Rect(x - 2, 2, x + 2, 2, BEAK()); }
    if (big) { for (const [x, y, h] of [[36, 12, 8], [40, 14, 6], [33, 15, 7]]) cv.Tri(x - 2, y, x + 2, y, x + 1, y + h, lightOf(AC, 0.5)); }
    cv.Ellipse(24, 12, big ? 13 : 10, big ? 7 : 7, M); cv.Ellipse(21, 10, 6, 3.5, CREAM());
    cv.Ellipse(30, 13, 6, 3.5, AC);                                            // a wing
    if (big) { cv.Ellipse(14, 20, 2.5, 6, M); cv.Ellipse(15, 29, 6, 5, M); cv.Tri(10, 28, 10, 30, 3, 28, BEAK()); return [[13, 30, "normal"]]; }
    cv.Ellipse(17, 22, 7, 6.5, M); cv.Tri(11, 20, 11, 23, 5, 21, BEAK()); cv.Tri(16, 28, 19, 28, 18, 31, AC);
    return [[15, 23, "big"], [20, 23, "big"]];
  },
  Coralling(cv, M, AC, dk, lt, st, n) {   // a coral polyp blob -> a coral-crusted hippo
    if (st === 1) {
      for (const [x, h] of [[18, 10], [24, 14], [30, 9]]) { cv.Rect(x - 1, 14, x + 1, 14 + h, AC); cv.Ellipse(x, 14 + h, 2.5, 2.5, lightOf(AC, 0.3)); }
      cv.Ellipse(24, 10, 11, 8, M); cv.Rect(14, 2, 34, 6, M); cv.Ellipse(24, 8, 6, 4, CREAM());
      return [[20, 11, "big"], [28, 11, "big"]];
    }
    for (const lx of [13, 19, 31, 37]) cv.Rect(lx - 2, 2, lx + 2, 8, dk);
    cv.Ellipse(26, 13, 15, 9, M); cv.Ellipse(26, 10, 10, 4, CREAM());
    for (const [x, h] of [[22, 8], [28, 11], [34, 7]]) { cv.Rect(x - 1, 20, x + 1, 20 + h, AC); cv.Line(x, 22, x + 3, 25 + h * 0.4, AC); cv.Ellipse(x, 20 + h, 2.5, 2.5, lightOf(AC, 0.3)); }
    cv.Ellipse(10, 15, 9, 8, M); cv.Ellipse(6, 12, 6, 4.5, lightOf(M, 0.3)); cv.Ellipse(3, 13, 1.2, 1, dk); cv.Ellipse(7, 13, 1.2, 1, dk);
    for (const s2 of [-1, 1]) cv.Ellipse(10 + s2 * 5, 22, 2, 2, M);
    return [[8, 18, "fierce"], [13, 18, "fierce"]];
  },
  Brookkin(cv, M, AC, dk, lt, st, n) {   // an axolotl with frilly gills -> a salamander -> a mud crocodile
    const f = g3(st, n, 0.8, 1, 1.2), by = 8 * f + 2, rx = 12 * f, croc = st === n && n > 2;
    for (const lx of [24 - rx + 4, 24 - rx + 8, 24 + rx - 7, 24 + rx - 3]) cv.Rect(lx - 1, 2, lx + 1, by - 2, dk);
    cv.Line(24 + rx - 2, by, 46, by + (croc ? -2 : 4), M); cv.Line(24 + rx - 2, by + 1, 46, by + (croc ? -1 : 5), M); cv.Line(24 + rx - 2, by + 2, 44, by + (croc ? 0 : 6), M);
    cv.Ellipse(24, by, rx, 5 * f, M); cv.Ellipse(24, by - 2, rx - 3, 2.5 * f, CREAM());
    if (croc) for (let i = 0; i < 6; i++) cv.Tri(14 + i * 4, by + 4, 17 + i * 4, by + 4, 15 + i * 4, by + 8, AC);
    const hx = 24 - rx - 1, hy = by + 4 * f;
    if (croc) { cv.Ellipse(hx, hy, 7, 4, M); cv.Rect(hx - 12, hy - 3, hx - 2, hy, M); for (let i = 0; i < 4; i++) cv.Tri(hx - 11 + i * 3, hy, hx - 9 + i * 3, hy, hx - 10 + i * 3, hy - 2, WHITE()); }
    else { cv.Ellipse(hx, hy, 7 * f, 5.5 * f, M); cv.Ellipse(hx, hy - 2, 4.5 * f, 2.5 * f, CREAM()); for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) cv.Ellipse(hx + s2 * (7 * f + 1), hy + 3 - i * 2.5, 2.4, 1.2, AC); }
    return croc ? [[hx - 1, hy + 2, "fierce"]] : [[hx - 3, hy + 1, st === 1 ? "big" : "normal"], [hx + 3, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Nettlepip(cv, M, AC, dk, lt, st, n) {   // a jellyfish -> stinging tentacles -> a jelly sea-dragon
    const f = g3(st, n, 0.7, 0.9, 1.1), cy = 30 * f + 4, r = 11 * f;
    for (let i = 0; i < 4 + st; i++) { const x = 24 - r + 3 + i * ((r * 2 - 6) / (3 + st)); for (let y = 3; y < cy - 3; y++) { cv.Set(T(x + Math.sin(y * 0.5 + i * 1.3) * 2), y, AC); if (st > 1) cv.Set(T(x + 1 + Math.sin(y * 0.5 + i * 1.3) * 2), y, AC); } cv.Ellipse(x + Math.sin(3 * 0.5 + i * 1.3) * 2, 3, 1.5, 1.5, lightOf(AC, 0.4)); }
    cv.Ellipse(24, cy, r, r * 0.8, M); cv.Rect(24 - r + 1, cy - 3, 24 + r - 1, cy - 1, M); cv.Ellipse(24 - r * 0.3, cy + r * 0.35, r * 0.35, r * 0.2, lightOf(M, 0.6));
    if (st === n && n > 2) { for (const s2 of [-1, 1]) cv.Tri(24 + s2 * (r - 2), cy + 2, 24 + s2 * (r + 9), cy + 10, 24 + s2 * (r + 3), cy - 6, AC); cv.Tri(20, cy + r * 0.7, 28, cy + r * 0.7, 24, cy + r * 0.7 + 7, AC); }
    return [[24 - 4 * f, cy - 1, st === 1 ? "big" : "fierce"], [24 + 4 * f, cy - 1, st === 1 ? "big" : "fierce"]];
  },
  Sparkbeetle(cv, M, AC, dk, lt, st, n) {   // a round spark beetle -> a stag beetle with lightning horns
    const big = st > 1, cx = 26, cy = big ? 15 : 12, rx = big ? 14 : 11, ry = big ? 10 : 8;
    for (const lx of [-6, 0, 6]) { cv.Line(cx + lx - 2, cy - 5, cx + lx - 5, 2, H("#2B2B2B")); cv.Line(cx + lx + 2, cy - 5, cx + lx + 5, 2, H("#2B2B2B")); }
    if (big) for (const s2 of [-1, 1]) cv.Ellipse(cx + s2 * 7, cy + 9, 8, 4, new Color32(225, 245, 255, 170));
    cv.Ellipse(cx, cy, rx, ry, M); cv.Line(cx, cy - ry + 1, cx, cy + ry - 1, H("#2B2B2B"));
    for (const [x, y] of [[cx - 6, cy + 2], [cx + 5, cy + 3], [cx - 4, cy - 4], [cx + 6, cy - 3]]) cv.Ellipse(x, y, 2, 2, H("#2B2B2B"));
    const hx = cx - rx + 1, hy = cy + 2;
    cv.Ellipse(hx, hy, 6, 5, H("#2B2B2B"));
    if (big) for (const s2 of [-1, 1]) { cv.Line(hx - 2, hy + s2 * 3, hx - 9, hy + s2 * 7, H("#FFE14D")); cv.Line(hx - 9, hy + s2 * 7, hx - 7, hy + s2 * 9, H("#FFE14D")); cv.Line(hx - 7, hy + s2 * 9, hx - 12, hy + s2 * 13, H("#FFE14D")); }
    else for (const s2 of [-1, 1]) { cv.Line(hx - 1, hy + 3, hx - 4 + s2 * 2, hy + 9, H("#2B2B2B")); cv.Ellipse(hx - 4 + s2 * 2, hy + 10, 2, 2, H("#FFE14D")); }
    return [[hx - 2, hy + 1, big ? "glowy" : "big"], [hx + 2, hy + 1, big ? "glowy" : "big"]];
  },
  Pebblit(cv, M, AC, dk, lt, st, n) {   // a pebble with feet -> a rock armadillo -> a boulder-backed titan
    if (st === 1) {
      cv.Ellipse(19, 3, 3.5, 2, dk); cv.Ellipse(29, 3, 3.5, 2, dk);
      cv.Ellipse(24, 12, 10, 9, M); cv.Ellipse(20, 16, 3, 2, lightOf(M, 0.35)); cv.Line(28, 6, 31, 10, dk); cv.Line(31, 10, 29, 13, dk);
      return [[20, 12, "big"], [28, 12, "big"]];
    }
    const big = st === 3, rx = big ? 17 : 13, ry = big ? 11 : 8;
    for (const lx of [24 - rx + 4, 24 - rx + 9, 24 + rx - 8, 24 + rx - 3]) cv.Rect(lx - 2, 2, lx + 1, 7, dk);
    cv.Ellipse(24, 6 + ry, rx, ry, M);
    for (let i = -2; i <= 2; i++) cv.Line(24 + i * rx * 0.33, 7, 24 + i * rx * 0.25, 6 + ry * 2 - 1, shadeOf(M, 0.7));   // armour bands
    if (big) for (const [x, y, r] of [[18, 26, 5], [27, 28, 6], [33, 24, 4]]) { cv.Ellipse(x, y, r, r * 0.8, AC); cv.Ellipse(x - 1, y + 1, r * 0.4, r * 0.3, lightOf(AC, 0.4)); }
    const hx = 24 - rx - 1, hy = 9 + (big ? 2 : 0);
    cv.Ellipse(hx, hy, 6, 5, M); cv.Tri(hx - 4, hy - 2, hx - 4, hy + 1, hx - 9, hy - 2, M); cv.Ellipse(hx - 1, hy + 4, 2, 2.5, AC);
    return [[hx - 1, hy + 1, big ? "fierce" : "normal"]];
  },
  Puffbun(cv, M, AC, dk, lt, st, n) {   // a fluffy bunny with a cotton tail -> an elegant hare with ribbon ears
    const big = st > 1;
    cv.Ellipse(33, 9, 4.5, 4.5, WHITE());                                    // cotton tail
    cv.Ellipse(18, 3, 5, 2.5, dk); cv.Ellipse(30, 3, 5, 2.5, dk);
    cv.Ellipse(24, 10, big ? 8 : 9, big ? 9 : 8, M); cv.Ellipse(24, 9, 5, 5, CREAM());
    for (const s2 of [-1, 1]) {
      const ex = 24 + s2 * 4, len = big ? 14 : 10;
      cv.Ellipse(ex + s2 * (big ? 3 : 1), 28 + len * 0.5, 2.6, len * 0.6, M); cv.Ellipse(ex + s2 * (big ? 3 : 1), 28 + len * 0.5, 1.3, len * 0.45, AC);
      if (big) cv.Line(ex + s2 * 3, 28 + len, ex + s2 * 9, 28 + len - 6, AC);   // ribbon tips
    }
    cv.Ellipse(24, 23, 8, 7, M); cv.Ellipse(24, 20, 4, 2.6, CREAM()); cv.Ellipse(24, 21, 1.4, 1, H("#E57A9A"));
    if (big) { cv.Ellipse(17, 26, 2.5, 2, AC); cv.Ellipse(31, 26, 2.5, 2, AC); }
    return [[20, 24, big ? "normal" : "big"], [28, 24, big ? "normal" : "big"]];
  },
  Mossnail(cv, M, AC, dk, lt, st, n) {   // a snail with a mossy shell -> a tortoise carrying a little hill with a tree
    if (st === 1) {
      cv.Rect(8, 2, 38, 5, M); cv.Ellipse(12, 9, 4, 6, M);
      cv.Ellipse(27, 14, 11, 10, AC); cv.Ring(27, 14, 6, 5.5, shadeOf(AC, 0.7)); cv.Ring(27, 14, 2.5, 2.5, shadeOf(AC, 0.7));
      for (const [x, y] of [[21, 22], [27, 24], [33, 21]]) cv.Ellipse(x, y, 3, 1.6, H("#5BC14F"));
      for (const s2 of [-1, 1]) { cv.Line(11 + s2, 14, 9 + s2 * 3, 20, M); cv.Ellipse(9 + s2 * 3, 21, 1.6, 1.6, M); }
      return [[10, 12, "big"]];
    }
    for (const lx of [14, 20, 32, 38]) cv.Rect(lx - 2, 2, lx + 2, 8, dk);
    cv.Ellipse(27, 14, 16, 9, H("#8D6E4A")); cv.Ellipse(27, 18, 15, 8, H("#6FA35B"));   // the hill on its back
    cv.Rect(26, 24, 28, 31, H("#7A5230")); cv.Ellipse(27, 34, 6, 5, H("#4FAE4A")); cv.Ellipse(23, 31, 4, 3, H("#5BC14F")); cv.Ellipse(31, 31, 4, 3, H("#5BC14F"));
    cv.Ellipse(9, 11, 6, 5, M); cv.Ellipse(8, 9, 3, 2, CREAM());
    return [[7, 12, "normal"]];
  },
  Doodlebud(cv, M, AC, dk, lt, st, n) {   // a fluffy chick -> a proud rooster
    const big = st > 1;
    for (const x of [20, 27]) { cv.Line(x, 2, x, big ? 7 : 5, BEAK()); cv.Rect(x - 2, 2, x + 2, 2, BEAK()); }
    if (big) for (const [x, y, c] of [[33, 14, AC], [36, 18, dk], [34, 22, AC]]) cv.Tri(28, y - 3, 28, y + 1, x + 8, y + 6, c);   // tail feathers
    cv.Ellipse(24, big ? 15 : 12, big ? 10 : 10, big ? 9 : 9, M); cv.Ellipse(22, big ? 13 : 10, 5, 4, CREAM());
    cv.Ellipse(29, big ? 14 : 12, 5, 3.5, lightOf(M, 0.25));
    const hy = big ? 29 : 23;
    if (big) { cv.Ellipse(20, 23, 4, 5, M); }
    cv.Ellipse(20, hy, big ? 6 : 7, big ? 5.5 : 6, M);
    cv.Tri(15, hy - 1, 15, hy + 2, 9, hy, BEAK());
    for (let i = 0; i < (big ? 3 : 1); i++) cv.Ellipse(18 + i * 3, hy + (big ? 6 : 6), 2, big ? 3 : 2, H("#E2504A"));   // comb
    if (big) cv.Ellipse(15, hy - 4, 1.6, 2.5, H("#E2504A"));                // wattle
    return big ? [[19, hy + 1, "fierce"]] : [[18, hy + 1, "big"], [23, hy + 1, "big"]];
  },
  Ashenbud(cv, M, AC, dk, lt, st, n) {   // an ash-grey ferret with a smouldering tail -> a long fire weasel
    const big = st > 1, by = big ? 11 : 9, rx = big ? 15 : 11;
    for (const lx of [24 - rx + 3, 24 - rx + 6, 24 + rx - 6, 24 + rx - 3]) cv.Rect(lx - 1, 2, lx + 1, by - 2, dk);
    for (let i = 0; i < 3; i++) cv.Ellipse(24 + rx + 2 + i * 4, by + 3 + i * 3, 4 - i * 0.6, 3 - i * 0.4, i < 2 ? M : AC);   // bushy tail
    if (big) flame(cv, 24 + rx + 12, by + 8, 10, 3.5); else { cv.Ellipse(24 + rx + 12, by + 10, 2.5, 2.5, H("#B0B0B0")); cv.Ellipse(24 + rx + 13, by + 13, 2, 2, H("#C8C8C8")); }   // smoke or flame
    cv.Ellipse(24, by, rx, big ? 5 : 5, M); cv.Ellipse(23, by - 2, rx - 4, 2.5, CREAM());
    const hx = 24 - rx, hy = by + 5;
    cv.Ellipse(hx, hy, 6, 5, M); cv.Tri(hx - 4, hy - 1, hx - 4, hy + 2, hx - 9, hy, M); cv.Ellipse(hx - 2, hy - 1, 3, 2, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 4, hy + 5, 2.2, 2.2, M);
    if (big) for (let i = 0; i < 3; i++) flame(cv, 24 - 6 + i * 6, by + 4, 4, 1.8);   // a flame ridge down its back
    return [[hx - 1, hy + 1, big ? "fierce" : "big"]];
  },
  Saplingpup(cv, M, AC, dk, lt, st, n) {   // a leaf-eared bear cub -> a bear holding a branch -> a treant bear with a crown of branches
    const f = g3(st, n, 0.75, 0.95, 1.15), by = 12 * f + 2;
    cv.Ellipse(24 - 6 * f, 3, 4 * f, 2.5, dk); cv.Ellipse(24 + 6 * f, 3, 4 * f, 2.5, dk);
    cv.Ellipse(24, by, 10 * f, 10 * f, M); cv.Ellipse(24, by - 1, 6 * f, 6.5 * f, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 10 * f, by + 1, 3 * f, 5 * f, M);
    const hy = by + 13 * f;
    if (st === n && n > 2) for (const [x, h] of [[-8, 11], [-3, 14], [3, 13], [8, 10]]) { cv.Line(24 + x, hy + 4, 24 + x * 1.3, hy + h, H("#7A5230")); cv.Line(24 + x + 1, hy + 4, 24 + x * 1.3 + 1, hy + h, H("#7A5230")); cv.Ellipse(24 + x * 1.3, hy + h + 1, 3, 2.2, H("#5BC14F")); }
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 3 * f, hy + 4 * f, 24 + s2 * 10 * f, hy + 5 * f, 24 + s2 * 9 * f, hy + 11 * f, H("#5BC14F"));   // leaf ears
    cv.Ellipse(24, hy, 8 * f, 7 * f, M); cv.Ellipse(24, hy - 2 * f, 4 * f, 3 * f, CREAM()); cv.Ellipse(24, hy - 1.5 * f, 1.6, 1.1, dk);
    if (st === 2) { cv.Line(35, 4, 33, 24, H("#7A5230")); cv.Line(36, 4, 34, 24, H("#7A5230")); cv.Ellipse(33, 26, 3.5, 2.5, H("#5BC14F")); }
    return [[24 - 3.5 * f, hy + 1, st === 1 ? "big" : st === n ? "fierce" : "normal"], [24 + 3.5 * f, hy + 1, st === 1 ? "big" : st === n ? "fierce" : "normal"]];
  },
};

// ---------------- hand-designed families, batch 2 (MonDex 46-96) ----------------
function quad(cv, bx, by, rx, ry, M, dk, leg) { for (const lx of [bx - rx + 3, bx - rx + 7, bx + rx - 7, bx + rx - 3]) cv.Rect(lx - 1.5, 2, lx + 1.5, by - ry + leg, dk); cv.Ellipse(bx, by, rx, ry, M); }
Object.assign(FAMILY_ART, {
  Acornbit(cv, M, AC, dk, lt, st, n) {   // a squirrel wearing an acorn cap -> a big squirrel with an acorn-armoured tail
    const big = st > 1, bx = 21, by = big ? 13 : 11, r = big ? 9 : 7;
    cv.Ellipse(bx + r + 6, by + 8, big ? 7 : 5, big ? 12 : 9, M); cv.Ellipse(bx + r + 6, by + 10, big ? 4 : 3, big ? 8 : 6, lt);   // the big tail
    if (big) for (let i = 0; i < 3; i++) cv.Ellipse(bx + r + 6, by + 2 + i * 6, 4, 2.5, H("#8D6E4A"));
    cv.Ellipse(bx - 4, 3, 3.5, 2, dk); cv.Ellipse(bx + 4, 3, 3.5, 2, dk);
    cv.Ellipse(bx, by, r, r + 1, M); cv.Ellipse(bx, by - 1, r - 3, r - 2, CREAM());
    cv.Ellipse(bx - r + 1, by + 2, 2.5, 2, H("#B07A3A"));                  // holding an acorn
    const hy = by + r + 7;
    cv.Ellipse(bx, hy, 7, 6, M); cv.Ellipse(bx, hy - 2, 3.5, 2.5, CREAM()); cv.Ellipse(bx, hy - 1.5, 1.4, 1, dk);
    cv.Ellipse(bx, hy + 5, 7.5, 3, H("#8D6E4A")); cv.Line(bx, hy + 7, bx + 1, hy + 10, H("#5D4037"));   // acorn cap
    for (const s2 of [-1, 1]) cv.Tri(bx + s2 * 4, hy + 4, bx + s2 * 7, hy + 4, bx + s2 * 6, hy + 8, M);
    return [[bx - 3, hy + 1, big ? "normal" : "big"], [bx + 3, hy + 1, big ? "normal" : "big"]];
  },
  Sprigbit(cv, M, AC, dk, lt, st, n) {   // a radish sprout on little root legs -> a leafy-maned radish -> a root giant
    const f = g3(st, n, 0.75, 0.95, 1.18), cy = 12 * f + 3;
    for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 3, cy - 8 * f, 24 + s2 * 6, 2, H("#C9A27A")); cv.Line(24 + s2 * 3 + 1, cy - 8 * f, 24 + s2 * 6 + 1, 2, H("#C9A27A")); }
    cv.Ellipse(24, cy, 9 * f, 10 * f, M); cv.Tri(20, cy - 8 * f, 28, cy - 8 * f, 24, cy - 13 * f, M);
    cv.Ellipse(21, cy + 3 * f, 3 * f, 4 * f, lightOf(M, 0.35));
    const top = cy + 10 * f - 1;
    for (const [ox, h] of [[-5, 8], [0, 11], [5, 8], [-9, 5], [9, 5]].slice(0, st + 2)) cv.Tri(24 + ox * f - 2, top, 24 + ox * f + 2, top, 24 + ox * f * 1.4, top + h * f, ox === 0 ? AC : H("#4FAE4A"));
    if (st === n && n > 2) for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 9, cy + 2, 24 + s2 * 16, cy - 6, H("#C9A27A")); cv.Line(24 + s2 * 9, cy + 3, 24 + s2 * 16, cy - 5, H("#C9A27A")); }
    return [[24 - 3.5 * f, cy + 2, st === 1 ? "big" : st === n ? "fierce" : "normal"], [24 + 3.5 * f, cy + 2, st === 1 ? "big" : st === n ? "fierce" : "normal"]];
  },
  Briarling(cv, M, AC, dk, lt, st, n) {   // a flytrap bud -> a flytrap on vines -> a great jawed plant
    const f = g3(st, n, 0.7, 0.95, 1.2);
    cv.Ellipse(24, 4, 9 * f, 3, H("#3E8E3A")); for (const s2 of [-1, 1]) cv.Tri(24, 5, 24 + s2 * 12 * f, 6, 24 + s2 * 8 * f, 11 * f, H("#4FAE4A"));
    cv.Rect(23, 4, 25, 14 * f, H("#3E8E3A"));
    if (st > 1) for (const s2 of [-1, 1]) { cv.Line(24, 10 * f, 24 + s2 * 13 * f, 16 * f, H("#3E8E3A")); cv.Ellipse(24 + s2 * 13 * f, 16 * f, 2.5, 2.5, AC); }
    const hy = 22 * f + 2, r = 9 * f;
    cv.Ellipse(24, hy, r, r * 0.85, M);
    cv.Tri(24 - r + 1, hy, 24 + r - 1, hy, 24, hy - r * 0.3, H("#7A1E2E"));   // open mouth
    for (let i = 0; i < 4; i++) { cv.Tri(24 - r + 3 + i * (r * 0.5), hy, 24 - r + 5 + i * (r * 0.5), hy, 24 - r + 4 + i * (r * 0.5), hy - 2, WHITE()); }
    for (let i = 0; i < 5; i++) cv.Line(24 - r + 2 + i * r * 0.4, hy + r * 0.6, 24 - r + 1 + i * r * 0.45, hy + r * 0.6 + 3, AC);   // bristles
    return [[24 - 3 * f, hy + 4 * f, st === 1 ? "big" : "fierce"], [24 + 3 * f, hy + 4 * f, st === 1 ? "big" : "fierce"]];
  },
  Chillling(cv, M, AC, dk, lt, st, n) {   // a fluffy penguin chick -> a penguin with an icicle horn -> an emperor penguin with an ice crest
    const f = g3(st, n, 0.75, 0.95, 1.18), by = 12 * f + 3;
    for (const x of [20, 28]) cv.Ellipse(x, 3, 3.5, 1.6, BEAK());
    cv.Ellipse(24, by, 10 * f, 11 * f, M); cv.Ellipse(24, by - 1, 6.5 * f, 9 * f, WHITE());
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 10 * f, by + 1, 2.5, 6 * f, M);
    const hy = by + 11 * f + 3 * f;
    cv.Ellipse(24, hy, 7 * f, 6 * f, M); cv.Ellipse(24, hy - 1, 4.5 * f, 3.5 * f, WHITE()); cv.Tri(22, hy - 2, 26, hy - 2, 24, hy - 5, BEAK());
    if (st === 1) for (let i = 0; i < 3; i++) cv.Line(22 + i * 2, hy + 6, 21 + i * 3, hy + 9, M);   // fluff
    if (st === 2) cv.Tri(22, hy + 5, 26, hy + 5, 24, hy + 12, H("#DDF6FF"));
    if (st === 3) { for (const [ox, h] of [[-4, 7], [0, 11], [4, 7]]) cv.Tri(24 + ox - 2, hy + 5, 24 + ox + 2, hy + 5, 24 + ox, hy + 5 + h, H("#BFF0FF")); cv.Ellipse(24, by + 6, 6, 3, AC); }
    return [[24 - 3 * f, hy + 1, st === 1 ? "big" : st === n ? "fierce" : "normal"], [24 + 3 * f, hy + 1, st === 1 ? "big" : st === n ? "fierce" : "normal"]];
  },
  Frostpup(cv, M, AC, dk, lt, st, n) {   // a snow-leopard cub with a mind gem -> a leopard -> a mystic leopard with a floating crystal
    const f = g3(st, n, 0.75, 0.95, 1.15), by = 10 * f + 3, rx = 11 * f;
    quad(cv, 26, by, rx, 5 * f + 1, M, dk, 1);
    cv.Line(26 + rx - 1, by + 1, 44, by + 8 * f, M); cv.Line(26 + rx - 1, by + 2, 44, by + 9 * f, M); cv.Ellipse(44, by + 9 * f, 2.5 * f, 3 * f, M);
    for (const [x, y] of [[22, by + 2], [28, by + 3], [33, by + 1], [44, by + 9 * f]]) cv.Ellipse(x, y, 1.6, 1.4, dk);
    const hx = 26 - rx + 1, hy = by + 6 * f + 2;
    cv.Ellipse(hx, hy, 7 * f, 6 * f, M); cv.Ellipse(hx, hy - 2, 4 * f, 2.6 * f, WHITE()); cv.Ellipse(hx, hy - 1.5, 1.3, 1, dk);
    for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 3 * f, hy + 4 * f, hx + s2 * 7 * f, hy + 4 * f, hx + s2 * 6 * f, hy + 8 * f, M);
    cv.Tri(hx - 1.5, hy + 3, hx + 1.5, hy + 3, hx, hy + 6, AC);              // forehead gem
    if (st === n && n > 2) { cv.Tri(36, 34, 42, 34, 39, 44, lightOf(AC, 0.4)); cv.Tri(36, 34, 42, 34, 39, 30, AC); }
    return [[hx - 3 * f, hy + 1, st === 1 ? "big" : "normal"], [hx + 3 * f, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Toxikit(cv, M, AC, dk, lt, st, n) {   // a skunk kit -> a big skunk with a toxic cloud tail
    const big = st > 1, f = big ? 1.15 : 0.85, by = 9 * f + 3;
    quad(cv, 22, by, 10 * f, 5 * f, M, dk, 1);
    cv.Ellipse(36, by + 9 * f, 7 * f, 11 * f, M); cv.Ellipse(37, by + 10 * f, 2.5 * f, 9 * f, WHITE());
    if (big) for (const [x, y] of [[41, 36], [44, 31], [38, 40]]) cv.Ellipse(x, y, 3.5, 3, new Color32(170, 230, 90, 190));
    cv.Line(16, by + 3, 30, by + 4, WHITE());
    const hx = 12, hy = by + 5 * f;
    cv.Ellipse(hx, hy, 6.5 * f, 5.5 * f, M); cv.Line(hx, hy + 1, hx, hy + 5 * f, WHITE()); cv.Ellipse(hx - 4, hy - 1, 2, 1.5, dk);
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 4 * f, hy + 5 * f, 2, 2, M);
    return [[hx - 2.5 * f, hy + 1, big ? "fierce" : "big"], [hx + 2.5 * f, hy + 1, big ? "fierce" : "big"]];
  },
  Mirelet(cv, M, AC, dk, lt, st, n) {   // a bog slug -> a frilled sea-slug -> a great sea-slug with glowing frills
    const f = g3(st, n, 0.75, 0.95, 1.15), by = 8 * f + 2;
    if (st > 1) for (let i = 0; i < 5; i++) { const x = 14 + i * 5 * f; cv.Ellipse(x, by + 6 * f, 2.6 * f, 4 * f, AC); if (st === n) cv.Set(x, by + 9 * f, H("#FFF59D")); }
    cv.Ellipse(24, by, 15 * f, 6 * f, M); cv.Rect(24 - 15 * f + 2, 2, 24 + 15 * f - 2, by - 2, M);
    cv.Ellipse(23, by - 2, 11 * f, 2.5, lightOf(M, 0.35));
    for (const [x, y] of [[20, by + 2], [28, by + 1], [33, by + 3]]) cv.Ellipse(x, y, 1.5, 1.2, AC);
    const hx = 24 - 13 * f;
    for (const s2 of [-1, 1]) { cv.Line(hx + s2 * 2, by + 4 * f, hx + s2 * 4, by + 10 * f, M); cv.Ellipse(hx + s2 * 4, by + 10 * f, 1.6, 1.6, AC); }
    return [[hx - 2, by + 2, st === 1 ? "big" : "normal"], [hx + 3, by + 2, st === 1 ? "big" : "normal"]];
  },
  Burrowpup(cv, M, AC, dk, lt, st, n) {   // a mole pup with digging claws -> a big mole with a drill nose
    const big = st > 1, f = big ? 1.15 : 0.85, by = 10 * f + 2;
    cv.Ellipse(24, 4, 14 * f, 3, H("#8D6E4A")); for (const [x, y] of [[12, 6], [36, 6], [30, 3]]) cv.Ellipse(x, y, 2, 1.5, H("#A1887F"));   // dirt mound
    cv.Ellipse(24, by, 11 * f, 9 * f, M); cv.Ellipse(24, by - 2, 7 * f, 6 * f, CREAM());
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 11 * f, by + 1, 4 * f, 3 * f, H("#F3B5A6")); for (let i = -1; i <= 1; i++) cv.Tri(24 + s2 * (12 * f + 2), by + i * 2, 24 + s2 * (12 * f + 2), by + i * 2 + 1, 24 + s2 * (12 * f + 6), by + i * 2, BONE()); }
    if (big) { cv.Tri(20, by + 3, 28, by + 3, 24, by - 6, H("#B0BEC5")); for (let i = 0; i < 3; i++) cv.Line(21 + i, by + 1 - i * 3, 27 - i, by - 1 - i * 3, H("#78909C")); }
    else cv.Ellipse(24, by + 2, 2.5, 2, H("#F48FB1"));
    return [[24 - 4 * f, by + 5, "sleepy"], [24 + 4 * f, by + 5, "sleepy"]];
  },
  Gravelbud(cv, M, AC, dk, lt, st, n) {   // a sand gecko -> a frilled desert lizard
    const big = st > 1, by = 7, rx = big ? 13 : 10;
    for (const lx of [24 - rx + 3, 24 - rx + 8, 24 + rx - 7, 24 + rx - 2]) { cv.Line(lx, by - 2, lx - 2, 2, dk); cv.Rect(lx - 3, 2, lx, 2, dk); }
    cv.Line(24 + rx - 1, by, 46, by + 5, M); cv.Line(24 + rx - 1, by + 1, 45, by + 6, M);
    cv.Ellipse(24, by, rx, 4, M); for (let i = 0; i < 4; i++) cv.Ellipse(20 + i * 4, by + 1, 1.4, 1.2, AC);
    const hx = 24 - rx - 2, hy = by + 4;
    if (big) { cv.Ellipse(hx + 3, hy + 3, 9, 9, AC); for (let i = 0; i < 6; i++) { const a = Math.PI * (0.1 + i * 0.16); cv.Line(hx + 3, hy + 3, hx + 3 + Math.cos(a) * 9, hy + 3 + Math.sin(a) * 9, shadeOf(AC, 0.7)); } }
    cv.Ellipse(hx, hy, 6, 4.5, M); cv.Tri(hx - 4, hy - 2, hx - 4, hy + 1, hx - 8, hy - 1, M);
    return [[hx, hy + 1, big ? "fierce" : "big"]];
  },
  Quakelet(cv, M, AC, dk, lt, st, n) {   // a rhino calf -> a rhino -> an armoured rhino with a boulder horn
    const f = g3(st, n, 0.8, 1, 1.18), by = 10 * f + 2, rx = 12 * f;
    quad(cv, 27, by, rx, 7 * f, M, dk, 2);
    if (st > 1) for (let i = 0; i < 3; i++) cv.Ellipse(22 + i * 6, by + 5 * f, 3.5, 3, AC);   // armour plates
    const hx = 27 - rx - 1, hy = by + 3;
    cv.Ellipse(hx, hy, 7 * f, 6 * f, M); cv.Rect(hx - 9 * f, hy - 4 * f, hx - 2, hy, M);
    cv.Tri(hx - 7 * f, hy, hx - 3 * f, hy, hx - 7 * f, hy + 6 * f + st * 2, st === n && n > 2 ? AC : BONE());
    if (st === n && n > 2) cv.Ellipse(hx - 7 * f, hy + 7 * f + st * 2, 3, 2.5, AC);
    cv.Tri(hx + 2, hy + 4 * f, hx + 5, hy + 4 * f, hx + 4, hy + 8 * f, M);
    return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Aurapup(cv, M, AC, dk, lt, st, n) {   // a little elephant with aura rings -> a floating elephant sage
    const big = st > 1;
    if (big) {
      cv.Ring(24, 26, 18, 18, lightOf(AC, 0.5)); cv.Ring(24, 26, 17, 17, AC);
      cv.Ellipse(24, 12, 12, 6, M); cv.Ellipse(24, 12, 8, 3, lightOf(M, 0.3));   // crossed legs, meditating
      cv.Ellipse(24, 20, 8, 8, M); cv.Ellipse(24, 19, 5, 5, CREAM());
      for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 8, 18, 2.5, 4, M);
      cv.Ellipse(24, 31, 7, 6, M); for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 8, 31, 4, 5, lightOf(M, 0.2));
      cv.Ellipse(24, 25, 2, 4, M); cv.Ellipse(24, 37, 1.6, 1.6, AC);
      return [[21, 32, "sleepy"], [27, 32, "sleepy"]];
    }
    cv.Ring(24, 16, 14, 12, lightOf(AC, 0.4));
    for (const lx of [18, 22, 26, 30]) cv.Rect(lx - 1.5, 2, lx + 1.5, 8, dk);
    cv.Ellipse(24, 11, 9, 6, M);
    cv.Ellipse(22, 20, 7, 6, M); for (const s2 of [-1, 1]) cv.Ellipse(22 + s2 * 7, 21, 4, 5, lightOf(M, 0.2));
    cv.Ellipse(19, 15, 2, 4, M); cv.Ellipse(19, 11, 2, 1.5, M);               // trunk
    return [[19, 21, "big"], [25, 21, "big"]];
  },
  Skitterpup(cv, M, AC, dk, lt, st, n) {   // a dragonfly nymph -> a dragonfly -> a four-winged storm dragonfly
    if (st === 1) {
      for (const lx of [-6, 0, 6]) { cv.Line(24 + lx, 8, 24 + lx - 4, 2, dk); cv.Line(24 + lx, 8, 24 + lx + 4, 2, dk); }
      cv.Ellipse(26, 10, 12, 5, M); for (let i = 0; i < 4; i++) cv.Line(26 + i * 3, 6, 26 + i * 3, 14, dk);
      cv.Ellipse(12, 12, 6, 5, M);
      return [[10, 13, "big"], [14, 13, "big"]];
    }
    const big = st === 3, wing = new Color32(220, 250, 240, big ? 200 : 170);
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 11, 26, 11, 3.5, wing); cv.Ellipse(24 + s2 * 10, 20, 10, 3, wing); if (big) { cv.Line(24 + s2 * 4, 26, 24 + s2 * 20, 26, AC); cv.Line(24 + s2 * 4, 20, 24 + s2 * 18, 20, AC); } }
    for (let i = 0; i < 6; i++) cv.Ellipse(24, 18 - i * 3, 2.2, 1.8, i % 2 ? AC : M);   // long tail
    cv.Ellipse(24, 23, 4, 4, M);
    cv.Ellipse(24, 30, 5, 4, M);
    if (big) { cv.Line(22, 34, 20, 39, H("#FFE14D")); cv.Line(26, 34, 28, 39, H("#FFE14D")); }
    return [[21, 31, "glowy"], [27, 31, "glowy"]];
  },
  Humkit(cv, M, AC, dk, lt, st, n) {   // a fuzzy grub -> a bumblebee -> a steel-armoured hornet knight
    if (st === 1) {
      for (let i = 0; i < 4; i++) cv.Ellipse(14 + i * 6, 8 + (i === 0 ? 3 : 0), 5, 5, i % 2 ? AC : M);
      cv.Ellipse(11, 14, 6, 5.5, M);
      return [[9, 15, "big"], [13, 15, "big"]];
    }
    const big = st === 3, f = big ? 1.15 : 1;
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 9, 26, 8, 4.5, new Color32(225, 245, 255, 180));
    cv.Ellipse(28, 13, 10 * f, 8 * f, M); for (let i = 0; i < 3; i++) cv.Rect(22 + i * 5, 6, 23 + i * 5, 20, big ? H("#5C6B7A") : dk);
    if (big) { cv.Tri(36, 11, 36, 15, 44, 12, H("#B0BEC5")); for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 6, 20, 3, 4, H("#B0BEC5")); cv.Line(12, 14, 4, 30, H("#B0BEC5")); cv.Line(13, 14, 5, 30, H("#B0BEC5")); }
    cv.Ellipse(18, 19, 5, 5, M);
    cv.Ellipse(14, 25, 6, 5.5, big ? H("#B0BEC5") : M);
    for (const s2 of [-1, 1]) { cv.Line(14 + s2 * 2, 29, 14 + s2 * 4, 35, dk); cv.Ellipse(14 + s2 * 4, 35, 1.4, 1.4, dk); }
    return [[12, 26, big ? "visor" : "big"], [16, 26, big ? "visor" : "big"]];
  },
  Chittertot(cv, M, AC, dk, lt, st, n) {   // a cricket nymph -> a mantis with scythe arms
    if (st === 1) {
      for (const lx of [16, 22]) cv.Line(lx, 8, lx - 3, 2, dk); cv.Line(30, 9, 36, 2, dk); cv.Line(30, 9, 33, 14, dk);
      cv.Ellipse(24, 10, 10, 5, M); cv.Ellipse(13, 13, 5, 5, M);
      for (const s2 of [-1, 1]) cv.Line(12 + s2, 17, 10 + s2 * 6, 26, dk);
      return [[11, 14, "big"], [15, 14, "big"]];
    }
    cv.Line(20, 12, 15, 2, dk); cv.Line(28, 12, 33, 2, dk);
    cv.Ellipse(26, 13, 6, 9, M); cv.Ellipse(22, 22, 4, 6, M);
    for (const s2 of [-1, 1]) { cv.Line(22, 24, 22 + s2 * 9, 30, M); cv.Line(22 + s2 * 9, 30, 22 + s2 * 6, 20, AC); cv.Line(22 + s2 * 9 + 1, 30, 22 + s2 * 6 + 1, 20, AC); }
    cv.Tri(17, 30, 27, 30, 22, 36, M);                                      // triangle head
    cv.Ellipse(29, 14, 5, 8, new Color32(225, 245, 255, 150));
    return [[19, 32, "fierce"], [25, 32, "fierce"]];
  },
  Slateling(cv, M, AC, dk, lt, st, n) {   // a goat kid with slate horns -> a mountain goat -> a great ram in slate armour
    const f = g3(st, n, 0.78, 0.98, 1.18), by = 12 * f + 2, rx = 10 * f;
    quad(cv, 26, by, rx, 6 * f, M, dk, 2);
    if (st === n && n > 2) for (let i = 0; i < 3; i++) cv.Rect(19 + i * 6, by + 2, 23 + i * 6, by + 7, AC);
    cv.Ellipse(26 + rx - 1, by + 3, 2.5, 2.5, M);
    const hx = 26 - rx + 1, hy = by + 6 * f + 2;
    cv.Ellipse(hx, hy, 6 * f, 5.5 * f, M); cv.Tri(hx - 4, hy - 2, hx - 4, hy + 1, hx - 8, hy - 2, M); cv.Ellipse(hx - 5, hy - 5, 1.6, 2.5, CREAM());   // little beard
    if (st === 1) for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 2, hy + 4, hx + s2 * 4, hy + 4, hx + s2 * 3, hy + 8, AC);
    else for (const s2 of [-1, 1]) { cv.Ellipse(hx + s2 * 4, hy + 6, 4 * f, 3.5 * f, AC); cv.Ring(hx + s2 * 4, hy + 6, 2 * f, 1.6 * f, shadeOf(AC, 0.7)); }   // curled ram horns
    return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Tempestpip(cv, M, AC, dk, lt, st, n) {   // a baby dragon -> a wyvern -> a storm dragon with thundercloud wings
    const f = g3(st, n, 0.8, 1, 1.2), by = 12 * f + 2;
    const wing = st === 3 ? H("#5C6B8A") : AC;
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 4, by + 4, 24 + s2 * (8 + 8 * f * st / 2), by + 6 + 8 * f, 24 + s2 * 6, by - 4 * f, wing); if (st === 3) for (const [x, y] of [[14, 0], [17, 4]]) cv.Ellipse(24 + s2 * (x + 4), by + 8 + y, 4, 3, H("#9AA8C2")); }
    cv.Line(30, by - 2, 42, by - 6 * f, M); cv.Line(30, by - 1, 42, by - 5 * f, M); cv.Tri(41, by - 8 * f, 41, by - 3 * f, 46, by - 6 * f, AC);
    cv.Rect(19, 2, 22, by - 6, dk); cv.Rect(26, 2, 29, by - 6, dk);
    cv.Ellipse(24, by, 8 * f, 9 * f, M); cv.Ellipse(24, by - 1, 5 * f, 7 * f, CREAM());
    const hy = by + 9 * f + 4 * f;
    cv.Ellipse(24, hy, 7 * f, 6 * f, M); cv.Ellipse(24, hy - 2 * f, 4 * f, 2.6 * f, CREAM());
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 2, hy + 4 * f, 24 + s2 * 5, hy + 4 * f, 24 + s2 * (5 + st), hy + 8 * f + st, BONE());
    if (st === 3) { cv.Line(30, hy + 10, 33, hy + 4, H("#FFE14D")); cv.Line(33, hy + 4, 31, hy + 3, H("#FFE14D")); cv.Line(31, hy + 3, 35, hy - 3, H("#FFE14D")); }
    return [[24 - 3 * f, hy + 1, st === 1 ? "big" : "fierce"], [24 + 3 * f, hy + 1, st === 1 ? "big" : "fierce"]];
  },
});


// ---------------- hand-designed families, batch 3 ----------------
function birdBody(cv, M, AC, dk, cx, by, rx, ry) { for (const x of [cx - 3, cx + 3]) { cv.Line(x, 2, x, by - ry + 2, BEAK()); cv.Rect(x - 2, 2, x + 2, 2, BEAK()); } cv.Ellipse(cx, by, rx, ry, M); }
Object.assign(FAMILY_ART, {
  Gloomtot(cv, M, AC, dk, lt, st, n) {   // a shadow puppy -> a hound with a smoky mane -> a shadow hellhound
    const f = g3(st, n, 0.78, 1, 1.2), by = 10 * f + 2, rx = 11 * f;
    if (st > 1) for (let i = 0; i < 4; i++) cv.Ellipse(26 + rx - 1 + i * 2, by + 3 + i * 3, 3.5 - i * 0.5, 3, new Color32(90, 70, 120, 200 - i * 30));   // smoke tail
    quad(cv, 26, by, rx, 5.5 * f, M, dk, 1);
    if (st > 1) for (let i = 0; i < 5; i++) cv.Ellipse(16 + i * 2, by + 6 + (i % 2) * 2, 3.5 * f, 3 * f, new Color32(60, 50, 90, 230));   // smoky mane
    const hx = 26 - rx + 1, hy = by + 6 * f;
    cv.Ellipse(hx, hy, 6.5 * f, 5.5 * f, M); cv.Tri(hx - 4, hy - 2, hx - 4, hy + 1, hx - 9 * f, hy - 1, M);
    for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 2 * f, hy + 4 * f, hx + s2 * 6 * f, hy + 4 * f, hx + s2 * 5 * f, hy + (st === 1 ? 7 : 10) * f, M);
    if (st === n && n > 2) for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 3, hy + 5, hx + s2 * 5, hy + 5, hx + s2 * 7, hy + 11, BONE());
    return st === 1 ? [[hx - 2.5, hy + 1, "big"], [hx + 2.5, hy + 1, "big"]] : [[hx - 1, hy + 1, "glowy"]];
  },
  Alloytot(cv, M, AC, dk, lt, st, n) {   // a pangolin pup -> a scaled pangolin -> a huge steel pangolin
    const f = g3(st, n, 0.78, 1, 1.2), by = 9 * f + 2, rx = 12 * f;
    for (const lx of [26 - rx + 4, 26 - rx + 8, 26 + rx - 7, 26 + rx - 3]) cv.Rect(lx - 1.5, 2, lx + 1.5, by - 2, dk);
    for (let i = 0; i < 4; i++) cv.Ellipse(26 + rx + i * 3, by - 1 - i * 1.5, 4 - i * 0.6, 3.5 - i * 0.5, M);   // tail
    cv.Ellipse(26, by, rx, 7 * f, M);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const x = 18 + i * 5 * f + r * 2, y = by - 3 + r * 3.5 * f; cv.Ellipse(x, y, 2.6 * f, 2 * f, r % 2 ? lightOf(M, 0.25) : shadeOf(M, 0.85)); cv.Line(x - 2, y - 1, x + 2, y - 1, dk); }   // scales
    const hx = 26 - rx - 2, hy = by + 1;
    cv.Ellipse(hx, hy, 5 * f, 4 * f, lightOf(M, 0.2)); cv.Tri(hx - 3, hy - 2, hx - 3, hy + 1, hx - 10 * f, hy - 2, lightOf(M, 0.2));
    if (st === n && n > 2) cv.Tri(hx + 1, hy + 3, hx + 4, hy + 3, hx + 3, hy + 8, AC);
    return [[hx - 1, hy + 1, st === 1 ? "big" : st === n ? "visor" : "normal"]];
  },
  Boltkin(cv, M, AC, dk, lt, st, n) {   // a floating magnet nut -> a winged satellite -> a ringed psychic orb
    const f = g3(st, n, 0.75, 0.95, 1.15), cy = 22;
    if (st === 3) { cv.Ellipse(24, cy, 20, 5, AC); cv.Ellipse(24, cy, 17, 3, new Color32(0, 0, 0, 0)); }
    if (st >= 2) for (const s2 of [-1, 1]) { cv.Rect(24 + s2 * 9 * f, cy - 2, 24 + s2 * 18 * f, cy + 2, H("#5C8DD6")); for (let i = 0; i < 3; i++) cv.Line(24 + s2 * (10 + i * 3) * f, cy - 2, 24 + s2 * (10 + i * 3) * f, cy + 2, H("#8FB8F2")); }
    cv.Ellipse(24, cy, 9 * f, 9 * f, M);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cv.Ellipse(24 + Math.cos(a) * 8 * f, cy + Math.sin(a) * 8 * f, 2, 2, lightOf(M, 0.3)); }   // bolt heads
    cv.Ellipse(24, cy, 4.5 * f, 4.5 * f, shadeOf(M, 0.6)); cv.Ellipse(24, cy, 3 * f, 3 * f, st === 3 ? H("#F48FB1") : H("#7FE7FF"));
    for (const s2 of [-1, 1]) cv.Rect(24 + s2 * 3, cy - 9 * f - 4, 24 + s2 * 3 + 1, cy - 9 * f + 1, s2 < 0 ? H("#E2504A") : H("#5C8DD6"));
    return [];
  },
  Dewdropbud(cv, M, AC, dk, lt, st, n) {   // a dewdrop sprite -> a butterfly fairy
    if (st === 1) {
      for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 8, 18, 5, 3.5, new Color32(230, 245, 255, 170));
      cv.Ellipse(24, 12, 8, 8, M); cv.Tri(19, 17, 29, 17, 24, 27, M); cv.Ellipse(21, 15, 2, 2.5, WHITE());
      return [[21, 11, "big"], [27, 11, "big"]];
    }
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 11, 28, 10, 8, AC); cv.Ellipse(24 + s2 * 9, 15, 7, 6, lightOf(AC, 0.3)); cv.Ellipse(24 + s2 * 12, 29, 3.5, 3, WHITE()); cv.Ellipse(24 + s2 * 9, 15, 2, 2, M); }
    cv.Ellipse(24, 16, 3.5, 9, M); cv.Ellipse(24, 28, 5.5, 5.5, M);
    for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 2, 32, 24 + s2 * 6, 40, dk); cv.Ellipse(24 + s2 * 6, 40, 1.6, 1.6, AC); }
    return [[22, 29, "big"], [26, 29, "big"]];
  },
  Comettot(cv, M, AC, dk, lt, st, n) {   // a sea-dragon pup -> a leaping comet dragon with a glowing tail
    const big = st > 1;
    if (big) {
      for (let i = 0; i < 6; i++) cv.Ellipse(40 - i * 3, 8 + i * 2.5, 4 - i * 0.4, 4 - i * 0.4, i < 3 ? H("#BFF6FF") : AC);   // comet trail
      cv.Ellipse(26, 22, 12, 9, M); cv.Ellipse(24, 19, 8, 5, CREAM());
      for (const s2 of [-1, 1]) cv.Tri(26 + s2 * 4, 26, 26 + s2 * 18, 34, 26 + s2 * 10, 18, AC);
      cv.Ellipse(16, 32, 8, 6, M); cv.Rect(6, 29, 14, 33, M); for (let i = 0; i < 3; i++) cv.Tri(7 + i * 3, 29, 9 + i * 3, 29, 8 + i * 3, 27, WHITE());
      cv.Tri(14, 37, 18, 37, 13, 44, AC); cv.Tri(18, 37, 21, 36, 22, 43, AC);
      return [[16, 34, "fierce"]];
    }
    cv.Tri(32, 8, 44, 14, 44, 2, AC);
    cv.Ellipse(24, 10, 11, 7, M); cv.Ellipse(23, 8, 7, 3.5, CREAM());
    cv.Ellipse(14, 17, 7, 6, M); cv.Tri(12, 22, 16, 22, 15, 28, AC);
    return [[12, 18, "big"], [17, 18, "big"]];
  },
  Flufftot(cv, M, AC, dk, lt, st, n) {   // a cloud-wool lamb -> a winged lamb -> a woolly cloud dragon
    const f = g3(st, n, 0.78, 1, 1.18), by = 12 * f + 2;
    if (st > 1) for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 12 * f, by + 6, 7 * f, 4 * f, WHITE()); cv.Ellipse(24 + s2 * 16 * f, by + 3, 4 * f, 3, WHITE()); }
    for (const lx of [17, 22, 27, 32]) cv.Rect(lx - 1, 2, lx + 1, by - 6, dk);
    if (st === 3) { cv.Line(34, by, 44, by + 6, M); cv.Line(34, by + 1, 44, by + 7, M); cv.Ellipse(45, by + 8, 3, 3, WHITE()); }
    for (const [x, y, r] of [[18, by + 2, 6], [24, by + 4, 7], [30, by + 2, 6], [21, by - 2, 5], [28, by - 2, 5]]) cv.Ellipse(x, y, r * f, r * f * 0.85, WHITE());
    const hx = 15 - (st - 1), hy = by + 6 * f + 3;
    cv.Ellipse(hx, hy, 5 * f, 5 * f, M);
    for (const [x, y] of [[hx - 4, hy + 3], [hx, hy + 5], [hx + 4, hy + 3]]) cv.Ellipse(x, y, 2.6 * f, 2.2 * f, WHITE());
    if (st === 3) for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 5, hy + 1, 2.5, 3.5, AC);
    return [[hx - 2 * f, hy, st === 1 ? "big" : "normal"], [hx + 2 * f, hy, st === 1 ? "big" : "normal"]];
  },
  Petallet(cv, M, AC, dk, lt, st, n) {   // a petal-maned foal -> a pony -> a blossom stallion
    const f = g3(st, n, 0.78, 1, 1.18), by = 14 * f + 2, rx = 10 * f;
    for (const lx of [26 - rx + 3, 26 - rx + 6, 26 + rx - 6, 26 + rx - 3]) { cv.Rect(lx - 1, 3, lx + 1, by - 3, M); cv.Rect(lx - 1, 2, lx + 1, 3, dk); }
    for (let i = 0; i < 2 + st; i++) cv.Ellipse(26 + rx + 2 + i * 1.5, by - 1 - i * 3, 2.5, 2.2, i % 2 ? AC : lightOf(AC, 0.4));   // petal tail
    cv.Ellipse(26, by, rx, 5.5 * f, M);
    cv.Ellipse(26 - rx + 2, by + 5 * f, 3 * f, 6 * f, M);
    const hx = 26 - rx, hy = by + 11 * f;
    cv.Ellipse(hx, hy, 4.5 * f, 4 * f, M); cv.Ellipse(hx - 4 * f, hy - 2, 3 * f, 2.6 * f, M); cv.Ellipse(hx - 5 * f, hy - 2, 1.4, 1, dk);
    for (let i = 0; i < 2 + st; i++) cv.Ellipse(hx + 3 + i * 1.5, hy + 2 - i * 3, 3, 2.4, i % 2 ? AC : lightOf(AC, 0.4));   // petal mane
    cv.Tri(hx - 1, hy + 3, hx + 2, hy + 3, hx + 1, hy + 7, M);
    if (st === n && n > 2) cv.Tri(hx - 3, hy + 3, hx - 1, hy + 3, hx - 4, hy + 10, H("#FFE27A"));   // a golden horn
    return [[hx - 1, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Soarbit(cv, M, AC, dk, lt, st, n) {   // a sparrow -> a hawk -> a great eagle
    const f = g3(st, n, 0.75, 1, 1.2), by = 12 * f + 2;
    if (st === 3) for (const s2 of [-1, 1]) { cv.Tri(24, by + 4, 24 + s2 * 22, by + 12, 24 + s2 * 8, by - 4, AC); for (let i = 0; i < 3; i++) cv.Tri(24 + s2 * (12 + i * 3), by + 6 + i, 24 + s2 * (14 + i * 3), by + 6 + i, 24 + s2 * (14 + i * 3), by - 1 + i * 2, dk); }
    cv.Tri(28, by - 4, 30, by - 4, 36, by - 10 * f, dk);                     // tail feathers
    birdBody(cv, M, AC, dk, 24, by, 8 * f, 8 * f); cv.Ellipse(23, by - 1, 5 * f, 5 * f, CREAM());
    if (st < 3) cv.Ellipse(29, by, 5 * f, 4 * f, AC);
    const hy = by + 9 * f;
    cv.Ellipse(23, hy, 6 * f, 5.5 * f, st === 3 ? WHITE() : M);
    cv.Tri(18 - st, hy - 1, 18 - st, hy + 2, 13 - st * 2, hy - 1 - st, BEAK());
    if (st > 1) cv.Line(18, hy + 3, 26, hy + 4, dk);                       // fierce brow
    return [[20, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Swoopcub(cv, M, AC, dk, lt, st, n) {   // a flying squirrel -> a glider -> a great gliding colugo
    const f = g3(st, n, 0.75, 1, 1.2), cy = 20;
    cv.Tri(24 - 4, cy + 2, 24 - 18 * f, cy - 6 * f, 24 - 16 * f, cy + 10 * f, lightOf(M, 0.2)); cv.Tri(24 + 4, cy + 2, 24 + 18 * f, cy - 6 * f, 24 + 16 * f, cy + 10 * f, lightOf(M, 0.2));   // the gliding membrane
    cv.Ellipse(24, cy - 12 * f, 3 * f, 6 * f, M);
    cv.Ellipse(24, cy, 6 * f, 8 * f, M); cv.Ellipse(24, cy - 1, 3.5 * f, 6 * f, CREAM());
    const hy = cy + 10 * f;
    cv.Ellipse(24, hy, 6 * f, 5 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 5 * f, hy + 4 * f, 2.5 * f, 3 * f, M);
    if (st === 3) for (const s2 of [-1, 1]) cv.Line(24 + s2 * 16, cy + 9, 24 + s2 * 20, cy + 13, AC);
    return [[24 - 2.5 * f, hy, "big"], [24 + 2.5 * f, hy, "big"]];
  },
  Featherlet(cv, M, AC, dk, lt, st, n) {   // a fluffy owl chick -> a great horned owl
    const big = st > 1, f = big ? 1.2 : 0.85, by = 12 * f + 2;
    birdBody(cv, M, AC, dk, 24, by, 9 * f, 10 * f);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cv.Tri(20 + j * 3, by - 4 + i * 3, 22 + j * 3, by - 4 + i * 3, 21 + j * 3, by - 6 + i * 3, lightOf(M, 0.3));
    if (big) for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 9, by, 3.5, 8, AC);
    const hy = by + 10 * f + 2;
    cv.Ellipse(24, hy, 8 * f, 7 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 3.5 * f, hy, 3.5 * f, 3.5 * f, CREAM());   // facial disc
    cv.Tri(23, hy - 2, 25, hy - 2, 24, hy - 5, BEAK());
    if (big) for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 4, hy + 5, 24 + s2 * 8, hy + 5, 24 + s2 * 8, hy + 11, M);   // horn tufts
    return [[24 - 3.5 * f, hy, big ? "fierce" : "big"], [24 + 3.5 * f, hy, big ? "fierce" : "big"]];
  },
  Plumetot(cv, M, AC, dk, lt, st, n) {   // a peacock chick -> a peacock -> a storm peacock with a great eyed fan
    const f = g3(st, n, 0.75, 1, 1.15), by = 11 * f + 2;
    if (st > 1) { const r = st === 3 ? 20 : 14; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + i * 0.127); cv.Tri(28, by + 2, 28 + Math.cos(a) * 4, by + 2 + Math.sin(a) * 4, 28 + Math.cos(a) * r, by + Math.sin(a) * r, i % 2 ? AC : lightOf(AC, 0.2)); cv.Ellipse(28 + Math.cos(a) * (r - 3), by + Math.sin(a) * (r - 3), 2, 2, H("#2BB3A3")); cv.Set(28 + Math.cos(a) * (r - 3), by + Math.sin(a) * (r - 3), H("#1A3A8A")); } }
    birdBody(cv, M, AC, dk, 22, by, 7 * f, 7 * f);
    cv.Ellipse(19, by + 8 * f, 2.5 * f, 6 * f, M);
    const hy = by + 13 * f;
    cv.Ellipse(19, hy, 4.5 * f, 4 * f, M); cv.Tri(15, hy - 1, 15, hy + 1, 11, hy - 1, BEAK());
    for (let i = 0; i < (st === 1 ? 1 : 3); i++) { cv.Line(19 + i * 2 - 2, hy + 3, 19 + i * 2 - 2, hy + 7, M); cv.Ellipse(19 + i * 2 - 2, hy + 8, 1.2, 1.2, AC); }   // crest
    return [[18, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Weevilkit(cv, M, AC, dk, lt, st, n) {   // a long-snouted weevil -> an armoured weevil -> a giant rhinoceros beetle
    const f = g3(st, n, 0.78, 1, 1.18), cx = 27, cy = 10 * f + 3;
    for (const lx of [-6, 0, 6]) { cv.Line(cx + lx - 2, cy - 4, cx + lx - 4, 2, dk); cv.Line(cx + lx + 2, cy - 4, cx + lx + 4, 2, dk); }
    cv.Ellipse(cx, cy, 12 * f, 8 * f, M); cv.Line(cx - 2, cy - 7 * f, cx + 2, cy + 7 * f, dk);
    cv.Ellipse(cx - 4, cy + 3, 4 * f, 2.5 * f, lightOf(M, 0.4));
    const hx = cx - 12 * f, hy = cy + 1;
    cv.Ellipse(hx, hy, 5 * f, 4.5 * f, M);
    if (st < 3) { cv.Line(hx - 3, hy - 1, hx - 11 * f, hy - 4, M); cv.Line(hx - 3, hy, hx - 11 * f, hy - 3, M); for (const s2 of [-1, 1]) cv.Line(hx - 6, hy, hx - 7, hy + s2 * 5, dk); }
    else { cv.Tri(hx - 3, hy + 1, hx - 3, hy + 4, hx - 12, hy + 14, M); cv.Tri(hx - 11, hy + 12, hx - 8, hy + 12, hx - 13, hy + 17, M); cv.Tri(hx + 1, hy + 4, hx + 4, hy + 4, hx + 1, hy + 10, M); }
    return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Zappip(cv, M, AC, dk, lt, st, n) {   // a firefly -> a crowned firefly queen
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 20;
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 8 * f, cy + 6, 7 * f, 3.5 * f, new Color32(225, 245, 255, 170));
    cv.Ellipse(24, cy - 7 * f, 6 * f, 8 * f, H("#FFF176")); cv.Ellipse(24, cy - 7 * f, 8 * f, 10 * f, new Color32(255, 241, 118, 70));   // glowing tail
    cv.Ellipse(24, cy + 2, 5 * f, 4 * f, M);
    cv.Ellipse(24, cy + 8 * f, 5 * f, 4.5 * f, M);
    for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 2, cy + 11 * f, 24 + s2 * 5, cy + 16 * f, dk); cv.Ellipse(24 + s2 * 5, cy + 16 * f, 1.4, 1.4, H("#FFF176")); }
    if (big) for (let i = -1; i <= 1; i++) cv.Tri(24 + i * 3 - 1.5, cy + 12 * f, 24 + i * 3 + 1.5, cy + 12 * f, 24 + i * 3, cy + 15 * f + (i === 0 ? 2 : 0), H("#FFD54F"));
    return [[22, cy + 8 * f, big ? "normal" : "big"], [26, cy + 8 * f, big ? "normal" : "big"]];
  },
  Fernling(cv, M, AC, dk, lt, st, n) {   // a fern chameleon -> a chameleon with a curled fern tail -> a leafy dragon
    const f = g3(st, n, 0.78, 1, 1.18), by = 11 * f + 2, rx = 11 * f;
    cv.Ellipse(26 + rx + 3, by - 3, 4 * f, 4 * f, M); cv.Ellipse(26 + rx + 3, by - 3, 2 * f, 2 * f, lightOf(M, 0.3));   // curled tail
    for (const lx of [26 - rx + 4, 26 + rx - 4]) { cv.Line(lx, by - 3, lx - 2, 2, dk); cv.Line(lx + 1, by - 3, lx + 3, 2, dk); }
    cv.Ellipse(26, by, rx, 6 * f, M); cv.Ellipse(25, by - 3, rx - 4, 2.5, lightOf(M, 0.4));
    for (let i = 0; i < 3 + st; i++) cv.Tri(18 + i * 4, by + 5 * f - 1, 21 + i * 4, by + 5 * f - 1, 19 + i * 4, by + 5 * f + 4 + st, AC);   // fern fronds down its back
    if (st === n && n > 2) for (const s2 of [-1, 1]) cv.Tri(26, by + 4, 26 + s2 * 15, by + 14, 26 + s2 * 6, by + 18, H("#4FAE4A"));
    const hx = 26 - rx, hy = by + 4 * f;
    cv.Ellipse(hx, hy, 6 * f, 5.5 * f, M); cv.Tri(hx - 1, hy + 4, hx + 5, hy + 3, hx + 4, hy + 9 * f, M);   // casque
    cv.Ellipse(hx - 1, hy, 2.8 * f, 2.8 * f, lightOf(M, 0.45));
    return [[hx - 1, hy, st === 1 ? "big" : st === n ? "fierce" : "normal"]];
  },
  Cracklebit(cv, M, AC, dk, lt, st, n) {   // a cicada -> a horned cicada with buzzing wings
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 16;
    for (const s2 of [-1, 1]) { cv.Tri(24, cy + 2, 24 + s2 * 16 * f, cy - 10 * f, 24 + s2 * 5, cy - 12 * f, new Color32(225, 250, 255, 170)); cv.Line(24, cy + 2, 24 + s2 * 15 * f, cy - 10 * f, AC); }
    cv.Ellipse(24, cy - 2, 6 * f, 10 * f, M); for (let i = 0; i < 3; i++) cv.Line(24 - 5 * f, cy - 8 + i * 3, 24 + 5 * f, cy - 8 + i * 3, dk);
    cv.Ellipse(24, cy + 10 * f, 7 * f, 5 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 6 * f, cy + 10 * f, 2.5, 2.5, lightOf(AC, 0.3));
    if (big) { cv.Line(23, cy + 14, 20, cy + 22, H("#FFE14D")); cv.Line(20, cy + 22, 23, cy + 23, H("#FFE14D")); cv.Line(23, cy + 23, 20, cy + 30, H("#FFE14D")); }
    return [[24 - 6 * f, cy + 10 * f, "glowy"], [24 + 6 * f, cy + 10 * f, "glowy"]];
  },
  Blighttot(cv, M, AC, dk, lt, st, n) {   // a spiny caterpillar -> a spiked cocoon -> a poison moth with skull markings
    if (st === 1) {
      for (let i = 0; i < 5; i++) { cv.Ellipse(14 + i * 5, 7 + (i === 0 ? 3 : 0), 4, 4, i % 2 ? AC : M); cv.Tri(13 + i * 5, 10 + (i === 0 ? 3 : 0), 15 + i * 5, 10 + (i === 0 ? 3 : 0), 14 + i * 5, 15 + (i === 0 ? 3 : 0), H("#B04FD9")); }
      cv.Ellipse(11, 13, 5, 5, M);
      return [[9, 14, "big"], [13, 14, "big"]];
    }
    if (st === 2) {
      cv.Line(24, 46, 24, 38, dk); cv.Ellipse(24, 22, 8, 15, M);
      for (let i = 0; i < 5; i++) for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 6, 12 + i * 5, 24 + s2 * 6, 14 + i * 5, 24 + s2 * 11, 13 + i * 5, H("#B04FD9"));
      cv.Line(18, 22, 30, 24, dk);
      return [[21, 30, "fierce"], [27, 30, "fierce"]];
    }
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 12, 28, 11, 9, AC); cv.Ellipse(24 + s2 * 10, 13, 8, 6, shadeOf(AC, 0.8)); cv.Ellipse(24 + s2 * 12, 28, 4, 4, WHITE()); cv.Ellipse(24 + s2 * 12, 28, 2, 2, H("#1A1A1A")); }
    cv.Ellipse(24, 18, 4, 10, M); cv.Ellipse(24, 30, 5.5, 5, M);
    for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 2, 34, 24 + s2 * 7, 42, dk); cv.Line(24 + s2 * 7, 42, 24 + s2 * 9, 40, dk); }
    return [[22, 31, "glowy"], [26, 31, "glowy"]];
  },
});


// ---------------- hand-designed families, batch 4 ----------------
Object.assign(FAMILY_ART, {
  Sludgelet(cv, M, AC, dk, lt, st, n) {   // a sludge blob -> a sludge snail with a bug shell -> a toxic hermit with a smokestack shell
    const f = g3(st, n, 0.75, 1, 1.18);
    if (st > 1) { cv.Ellipse(29, 14 * f, 9 * f, 9 * f, AC); cv.Ring(29, 14 * f, 5 * f, 5 * f, shadeOf(AC, 0.7)); cv.Ring(29, 14 * f, 2 * f, 2 * f, shadeOf(AC, 0.7)); }
    if (st === 3) { cv.Rect(31, 22, 35, 32, H("#6D6D7A")); cv.Ellipse(33, 36, 4, 3, new Color32(170, 230, 90, 180)); cv.Ellipse(36, 40, 3, 2.5, new Color32(170, 230, 90, 140)); }
    cv.Ellipse(22, 6, 14 * f, 4, M);
    for (const [x, h] of [[12, 3], [18, 5], [26, 4], [33, 2]]) cv.Ellipse(x, 4 - h * 0.3, 2, h * 0.5, M);   // drips
    cv.Ellipse(st === 1 ? 24 : 16, 10 * f, 8 * f, 8 * f, M); cv.Ellipse((st === 1 ? 24 : 16) - 3, 12 * f, 2.5, 1.8, lightOf(M, 0.5));
    for (const [x, y] of [[st === 1 ? 30 : 10, 4], [st === 1 ? 17 : 22, 8]]) cv.Ring(x, y, 1.6, 1.6, lightOf(M, 0.4));   // bubbles
    const ex = st === 1 ? 24 : 16;
    return [[ex - 3, 11 * f, st === 1 ? "big" : "sleepy"], [ex + 3, 11 * f, st === 1 ? "big" : "sleepy"]];
  },
  Mandipip(cv, M, AC, dk, lt, st, n) {   // a stag beetle larva -> a stag beetle with huge mandibles
    const big = st > 1, f = big ? 1.15 : 0.85, cy = 10 * f + 2;
    for (const lx of [-6, 0, 6]) { cv.Line(26 + lx - 2, cy - 4, 26 + lx - 4, 2, dk); cv.Line(26 + lx + 2, cy - 4, 26 + lx + 4, 2, dk); }
    cv.Ellipse(28, cy, 11 * f, 8 * f, M); cv.Line(28, cy - 8 * f, 28, cy + 8 * f, dk); cv.Ellipse(24, cy + 3, 3 * f, 2, lightOf(M, 0.45));
    const hx = 28 - 11 * f - 2, hy = cy + 1;
    if (big) for (const s2 of [-1, 1]) { cv.Line(hx - 3, hy + s2 * 2, hx - 12, hy + s2 * 7, AC); cv.Line(hx - 3, hy + s2 * 2 + 1, hx - 12, hy + s2 * 7 + 1, AC); cv.Line(hx - 12, hy + s2 * 7, hx - 15, hy + s2 * 3, AC); cv.Line(hx - 8, hy + s2 * 5, hx - 8, hy + s2 * 8, AC); }
    else for (const s2 of [-1, 1]) cv.Tri(hx - 3, hy + s2 * 2, hx - 3, hy + s2 * 3, hx - 7, hy + s2 * 4, AC);
    cv.Ellipse(hx, hy, 5 * f, 4.5 * f, M);
    return [[hx - 1, hy + 1, big ? "fierce" : "big"]];
  },
  Glimmerkit(cv, M, AC, dk, lt, st, n) {   // a crystal fox kit -> a gem fox -> a nine-gem prism fox
    const f = g3(st, n, 0.78, 1, 1.15), by = 9 * f + 2, rx = 9 * f;
    const tails = st === 1 ? 1 : st === 2 ? 3 : 5;
    for (let i = 0; i < tails; i++) { const a = Math.PI * (0.12 + i * 0.32 / Math.max(1, tails - 1)) ; const tx = 26 + rx + Math.cos(a) * 10 * f, ty = by + 2 + Math.sin(a) * 12 * f; cv.Line(26 + rx - 2, by + 1, tx, ty, M); cv.Line(26 + rx - 2, by + 2, tx, ty + 1, M); cv.Tri(tx - 2, ty, tx + 2, ty, tx, ty + 5, AC); }
    quad(cv, 26, by, rx, 5 * f, M, dk, 1);
    cv.Ellipse(24, by + 1, 5 * f, 3 * f, CREAM());
    const hx = 26 - rx + 1, hy = by + 6 * f;
    cv.Ellipse(hx, hy, 6 * f, 5 * f, M); cv.Tri(hx - 4, hy - 2, hx - 4, hy + 1, hx - 9 * f, hy - 1, M); cv.Ellipse(hx - 2, hy - 2, 3, 2, CREAM());
    for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 2, hy + 3 * f, hx + s2 * 6 * f, hy + 3 * f, hx + s2 * 5 * f, hy + 10 * f, M);
    cv.Tri(hx - 1.5, hy + 3, hx + 1.5, hy + 3, hx, hy + 6, H("#BFF0FF"));
    return [[hx - 1, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Thrumpip(cv, M, AC, dk, lt, st, n) {   // a wind-up tin beetle -> a clockwork scarab with a big key
    const big = st > 1, f = big ? 1.15 : 0.85, cy = 10 * f + 2;
    for (const lx of [-6, 0, 6]) { cv.Line(24 + lx - 2, cy - 4, 24 + lx - 4, 2, dk); cv.Line(24 + lx + 2, cy - 4, 24 + lx + 4, 2, dk); }
    cv.Ellipse(24, cy, 12 * f, 9 * f, M); cv.Ellipse(24, cy, 8 * f, 6 * f, lightOf(M, 0.3));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cv.Ellipse(24 + Math.cos(a) * 9 * f, cy + Math.sin(a) * 7 * f, 1.4, 1.4, dk); }   // rivets
    cv.Rect(23, cy + 9 * f, 25, cy + 13 * f, AC); cv.Ellipse(20, cy + 15 * f, 3.5, 2.5, AC); cv.Ellipse(28, cy + 15 * f, 3.5, 2.5, AC);   // wind-up key
    if (big) { cv.Ellipse(24, cy, 3, 3, H("#FFD54F")); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; cv.Set(24 + Math.cos(a) * 4, cy + Math.sin(a) * 4, H("#FFD54F")); } }
    cv.Ellipse(24 - 12 * f, cy - 1, 4 * f, 4 * f, M);
    return [[24 - 13 * f, cy, big ? "visor" : "big"]];
  },
  Cobblelet(cv, M, AC, dk, lt, st, n) {   // a pebble hedgehog -> a cobble hedgehog -> a crystal-spined boulderhog
    const f = g3(st, n, 0.75, 1, 1.2), by = 10 * f + 2;
    for (const lx of [17, 30]) cv.Rect(lx - 1.5, 2, lx + 1.5, 5, dk);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.05 + i * 0.15); const r = 11 * f; cv.Tri(24 + Math.cos(a) * r * 0.5 - 2, by + Math.sin(a) * r * 0.5, 24 + Math.cos(a) * r * 0.5 + 2, by + Math.sin(a) * r * 0.5, 24 + Math.cos(a) * (r + 3 + st * 2), by + Math.sin(a) * (r + 3 + st * 2), st === 3 ? (i % 2 ? AC : H("#BFF0FF")) : shadeOf(M, 0.75)); }
    cv.Ellipse(24, by, 11 * f, 8 * f, M);
    for (const [x, y] of [[20, by + 3], [28, by + 4], [25, by - 2]]) cv.Ellipse(x, y, 2.6 * f, 2 * f, lightOf(M, 0.3));   // pebbles
    const hx = 24 - 11 * f, hy = by;
    cv.Ellipse(hx, hy, 5 * f, 4.5 * f, CREAM()); cv.Ellipse(hx - 4 * f, hy, 1.4, 1.2, dk);
    return [[hx, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Shalebud(cv, M, AC, dk, lt, st, n) {   // a slate-shell trilobite -> a great armoured trilobite
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 8 * f + 2;
    for (let i = 0; i < 7; i++) { cv.Line(14 + i * 4 * f, cy - 2, 12 + i * 4 * f, 2, dk); }
    cv.Ellipse(24, cy, 14 * f, 6 * f, M);
    for (let i = 0; i < 6; i++) cv.Line(14 + i * 4 * f, cy - 5 * f, 14 + i * 4 * f, cy + 5 * f, shadeOf(M, 0.7));   // segments
    cv.Ellipse(24, cy, 3 * f, 6 * f, lightOf(M, 0.25));
    cv.Ellipse(24 - 13 * f, cy + 1, 6 * f, 5 * f, M);
    if (big) for (const s2 of [-1, 1]) cv.Tri(24 - 13 * f, cy + s2 * 3, 24 - 11 * f, cy + s2 * 3, 24 - 20 * f, cy + s2 * 9, AC);   // cheek spines
    return [[24 - 15 * f, cy + 2, big ? "visor" : "big"], [24 - 11 * f, cy + 2, big ? "visor" : "big"]];
  },
  Murkling(cv, M, AC, dk, lt, st, n) {   // a sneaky raccoon kit -> a masked raccoon -> a shadow-cloaked bandit raccoon
    const f = g3(st, n, 0.78, 1, 1.18), by = 11 * f + 2;
    cv.Ellipse(33, by + 4, 5 * f, 10 * f, M); for (let i = 0; i < 4; i++) cv.Rect(33 - 5 * f, by - 3 + i * 4 * f, 33 + 5 * f, by - 2 + i * 4 * f, dk);   // ringed tail
    if (st === 3) cv.Tri(24, by + 9 * f, 12, 2, 36, 2, new Color32(50, 40, 80, 230));   // cloak
    cv.Rect(19, 2, 22, by - 5, dk); cv.Rect(26, 2, 29, by - 5, dk);
    cv.Ellipse(24, by, 8 * f, 9 * f, M); cv.Ellipse(24, by - 1, 5 * f, 7 * f, CREAM());
    const hy = by + 9 * f + 3 * f;
    cv.Ellipse(24, hy, 7 * f, 6 * f, M); cv.Ellipse(24, hy - 2.5 * f, 4 * f, 2.5 * f, CREAM());
    cv.Rect(24 - 6 * f, hy, 24 + 6 * f, hy + 2.5 * f, dk);                  // bandit mask
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 2 * f, hy + 4 * f, 24 + s2 * 6 * f, hy + 4 * f, 24 + s2 * 5 * f, hy + 8 * f, M);
    if (st > 1) cv.Ellipse(24 - 8 * f - 2, by + 2, 2.5, 2.5, H("#FFD54F"));   // a stolen coin
    return [[24 - 3 * f, hy + 1, st === 1 ? "big" : "fierce"], [24 + 3 * f, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Coglet(cv, M, AC, dk, lt, st, n) {   // a gear sprite -> two meshed gears -> a gear golem
    const gear = (x, y, r, c) => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; cv.Ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.28, r * 0.28, c); } cv.Ellipse(x, y, r, r, c); cv.Ellipse(x, y, r * 0.35, r * 0.35, dk); };
    if (st === 1) { gear(24, 20, 9, M); cv.Ellipse(24, 20, 3, 3, AC); return [[21, 23, "big"], [27, 23, "big"]]; }
    if (st === 2) { gear(18, 22, 9, M); gear(31, 16, 7, lightOf(M, 0.2)); return [[15, 25, "normal"], [21, 25, "normal"]]; }
    for (const lx of [18, 30]) cv.Rect(lx - 3, 2, lx + 3, 12, shadeOf(M, 0.8));
    gear(24, 20, 10, M); cv.Ellipse(24, 20, 4, 4, AC);
    for (const s2 of [-1, 1]) gear(24 + s2 * 14, 22, 5, lightOf(M, 0.2));
    cv.Rect(19, 31, 29, 39, M); cv.Rect(20, 34, 28, 36, dk);
    return [[22, 35, "visor"], [26, 35, "visor"]];
  },
  Boulderkin(cv, M, AC, dk, lt, st, n) {   // a rolling boulder armadillo -> rolled up with spikes -> a mountain armadillo
    const f = g3(st, n, 0.78, 1, 1.18), by = 11 * f + 2;
    for (const lx of [16, 22, 28, 34]) cv.Rect(lx - 2, 2, lx + 2, 7, dk);
    cv.Ellipse(25, by, 12 * f, 10 * f, M);
    for (let i = 0; i < 4; i++) cv.Line(17 + i * 5 * f, by - 9 * f, 15 + i * 5 * f, by + 9 * f, shadeOf(M, 0.7));   // bands
    if (st > 1) for (let i = 0; i < 5; i++) { const a = Math.PI * (0.15 + i * 0.17); cv.Tri(25 + Math.cos(a) * 9 * f - 1.5, by + Math.sin(a) * 9 * f, 25 + Math.cos(a) * 9 * f + 1.5, by + Math.sin(a) * 9 * f, 25 + Math.cos(a) * 14 * f, by + Math.sin(a) * 14 * f, AC); }
    const hx = 25 - 12 * f, hy = by - 1;
    cv.Ellipse(hx, hy, 4.5 * f, 4 * f, lightOf(M, 0.2)); cv.Tri(hx - 3, hy - 1, hx - 3, hy + 1, hx - 7 * f, hy - 1, lightOf(M, 0.2));
    for (const s2 of [-1, 1]) cv.Ellipse(hx + 2 + s2 * 2, hy + 4 * f, 1.6, 2.5, lightOf(M, 0.2));
    return [[hx, hy + 1, st === 1 ? "big" : st === n ? "fierce" : "normal"]];
  },
  Geodetot(cv, M, AC, dk, lt, st, n) {   // a closed geode -> a cracked geode crab -> a crystal king crab
    const f = g3(st, n, 0.75, 1, 1.18), cy = 10 * f + 3;
    if (st > 1) for (const s2 of [-1, 1]) { for (let i = 0; i < 3; i++) cv.Line(24 + s2 * (6 + i * 3), cy - 3, 24 + s2 * (8 + i * 3), 2, dk); cv.Line(24 + s2 * 10 * f, cy + 2, 24 + s2 * 15 * f, cy + 8 * f, M); cv.Ellipse(24 + s2 * 16 * f, cy + 10 * f, 4 * f, 3.5 * f, M); cv.Tri(24 + s2 * 15 * f, cy + 12 * f, 24 + s2 * 18 * f, cy + 12 * f, 24 + s2 * 17 * f, cy + 15 * f, M); }
    cv.Ellipse(24, cy, 11 * f, 9 * f, M);
    if (st > 1) { cv.Ellipse(24, cy + 4 * f, 7 * f, 5 * f, shadeOf(M, 0.6)); for (let i = 0; i < 4 + st; i++) { const x = 19 + i * (10 * f / (3 + st)); cv.Tri(x - 1.5, cy + 2 * f, x + 1.5, cy + 2 * f, x, cy + (5 + (i % 2) * 3) * f + (st === 3 ? 3 : 0), i % 2 ? AC : lightOf(AC, 0.4)); } }
    else { cv.Line(16, cy + 2, 22, cy + 5, dk); cv.Line(22, cy + 5, 27, cy + 2, dk); }
    return [[24 - 4 * f, cy - 2, st === 1 ? "big" : "normal"], [24 + 4 * f, cy - 2, st === 1 ? "big" : "normal"]];
  },
  Claypup(cv, M, AC, dk, lt, st, n) {   // a clay pot pup -> a pottery hound with glaze stripes -> an ancient clay guardian lion
    const f = g3(st, n, 0.78, 1, 1.18), by = 11 * f + 2;
    if (st === 3) { cv.Rect(17, 2, 33, 6, shadeOf(M, 0.75)); cv.Rect(15, 5, 35, 7, shadeOf(M, 0.85)); }   // a plinth
    for (const lx of [18, 30]) cv.Rect(lx - 2.5, st === 3 ? 7 : 2, lx + 2.5, by - 5, M);
    cv.Ellipse(24, by, 10 * f, 8 * f, M);
    for (let i = 0; i < 2; i++) cv.Rect(24 - 9 * f, by - 2 + i * 4, 24 + 9 * f, by - 1 + i * 4, AC);   // glaze stripes
    const hy = by + 10 * f;
    if (st === 3) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; cv.Ellipse(24 + Math.cos(a) * 9, hy + Math.sin(a) * 8, 3.5, 3.5, AC); }   // mane of curls
    cv.Ellipse(24, hy, 7 * f, 6 * f, M); cv.Ellipse(24, hy - 2.5, 4 * f, 2.5 * f, lightOf(M, 0.3));
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 6 * f, hy + 4 * f, 2.5, 2.5, M);
    cv.Line(19, hy + 5 * f, 29, hy + 5 * f, shadeOf(M, 0.6));                 // a crack line across the brow
    return [[24 - 3 * f, hy + 1, st === 1 ? "big" : st === n ? "glowy" : "normal"], [24 + 3 * f, hy + 1, st === 1 ? "big" : st === n ? "glowy" : "normal"]];
  },
  Flinttot(cv, M, AC, dk, lt, st, n) {   // a flint arrowhead bird -> a spearhead-beaked flint bird
    const big = st > 1, f = big ? 1.15 : 0.85, by = 12 * f + 2;
    birdBody(cv, M, AC, dk, 26, by, 8 * f, 8 * f);
    for (let i = 0; i < 3; i++) cv.Tri(30 + i * 2, by + 2 - i * 3, 32 + i * 2, by - i * 3, 38 + i * 2 + st * 2, by - 2 - i * 3, shadeOf(M, 0.8));   // flint wing chips
    const hy = by + 9 * f;
    cv.Ellipse(24, hy, 6 * f, 5.5 * f, M);
    cv.Tri(19, hy - 2, 19, hy + 2, 19 - (big ? 13 : 7), hy, AC); cv.Line(19, hy, 19 - (big ? 12 : 6), hy, shadeOf(AC, 0.6));   // stone spear beak
    if (big) cv.Tri(24, hy + 5, 28, hy + 5, 30, hy + 11, AC);
    return [[22, hy + 1, big ? "fierce" : "big"]];
  },
  Waddlekit(cv, M, AC, dk, lt, st, n) {   // a duckling -> a bonnet duck -> a fluffy fairy goose with a ribbon
    const f = g3(st, n, 0.75, 1, 1.18), by = 10 * f + 2;
    for (const x of [20, 28]) cv.Ellipse(x, 3, 3.5, 1.6, BEAK());
    cv.Ellipse(24, by, 10 * f, 8 * f, M); cv.Tri(32, by + 2, 32, by + 5, 38, by + 6, M);
    cv.Ellipse(26, by + 1, 5 * f, 4 * f, lightOf(M, 0.3));
    const hx = 19, hy = by + 6 * f + (st === 3 ? 6 : 2);
    if (st === 3) { cv.Rect(18, by + 4, 21, hy - 3, M); cv.Line(hx + 2, by + 8, hx + 10, by + 4, AC); cv.Line(hx + 2, by + 9, hx + 9, by + 2, AC); }
    cv.Ellipse(hx, hy, 5.5 * f, 5 * f, M); cv.Ellipse(hx - 5 * f, hy - 1, 3.5 * f, 1.8 * f, BEAK());
    if (st === 1) for (let i = 0; i < 3; i++) cv.Line(hx - 1 + i, hy + 4, hx - 2 + i * 2, hy + 7, M);
    if (st >= 2) { cv.Ellipse(hx + 3, hy + 4, 4, 2.5, AC); cv.Ellipse(hx + 7, hy + 4, 2.5, 2, AC); }   // bow
    return [[hx - 1, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Breezetot(cv, M, AC, dk, lt, st, n) {   // a crow chick -> a crow -> a shadow crow with a storm cloak
    const f = g3(st, n, 0.75, 1, 1.2), by = 12 * f + 2;
    if (st > 1) for (const s2 of [-1, 1]) { cv.Tri(24, by + 4, 24 + s2 * (10 + st * 5), by + 2 + st * 2, 24 + s2 * 6, by - 4, M); for (let i = 0; i < 3; i++) cv.Tri(24 + s2 * (8 + i * 3), by - 1, 24 + s2 * (10 + i * 3), by - 1, 24 + s2 * (9 + i * 3), by - 5 - i, M); }
    cv.Tri(28, by - 4, 31, by - 4, 36, by - 9 * f, M);
    birdBody(cv, M, AC, dk, 24, by, 7 * f, 8 * f);
    if (st === 3) cv.Ellipse(24, by + 2, 4, 3, AC);   // a sickle-moon mark
    const hy = by + 9 * f;
    cv.Ellipse(23, hy, 6 * f, 5.5 * f, M); cv.Tri(18, hy - 1, 18, hy + 2, 12 - st, hy, H("#4A4A55"));
    if (st > 1) for (let i = 0; i < 3; i++) cv.Tri(24 + i * 2, hy + 4, 26 + i * 2, hy + 4, 27 + i * 3, hy + 8 + i, M);   // swept crest
    return [[21, hy + 1, st === 1 ? "big" : "glowy"]];
  },
  Lumipup(cv, M, AC, dk, lt, st, n) {   // a lantern puppy -> a starlight hound with a glowing tail lamp
    const big = st > 1, f = big ? 1.15 : 0.85, by = 9 * f + 2, rx = 9 * f;
    cv.Line(26 + rx - 1, by + 2, 26 + rx + 5, by + 8 * f, M); cv.Ellipse(26 + rx + 5, by + 9 * f + 1, 4 * f, 4 * f, new Color32(255, 241, 150, 110)); cv.Ellipse(26 + rx + 5, by + 9 * f + 1, 2.5 * f, 2.5 * f, H("#FFF59D"));   // lamp tail
    quad(cv, 26, by, rx, 5 * f, M, dk, 1);
    for (const [x, y] of [[22, by + 2], [29, by + 1]]) cv.Set(x, y, H("#FFF59D"));
    const hx = 26 - rx + 1, hy = by + 6 * f;
    cv.Ellipse(hx, hy, 6.5 * f, 5.5 * f, M); cv.Ellipse(hx - 2, hy - 2, 3.5, 2, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 6 * f, hy - 1, 2.5, 5 * f, shadeOf(M, 0.85));   // floppy ears
    if (big) for (let i = 0; i < 3; i++) cv.Set(hx - 3 + i * 3, hy + 6, H("#FFF59D"));
    return [[hx - 2.5 * f, hy + 1, "big"], [hx + 2.5 * f, hy + 1, "big"]];
  },
  Wishbit(cv, M, AC, dk, lt, st, n) {   // a shooting-star sprite -> a star with ribbon wings -> a wish-granting star fairy
    const f = g3(st, n, 0.75, 1, 1.18), cy = 22;
    if (st > 1) for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 6, cy, 24 + s2 * 18 * f, cy - 8, AC); cv.Line(24 + s2 * 6, cy + 1, 24 + s2 * 18 * f, cy - 7, AC); cv.Line(24 + s2 * 18 * f, cy - 8, 24 + s2 * 15 * f, cy - 14, AC); }
    for (let i = 0; i < 4; i++) cv.Ellipse(30 + i * 3, cy - 6 - i * 3, 2.5 - i * 0.4, 2.5 - i * 0.4, lightOf(AC, 0.4));   // sparkle trail
    const pts = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 4.5 : 11) * f; pts.push([24 + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    for (let i = 0; i < 10; i += 2) cv.Tri(24, cy, pts[i][0], pts[i][1], pts[(i + 1) % 10][0], pts[(i + 1) % 10][1], M), cv.Tri(24, cy, pts[i][0], pts[i][1], pts[(i + 9) % 10][0], pts[(i + 9) % 10][1], M);
    cv.Ellipse(24, cy, 5 * f, 5 * f, lightOf(M, 0.3));
    if (st === 3) { cv.Ring(24, cy + 14, 5, 1.5, H("#FFE27A")); }               // halo
    return [[22, cy + 1, "big"], [26, cy + 1, "big"]];
  },
});


// ---------------- hand-designed families, batch 5 ----------------
// stands upright: two legs, a body, and returns where the head goes
function upright(cv, cx, f, M, dk, belly) { const by = 11 * f + 3; cv.Rect(cx - 5 * f, 2, cx - 2 * f, by - 5, dk); cv.Rect(cx + 2 * f, 2, cx + 5 * f, by - 5, dk); cv.Ellipse(cx, by, 8 * f, 9 * f, M); if (belly) cv.Ellipse(cx, by - 1, 5 * f, 7 * f, belly); return by + 9 * f + 3 * f; }
Object.assign(FAMILY_ART, {
  Gustbud(cv, M, AC, dk, lt, st, n) {   // a swift chick -> a fork-tailed swift -> a crowned swallow king
    const f = g3(st, n, 0.75, 1, 1.2), by = 12 * f + 2;
    for (const s2 of [-1, 1]) cv.Tri(30, by - 2, 30 + s2 * 2, by - 3, 36 + s2 * 2 + st * 2, by - 6 - st * 4, M);   // forked tail
    if (st > 1) for (const s2 of [-1, 1]) cv.Tri(24, by + 3, 24 + s2 * (12 + st * 5), by + 9 + st, 24 + s2 * 6, by - 2, M);   // long scythe wings
    birdBody(cv, M, AC, dk, 24, by, 7 * f, 7 * f); cv.Ellipse(23, by - 1, 4 * f, 5 * f, WHITE());
    const hy = by + 8 * f;
    cv.Ellipse(23, hy, 5.5 * f, 5 * f, M); cv.Ellipse(21, hy - 2, 3 * f, 2 * f, AC); cv.Tri(18, hy, 18, hy + 1, 14, hy, BEAK());
    if (st === 3) for (let i = -1; i <= 1; i++) cv.Tri(23 + i * 3 - 1.5, hy + 5, 23 + i * 3 + 1.5, hy + 5, 23 + i * 3, hy + 9 + (i === 0 ? 2 : 0), H("#FFD54F"));
    return [[21, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Burblecub(cv, M, AC, dk, lt, st, n) {   // a hippo calf blowing bubbles -> a big hippo with a bubble shield
    const big = st > 1, f = big ? 1.2 : 0.85, by = 9 * f + 2;
    if (big) { cv.Ring(24, 22, 21, 18, new Color32(190, 235, 255, 200)); cv.Ellipse(14, 34, 2, 2, new Color32(230, 250, 255, 220)); }
    quad(cv, 26, by, 12 * f, 7 * f, M, dk, 2);
    cv.Ellipse(26, by - 2, 9 * f, 3 * f, lightOf(M, 0.3));
    const hx = 26 - 11 * f, hy = by + 5 * f;
    cv.Ellipse(hx, hy, 7 * f, 6 * f, M); cv.Ellipse(hx - 4 * f, hy - 2, 5 * f, 4 * f, lightOf(M, 0.25));
    for (const s2 of [-1, 1]) cv.Ellipse(hx - 6 * f, hy - 1 + s2 * 1.5, 1, 0.8, dk);
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 3 * f, hy + 5 * f, 1.8, 1.8, M);
    for (const [x, y, r] of [[hx - 10, hy + 5, 2.5], [hx - 13, hy + 10, 1.8], [hx - 9, hy + 13, 1.3]]) cv.Ring(x, y, r, r, H("#BFEFFF"));
    return [[hx - 1, hy + 2, big ? "sleepy" : "big"], [hx + 3, hy + 2, big ? "sleepy" : "big"]];
  },
  Fizzling(cv, M, AC, dk, lt, st, n) {   // a spark bat -> a lightning-winged bat -> a great storm bat
    const f = g3(st, n, 0.75, 1, 1.2), cy = 22;
    for (const s2 of [-1, 1]) { const w = (9 + st * 4) * f; cv.Tri(24 + s2 * 4, cy + 4, 24 + s2 * w, cy + 8, 24 + s2 * w * 0.7, cy - 6, M); for (let i = 0; i < 3; i++) cv.Tri(24 + s2 * (5 + i * w * 0.25), cy - 2, 24 + s2 * (5 + (i + 1) * w * 0.25), cy - 2, 24 + s2 * (5 + (i + 0.5) * w * 0.25), cy - 6, new Color32(0, 0, 0, 0));
      if (st > 1) { cv.Line(24 + s2 * 6, cy + 3, 24 + s2 * 10, cy - 1, AC); cv.Line(24 + s2 * 10, cy - 1, 24 + s2 * 13, cy + 3, AC); cv.Line(24 + s2 * 13, cy + 3, 24 + s2 * w * 0.9, cy, AC); } }
    cv.Ellipse(24, cy, 6 * f, 7 * f, M); cv.Ellipse(24, cy - 1, 3.5 * f, 5 * f, lightOf(M, 0.3));
    const hy = cy + 8 * f;
    cv.Ellipse(24, hy, 6 * f, 5 * f, M);
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 2, hy + 3, 24 + s2 * 6 * f, hy + 3, 24 + s2 * 5 * f, hy + 10 * f, M); cv.Tri(24 + s2 * 3, hy + 4, 24 + s2 * 5 * f, hy + 4, 24 + s2 * 4.5 * f, hy + 8 * f, AC); }
    cv.Tri(22, hy - 3, 23, hy - 3, 22.5, hy - 5, WHITE()); cv.Tri(25, hy - 3, 26, hy - 3, 25.5, hy - 5, WHITE());
    return [[24 - 2.5 * f, hy, st === 1 ? "big" : "fierce"], [24 + 2.5 * f, hy, st === 1 ? "big" : "fierce"]];
  },
  Dustycub(cv, M, AC, dk, lt, st, n) {   // a meerkat pup -> a meerkat lookout -> a sand-armoured meerkat sentinel
    const f = g3(st, n, 0.78, 1, 1.15);
    cv.Line(29, 6, 36, 2 + st, M); cv.Line(29, 7, 37, 3 + st, M);
    const hy = upright(cv, 24, f * 0.95, M, dk, CREAM());
    if (st === 3) { cv.Rect(18, 14, 30, 18, AC); for (let i = 0; i < 4; i++) cv.Set(19 + i * 3, 16, shadeOf(AC, 0.6)); }
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 6 * f, hy - 6 * f, 2, 3, M);   // little paws held up
    cv.Ellipse(24, hy, 5.5 * f, 5.5 * f, M); cv.Ellipse(24, hy - 2, 3 * f, 2.5 * f, CREAM()); cv.Ellipse(24, hy - 1.5, 1, 0.8, dk);
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 2.5 * f, hy + 0.5, 2.6 * f, 2.2 * f, dk); cv.Ellipse(24 + s2 * 5 * f, hy + 3, 1.6, 1.6, M); }   // dark eye patches
    if (st >= 2) cv.Tri(24 - 1, hy + 5, 24 + 1, hy + 5, 24, hy + 8, AC);
    return [[24 - 2.5 * f, hy + 1, st === 1 ? "big" : "normal"], [24 + 2.5 * f, hy + 1, st === 1 ? "big" : "normal"]];
  },
  Umbrapip(cv, M, AC, dk, lt, st, n) {   // a shadow manta -> a horned manta -> a great sky manta with a wide maw
    const f = g3(st, n, 0.7, 0.95, 1.2), cy = 22;
    cv.Line(24, cy - 4, 24 + 3, cy - 14 * f, M); cv.Line(25, cy - 4, 24 + 4, cy - 14 * f, M);   // whip tail
    cv.Tri(24, cy + 8 * f, 24 - 20 * f, cy - 2, 24, cy - 6 * f, M); cv.Tri(24, cy + 8 * f, 24 + 20 * f, cy - 2, 24, cy - 6 * f, M);
    cv.Ellipse(24, cy, 6 * f, 7 * f, M); cv.Ellipse(24, cy - 1, 4 * f, 5 * f, WHITE());
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 12 * f, cy, 2, 1.5, AC); cv.Tri(24 + s2 * 3 * f, cy + 6 * f, 24 + s2 * 6 * f, cy + 6 * f, 24 + s2 * (5 + st) * f, cy + (9 + st * 2) * f, M); }   // horn-fins
    if (st === 3) cv.Rect(19, cy + 3, 29, cy + 5, H("#3A1030"));
    return [[24 - 3 * f, cy + 5 * f, st === 1 ? "big" : "glowy"], [24 + 3 * f, cy + 5 * f, st === 1 ? "big" : "glowy"]];
  },
  Chubtot(cv, M, AC, dk, lt, st, n) {   // a plump pigeon -> a round dove -> a puffed-up storm pigeon
    const f = g3(st, n, 0.78, 1, 1.25), by = 11 * f + 2;
    if (st === 3) for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 13, by + 2, 5, 9, AC);
    cv.Tri(30, by - 2, 32, by - 2, 36, by - 6, M);
    birdBody(cv, M, AC, dk, 24, by, 10 * f, 9 * f);
    cv.Ellipse(22, by + 2, 6 * f, 5 * f, lightOf(M, 0.35)); cv.Ellipse(22, by + 6 * f, 5 * f, 2.5, H("#8FD3B5"));   // shimmery neck
    const hy = by + 9 * f + 2;
    cv.Ellipse(22, hy, 5 * f, 4.5 * f, M); cv.Tri(17, hy - 1, 17, hy + 1, 14, hy, BEAK());
    if (st > 1) cv.Ellipse(22, hy + 4 * f, 2, 2, AC);
    return [[20, hy + 1, st === 1 ? "big" : "sleepy"]];
  },
  Eerietot(cv, M, AC, dk, lt, st, n) {   // a little sheet ghost -> a tall ghost holding a lantern
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 20;
    cv.Ellipse(24, cy + 4 * f, 9 * f, 10 * f, M); cv.Rect(24 - 9 * f, cy - 8 * f, 24 + 9 * f, cy + 4 * f, M);
    for (let i = 0; i < 4; i++) cv.Ellipse(24 - 7 * f + i * 4.6 * f, cy - 8 * f, 2.4 * f, 2.4 * f, M);   // ragged hem
    for (let i = 0; i < 3; i++) cv.Ellipse(24 - 4.6 * f + i * 4.6 * f, cy - 9.5 * f, 2.3 * f, 1.6 * f, new Color32(0, 0, 0, 0));
    if (big) { cv.Line(33, cy, 38, cy - 2, M); cv.Line(38, cy - 2, 38, cy - 6, dk); cv.Rect(35, cy - 13, 41, cy - 6, H("#5D4037")); cv.Rect(36, cy - 12, 40, cy - 7, H("#FFD54F")); cv.Ellipse(38, cy - 9.5, 5, 5, new Color32(255, 220, 120, 60)); }
    cv.Ellipse(24, cy + 1, 2, 1.5, H("#3A2A4A"));
    return [[24 - 3.5 * f, cy + 6 * f, big ? "glowy" : "big"], [24 + 3.5 * f, cy + 6 * f, big ? "glowy" : "big"]];
  },
  Spooklet(cv, M, AC, dk, lt, st, n) {   // a haunted pumpkin -> a jack-o-lantern with vine arms
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 12 * f + 2;
    if (big) for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 9 * f, cy + 2, 24 + s2 * 17, cy + 8, H("#3E8E3A")); cv.Line(24 + s2 * 17, cy + 8, 24 + s2 * 20, cy + 4, H("#3E8E3A")); cv.Ellipse(24 + s2 * 19, cy + 10, 2.5, 1.5, H("#4FAE4A")); }
    for (const ox of [-5, 0, 5]) cv.Ellipse(24 + ox * f, cy, 5 * f, 9 * f, ox === 0 ? M : shadeOf(M, 0.9));
    for (const ox of [-2.5, 2.5]) cv.Line(24 + ox * f, cy - 8 * f, 24 + ox * f, cy + 8 * f, shadeOf(M, 0.75));
    cv.Rect(23, cy + 8 * f, 25, cy + 11 * f, H("#5D4037")); cv.Ellipse(27, cy + 10 * f, 3, 1.5, H("#4FAE4A"));
    const glow = H("#FFE14D");
    cv.Tri(24 - 6 * f, cy - 2, 24 + 6 * f, cy - 2, 24, cy - 6 * f, glow);   // carved grin
    for (let i = -1; i <= 1; i++) cv.Rect(24 + i * 3.5 * f - 1, cy - 3, 24 + i * 3.5 * f, cy - 2, M);
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 2 * f, cy + 1, 24 + s2 * 6 * f, cy + 1, 24 + s2 * 4 * f, cy + 5 * f, glow);
    return [];
  },
  Murmurbud(cv, M, AC, dk, lt, st, n) {   // a candle spirit -> a three-flamed candelabra spirit
    const big = st > 1, flameAt = (x, y, r) => { cv.Ellipse(x, y + r, r * 1.6, r * 1.6, new Color32(150, 120, 255, 60)); cv.Tri(x - r, y, x + r, y, x, y + r * 3, AC); cv.Tri(x - r * 0.5, y, x + r * 0.5, y, x, y + r * 1.8, WHITE()); };
    if (!big) {
      cv.Ellipse(24, 4, 7, 2, H("#B0A090")); cv.Rect(19, 4, 29, 26, M); cv.Ellipse(24, 26, 5, 1.5, lightOf(M, 0.3));
      for (const [x, y] of [[20, 22], [28, 19]]) cv.Ellipse(x, y, 1.6, 3, lightOf(M, 0.2));   // wax drips
      cv.Line(24, 26, 24, 28, dk); flameAt(24, 28, 3.5);
      return [[21.5, 14, "big"], [26.5, 14, "big"]];
    }
    cv.Ellipse(24, 4, 9, 2.5, H("#8D7A5A")); cv.Rect(23, 4, 25, 12, H("#8D7A5A"));
    cv.Line(12, 22, 36, 22, H("#8D7A5A")); cv.Line(12, 23, 36, 23, H("#8D7A5A")); cv.Line(12, 22, 12, 26, H("#8D7A5A")); cv.Line(36, 22, 36, 26, H("#8D7A5A"));
    cv.Ellipse(24, 16, 6, 6, H("#8D7A5A"));
    for (const x of [12, 36]) { cv.Rect(x - 2.5, 26, x + 2.5, 33, M); cv.Line(x, 33, x, 34, dk); flameAt(x, 34, 2.5); }
    cv.Rect(20.5, 22, 27.5, 34, M); cv.Line(24, 34, 24, 35, dk); flameAt(24, 35, 3.5);
    return [[22, 28, "glowy"], [26, 28, "glowy"]];
  },
  Kindlebit(cv, M, AC, dk, lt, st, n) {   // a fire newt -> an armoured magma salamander
    const big = st > 1, f = big ? 1.2 : 0.85, by = 6 * f + 2, rx = 11 * f;
    for (const lx of [24 - rx + 3, 24 - rx + 7, 24 + rx - 6, 24 + rx - 2]) { cv.Line(lx, by - 2, lx - 2, 2, M); cv.Rect(lx - 3, 2, lx, 2, M); }
    for (let i = 0; i < 4; i++) cv.Ellipse(24 + rx + i * 3, by + i * 1.5, 3 - i * 0.5, 2.5 - i * 0.4, M);
    flame(cv, 24 + rx + 12, by + 8, 3 * f, AC);
    cv.Ellipse(24, by, rx, 4.5 * f, M); cv.Ellipse(23, by - 2, rx - 3, 1.8, H("#FFD54F"));
    if (big) for (let i = 0; i < 4; i++) { cv.Ellipse(17 + i * 5, by + 3, 2.5, 2, shadeOf(M, 0.6)); cv.Set(17 + i * 5, by + 3, H("#FF8A3D")); }   // cooled-lava plates
    else for (const x of [19, 25, 30]) cv.Ellipse(x, by + 2, 1.4, 1.2, AC);
    const hx = 24 - rx - 2, hy = by + 2;
    cv.Ellipse(hx, hy, 6 * f, 4.5 * f, M); cv.Ellipse(hx - 2, hy - 2, 4 * f, 1.8, H("#FFD54F"));
    for (const s2 of [-1, 1]) cv.Line(hx + 3, hy + 2 + s2, hx + 7, hy + 5 + s2 * 2, AC);   // gill frills
    return [[hx - 1, hy + 1, big ? "normal" : "big"]];
  },
  Blazetot(cv, M, AC, dk, lt, st, n) {   // a fire chick -> a blazing rooster with a flame comb and tail
    const big = st > 1, f = big ? 1.2 : 0.85, by = 11 * f + 2;
    if (big) for (let i = 0; i < 4; i++) { const a = Math.PI * (0.05 + i * 0.13); cv.Tri(28, by, 28 + Math.cos(a) * 3, by + Math.sin(a) * 3, 30 + Math.cos(a) * 14, by + Math.sin(a) * 14 - 4, i % 2 ? AC : H("#FFD54F")); }
    birdBody(cv, M, AC, dk, 24, by, 8 * f, 8 * f); cv.Ellipse(23, by - 1, 5 * f, 5 * f, H("#FFE08A"));
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 8 * f, by + 1, 2.5, 5 * f, shadeOf(M, 0.85));
    const hy = by + 9 * f;
    cv.Ellipse(23, hy, 5.5 * f, 5 * f, M); cv.Tri(18, hy, 18, hy + 2, 14, hy + 1, BEAK());
    if (big) { cv.Ellipse(19, hy - 4, 1.8, 2.8, H("#E2504A")); flame(cv, 23, hy + 5, 3, AC); flame(cv, 26, hy + 4, 2.4, H("#FFD54F")); }
    else for (let i = 0; i < 3; i++) cv.Line(22 + i, hy + 4, 21 + i * 2, hy + 7, H("#FFD54F"));
    return [[21, hy + 1, big ? "fierce" : "big"]];
  },
  Pyrebud(cv, M, AC, dk, lt, st, n) {   // a coal tortoise -> a volcano tortoise with a smoking crater shell
    const big = st > 1, f = big ? 1.2 : 0.85, by = 8 * f + 2;
    for (const lx of [16, 22, 28, 34]) cv.Rect(lx - 2, 2, lx + 2, 6, M);
    if (big) { cv.Tri(14, by + 4, 36, by + 4, 25, by + 20, shadeOf(AC, 0.55)); cv.Rect(21, by + 16, 29, by + 19, H("#FF8A3D")); for (const [x, y, r] of [[25, by + 23, 3.5], [28, by + 28, 3], [24, by + 32, 2.5]]) cv.Ellipse(x, y, r, r, new Color32(120, 120, 130, 170)); for (const x of [22, 27]) cv.Line(x, by + 16, x - 1, by + 8, H("#FF8A3D")); }
    else { cv.Ellipse(25, by + 3, 10, 7, shadeOf(AC, 0.55)); for (const [x, y] of [[21, by + 5], [27, by + 7], [29, by + 2]]) cv.Ellipse(x, y, 1.5, 1.2, H("#FF8A3D")); }
    cv.Ellipse(25, by, 12 * f, 5 * f, shadeOf(AC, 0.45));
    const hx = 25 - 12 * f - 1, hy = by + 1;
    cv.Ellipse(hx, hy, 5 * f, 4.5 * f, M); cv.Rect(hx + 2, hy - 3, hx + 6, hy, M);
    return [[hx - 1, hy + 1, big ? "sleepy" : "big"]];
  },
  Smolderling(cv, M, AC, dk, lt, st, n) {   // a fire monkey -> a boxing ape -> a flaming gorilla
    const f = g3(st, n, 0.78, 1, 1.18);
    cv.Line(30, 8, 38, 10 + st * 2, M); flame(cv, 38, 11 + st * 2, 2.2 + st * 0.5, AC);
    const hy = upright(cv, 24, f, M, dk, CREAM());
    for (const s2 of [-1, 1]) { const fx = 24 + s2 * (9 + st) * f, fy = hy - 8 * f; cv.Line(24 + s2 * 6 * f, hy - 4 * f, fx, fy, M); cv.Ellipse(fx, fy, (st === 1 ? 2.2 : 3.5) * f, (st === 1 ? 2.2 : 3.5) * f, st > 1 ? H("#E2504A") : CREAM()); }   // fists / boxing gloves
    cv.Ellipse(24, hy, 6 * f, 5.5 * f, M); cv.Ellipse(24, hy - 1.5, 4 * f, 3.5 * f, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 6 * f, hy + 1, 2, 2.5, CREAM());
    if (st === 3) for (const [x, h] of [[-4, 5], [0, 8], [4, 5]]) flame(cv, 24 + x, hy + 5 * f, h * 0.5, AC);
    else cv.Rect(24 - 6 * f, hy + 2.5, 24 + 6 * f, hy + 3.5, st === 2 ? H("#E2504A") : AC);   // a headband
    return [[24 - 2 * f, hy, st === 1 ? "big" : "fierce"], [24 + 2 * f, hy, st === 1 ? "big" : "fierce"]];
  },
  Sizzlebit(cv, M, AC, dk, lt, st, n) {   // a fire ferret -> a long flame weasel
    const big = st > 1, f = big ? 1.1 : 0.85, by = 7 * f + 2;
    const pts = big ? [[12, by + 6], [18, by + 3], [26, by + 2], [33, by + 4]] : [[15, by + 5], [21, by + 3], [28, by + 3]];
    for (const [x, y] of pts) cv.Ellipse(x, y, 5 * f, 4 * f, M);
    for (const lx of big ? [14, 20, 28, 33] : [16, 20, 25, 29]) cv.Rect(lx - 1.5, 2, lx + 1.5, by - 1, dk);
    const [tx, ty] = pts[pts.length - 1];
    cv.Line(tx + 3, ty, tx + 10, ty + 6, M); flame(cv, tx + 11, ty + 7, big ? 4 : 3, AC);
    for (const [x, y] of pts) cv.Ellipse(x, y + 2.5, 3 * f, 1.3, lightOf(AC, 0.2));   // flame stripe down the back
    const [hx0, hy0] = pts[0], hx = hx0 - 4, hy = hy0 + 4;
    cv.Ellipse(hx, hy, 5 * f, 4 * f, M); cv.Tri(hx - 3, hy - 2, hx - 3, hy + 1, hx - 8, hy - 1, M); cv.Ellipse(hx - 2, hy - 2, 3, 1.6, CREAM());
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 3, hy + 4, 1.6, 1.8, M);
    return [[hx - 1, hy + 1, big ? "fierce" : "big"]];
  },
  Duskkin(cv, M, AC, dk, lt, st, n) {   // a black kitten -> a bat-winged cat -> a winged shadow panther
    const f = g3(st, n, 0.75, 1, 1.2), by = 9 * f + 2, rx = 10 * f;
    if (st > 1) for (const s2 of [-1, 1]) cv.Tri(26, by + 4, 26 + s2 * (8 + st * 4) + 4, by + 12 + st * 2, 26 + s2 * 3 + 4, by + 16 + st * 2, shadeOf(M, 0.75));
    cv.Line(26 + rx - 1, by + 1, 26 + rx + 6, by + 10 * f, M); cv.Line(26 + rx, by + 1, 26 + rx + 7, by + 10 * f, M);
    quad(cv, 26, by, rx, 5 * f, M, dk, 1);
    const hx = 26 - rx + 1, hy = by + 6 * f;
    cv.Ellipse(hx, hy, 6 * f, 5 * f, M);
    for (const s2 of [-1, 1]) { cv.Tri(hx + s2 * 2 * f, hy + 3 * f, hx + s2 * 6 * f, hy + 3 * f, hx + s2 * 5 * f, hy + 9 * f, M); cv.Tri(hx + s2 * 3 * f, hy + 4 * f, hx + s2 * 5 * f, hy + 4 * f, hx + s2 * 4.6 * f, hy + 7 * f, AC); }
    if (st === 3) cv.Ellipse(hx, hy + 3, 1.6, 1.6, AC);   // a moon mark on the brow
    return [[hx - 2.5 * f, hy + 1, st === 1 ? "big" : "glowy"], [hx + 2.5 * f, hy + 1, st === 1 ? "big" : "glowy"]];
  },
  Slypip(cv, M, AC, dk, lt, st, n) {   // a jackal pup -> a jackal -> a standing jackal guardian with a gold collar
    const f = g3(st, n, 0.78, 1, 1.15);
    if (st < 3) {
      const by = 9 * f + 2, rx = 10 * f;
      cv.Line(26 + rx - 1, by + 1, 26 + rx + 5, by - 2, M); cv.Ellipse(26 + rx + 6, by - 3, 3, 2, dk);
      quad(cv, 26, by, rx, 5 * f, M, dk, 1);
      const hx = 26 - rx + 1, hy = by + 6 * f;
      cv.Ellipse(hx, hy, 5.5 * f, 5 * f, M); cv.Tri(hx - 3, hy - 2, hx - 3, hy + 1, hx - 10 * f, hy - 1, M);
      for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 1.5, hy + 3 * f, hx + s2 * 5 * f, hy + 3 * f, hx + s2 * 3.5 * f, hy + (st === 1 ? 10 : 12) * f, M);
      if (st === 2) cv.Rect(hx - 4, hy - 5 * f, hx + 4, hy - 4 * f, H("#FFD54F"));
      return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
    }
    const hy = upright(cv, 24, f, M, dk, null);
    cv.Rect(17, 18, 31, 20, H("#FFD54F")); for (let i = 0; i < 5; i++) cv.Rect(18 + i * 3, 16, 19 + i * 3, 18, i % 2 ? AC : H("#FFD54F"));   // collar
    cv.Line(16, 6, 16, 32, H("#C9A227")); cv.Ellipse(16, 33, 2.5, 2, H("#C9A227"));   // a staff
    cv.Ellipse(24, hy, 5.5 * f, 5 * f, M); cv.Tri(20, hy - 2, 20, hy + 1, 13, hy - 1, M);
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 1.5, hy + 3, 24 + s2 * 5, hy + 3, 24 + s2 * 3.5, hy + 14, M);
    return [[22, hy + 1, "glowy"]];
  },
  Statickin(cv, M, AC, dk, lt, st, n) {   // a static spiderling -> a web-weaving spider -> a great thunder tarantula
    const f = g3(st, n, 0.7, 0.95, 1.2), cy = 10 * f + 3;
    if (st > 1) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cv.Line(24, cy + 4, 24 + Math.cos(a) * 22, cy + 4 + Math.sin(a) * 20, new Color32(255, 241, 150, 90)); } cv.Ring(24, cy + 4, 9, 8, new Color32(255, 241, 150, 90)); cv.Ring(24, cy + 4, 17, 15, new Color32(255, 241, 150, 90)); }
    for (const s2 of [-1, 1]) for (let i = 0; i < 4; i++) { const kx = 24 + s2 * (8 + i * 2) * f, ky = cy + 4 - i * 2; cv.Line(24 + s2 * 4 * f, cy, kx, ky + 3, M); cv.Line(kx, ky + 3, kx + s2 * 2 * f, 2, M); }
    cv.Ellipse(28, cy + 1, 8 * f, 6 * f, M); cv.Ellipse(28, cy + 1, 4 * f, 3 * f, AC);   // abdomen with a bolt mark
    if (st === 3) for (let i = 0; i < 6; i++) cv.Line(24 + i * 2, cy + 6, 23 + i * 2, cy + 9, lightOf(M, 0.3));   // fuzz
    cv.Ellipse(19, cy, 5 * f, 4.5 * f, M);
    return st === 1 ? [[17, cy + 1, "big"], [21, cy + 1, "big"]] : [[16, cy + 1, "glowy"], [19, cy + 2, "glowy"], [22, cy + 1, "glowy"]];
  },
});


// ---------------- hand-designed families, batch 6 ----------------
Object.assign(FAMILY_ART, {
  Voltling(cv, M, AC, dk, lt, st, n) {   // a battery mouse -> a steel-plated robot mouse with a plug tail
    const big = st > 1, f = big ? 1.15 : 0.85, by = 8 * f + 2, rx = 9 * f;
    cv.Line(26 + rx - 1, by, 26 + rx + 7, by + 3, dk); cv.Line(26 + rx + 7, by + 3, 26 + rx + 9, by + 8, dk); cv.Rect(26 + rx + 7, by + 8, 26 + rx + 11, by + 11, AC); cv.Rect(26 + rx + 8, by + 11, 26 + rx + 8, by + 13, H("#C0C0C0")); cv.Rect(26 + rx + 10, by + 11, 26 + rx + 10, by + 13, H("#C0C0C0"));
    quad(cv, 26, by, rx, 5.5 * f, M, dk, 1);
    if (big) { cv.Rect(19, by - 2, 33, by + 4, H("#9AA6B2")); for (const x of [20, 32]) cv.Set(x, by + 3, dk); cv.Rect(24, by + 4, 28, by + 6, AC); }
    else cv.Rect(23, by + 3, 29, by + 5, AC);
    const hx = 26 - rx + 1, hy = by + 6 * f;
    cv.Ellipse(hx, hy, 5.5 * f, 5 * f, M); cv.Tri(hx - 3, hy - 2, hx - 3, hy + 1, hx - 8 * f, hy - 1, M); cv.Ellipse(hx - 8 * f, hy - 1, 1.4, 1.2, H("#F48FB1"));
    for (const s2 of [-1, 1]) { cv.Ellipse(hx + s2 * 4 * f, hy + 5 * f, 3.5 * f, 3.5 * f, M); cv.Ellipse(hx + s2 * 4 * f, hy + 5 * f, 2 * f, 2 * f, big ? H("#9AA6B2") : H("#F48FB1")); }
    return [[hx - 1, hy + 1, big ? "visor" : "big"]];
  },
  Nibblebud(cv, M, AC, dk, lt, st, n) {   // a beaver kit -> a beaver -> a great beaver hauling a log
    const f = g3(st, n, 0.78, 1, 1.15);
    cv.Ellipse(33, 5, 6 * f, 3 * f, H("#5D4A3A")); for (let i = 0; i < 3; i++) cv.Line(29 + i * 3, 3, 30 + i * 3, 7, H("#3E2E22"));   // flat tail
    const hy = upright(cv, 23, f, M, dk, lightOf(M, 0.35));
    if (st === 3) { cv.Rect(10, hy - 9, 36, hy - 5, H("#8D6E4A")); cv.Ellipse(10, hy - 7, 2.5, 2.5, H("#C9A27A")); cv.Ring(10, hy - 7, 1.2, 1.2, H("#8D6E4A")); }
    else for (const s2 of [-1, 1]) cv.Ellipse(23 + s2 * 5 * f, hy - 6 * f, 2, 2.5, M);
    cv.Ellipse(23, hy, 6 * f, 5.5 * f, M); cv.Ellipse(23, hy - 2, 4 * f, 2.5 * f, lightOf(M, 0.35)); cv.Ellipse(23, hy - 0.5, 1.3, 1, dk);
    cv.Rect(22, hy - 5 * f, 24, hy - 3, WHITE()); cv.Line(23, hy - 5 * f, 23, hy - 3, lightOf(M, 0.1));   // buck teeth
    for (const s2 of [-1, 1]) cv.Ellipse(23 + s2 * 5 * f, hy + 4 * f, 1.8, 1.8, M);
    return [[23 - 2.5 * f, hy + 1.5, st === 1 ? "big" : "normal"], [23 + 2.5 * f, hy + 1.5, st === 1 ? "big" : "normal"]];
  },
  Watttot(cv, M, AC, dk, lt, st, n) {   // an elver -> an electric eel -> a huge coiled thunder eel
    const pts = st === 1 ? [[34, 8], [28, 12], [20, 10], [14, 14]] : st === 2 ? [[38, 6], [32, 12], [24, 9], [16, 13], [12, 20]] : [[40, 4], [34, 10], [24, 8], [14, 12], [11, 20], [16, 27], [24, 28]];
    const r = st === 1 ? 2.6 : st === 2 ? 3.2 : 4;
    serp(cv, pts, (t) => r * (0.55 + 0.45 * t), M);
    for (let i = 1; i < pts.length; i++) cv.Ellipse(pts[i][0], pts[i][1] + r * 0.4, r * 0.45, r * 0.3, AC);   // glowing spots
    const [hx, hy] = pts[pts.length - 1];
    cv.Ellipse(hx, hy, r * 1.5, r * 1.3, M); cv.Ellipse(hx, hy - r * 0.6, r, r * 0.45, lightOf(M, 0.4));
    if (st > 1) for (const s2 of [-1, 1]) { cv.Line(hx + s2 * r, hy + r, hx + s2 * (r + 4), hy + r + 3, H("#FFE14D")); cv.Line(hx + s2 * (r + 4), hy + r + 3, hx + s2 * (r + 3), hy + r + 6, H("#FFE14D")); }
    return [[hx - r * 0.6, hy + 0.5, st === 1 ? "big" : "fierce"], [hx + r * 0.6, hy + 0.5, st === 1 ? "big" : "fierce"]];
  },
  Dreamlet(cv, M, AC, dk, lt, st, n) {   // a dozy tapir calf -> a floating tapir with a steel mask -> a dream tapir ringed with dream bubbles
    const f = g3(st, n, 0.78, 1, 1.15), lift = st > 1 ? 6 : 0, by = 9 * f + 2 + lift;
    if (lift) cv.Ellipse(26, 3, 9, 1.5, new Color32(0, 0, 0, 50));
    if (st === 3) for (let i = 0; i < 5; i++) { const a = Math.PI * (0.1 + i * 0.2); cv.Ring(24 + Math.cos(a) * 20, by + 4 + Math.sin(a) * 16, 2.5, 2.5, AC); }
    for (const lx of [19, 23, 29, 33]) cv.Rect(lx - 1.5, by - 5 - (lift ? 0 : 1), lx + 1.5, by - 2, M);
    if (!lift) for (const lx of [19, 23, 29, 33]) cv.Rect(lx - 1.5, 2, lx + 1.5, by - 2, M);
    cv.Ellipse(26, by, 11 * f, 6.5 * f, M); cv.Ellipse(28, by, 7 * f, 6 * f, WHITE());   // two-tone saddle
    const hx = 26 - 10 * f, hy = by + 4 * f;
    cv.Ellipse(hx, hy, 5.5 * f, 5 * f, M); cv.Ellipse(hx - 5 * f, hy - 1, 3.5 * f, 2 * f, M); cv.Ellipse(hx - 8 * f, hy - 2, 1.6, 1.6, M);   // trunk-snout
    if (st > 1) { cv.Rect(hx - 3, hy, hx + 4, hy + 3, H("#9AA6B2")); cv.Set(hx + 3, hy + 1, AC); }
    cv.Ellipse(hx + 3, hy + 4, 2, 2.5, M);
    return [[hx, hy + 1, "sleepy"]];
  },
  Sparklebit(cv, M, AC, dk, lt, st, n) {   // a glitter bunny -> a sparkle rabbit -> a moon rabbit with a crescent
    const f = g3(st, n, 0.75, 1, 1.15);
    if (st === 3) { cv.Ellipse(36, 36, 8, 8, H("#FFE27A")); cv.Ellipse(39, 38, 7, 7, new Color32(0, 0, 0, 0)); }
    cv.Ellipse(31, 7, 3.5, 3.5, WHITE());
    const hy = upright(cv, 24, f * 0.9, M, dk, WHITE());
    cv.Ellipse(24, hy, 6 * f, 5.5 * f, M);
    for (const s2 of [-1, 1]) { const ex = 24 + s2 * 3 * f, len = (st === 1 ? 8 : 11) * f; cv.Ellipse(ex + s2 * (st === 1 ? 2 : 0), hy + 4 * f + len * 0.5, 2.5 * f, len * 0.6, M); cv.Ellipse(ex + s2 * (st === 1 ? 2 : 0), hy + 4 * f + len * 0.5, 1.2 * f, len * 0.45, AC); }
    for (const [x, y] of [[12, 30], [36, 22], [14, 16]].slice(0, st)) { cv.Set(x, y, H("#FFF59D")); cv.Set(x + 1, y, WHITE()); cv.Set(x - 1, y, WHITE()); cv.Set(x, y + 1, WHITE()); cv.Set(x, y - 1, WHITE()); }
    cv.Ellipse(24, hy - 1.5, 1.2, 0.9, H("#F48FB1"));
    return [[24 - 2.5 * f, hy + 0.5, "big"], [24 + 2.5 * f, hy + 0.5, "big"]];
  },
  Rimepip(cv, M, AC, dk, lt, st, n) {   // a walrus pup -> a walrus -> a giant tusked walrus with an ice floe
    const f = g3(st, n, 0.75, 1, 1.2), by = 9 * f + 2;
    if (st === 3) cv.Rect(6, 2, 44, 4, H("#DDF6FF"));
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 10 * f, 4, 4 * f, 2, M);
    cv.Ellipse(26, by, 12 * f, 8 * f, M); cv.Tri(36, by - 2, 36, by + 2, 44, by - 4, M);
    cv.Ellipse(24, by - 2, 8 * f, 4 * f, lightOf(M, 0.25));
    const hx = 16, hy = by + 7 * f;
    cv.Ellipse(hx, hy, 6.5 * f, 6 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(hx + s2 * 2.5 * f, hy - 2, 3 * f, 2.5 * f, lightOf(M, 0.3));   // whisker pads
    if (st > 1) for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 2 - 1, hy - 3, hx + s2 * 2 + 1, hy - 3, hx + s2 * (2 + st * 0.5), hy - 3 - (st === 3 ? 12 : 7), BONE());
    for (const s2 of [-1, 1]) for (let i = 0; i < 2; i++) cv.Set(hx + s2 * (4 + i), hy - 2 - i, dk);
    return [[hx - 2.5 * f, hy + 2, st === 1 ? "big" : "sleepy"], [hx + 2.5 * f, hy + 2, st === 1 ? "big" : "sleepy"]];
  },
  Scalekin(cv, M, AC, dk, lt, st, n) {   // an ice-drake hatchling peeking from its shell -> a frost dragon
    if (st === 1) {
      cv.Ellipse(24, 10, 10, 9, H("#EEF7FF")); for (let i = 0; i < 5; i++) cv.Tri(15 + i * 4, 14, 19 + i * 4, 14, 17 + i * 4, 18, H("#EEF7FF"));
      cv.Ellipse(24, 22, 7, 6, M); cv.Tri(20, 26, 22, 26, 19, 31, AC); cv.Tri(26, 26, 28, 26, 29, 31, AC);
      for (const [x, y] of [[19, 8], [28, 11]]) cv.Ellipse(x, y, 1.5, 1.2, H("#B3E5FC"));
      return [[21, 22, "big"], [27, 22, "big"]];
    }
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 5, 24, 24 + s2 * 21, 34, 24 + s2 * 13, 14, lightOf(M, 0.2)); for (let i = 0; i < 3; i++) cv.Tri(24 + s2 * (12 + i * 3), 18 + i * 2, 24 + s2 * (14 + i * 3), 18 + i * 2, 24 + s2 * (13 + i * 3), 13 + i * 2, H("#DDF6FF")); }
    cv.Line(30, 8, 42, 4, M); cv.Line(30, 9, 42, 5, M); cv.Tri(41, 2, 41, 8, 46, 4, AC);
    cv.Rect(18, 2, 21, 10, M); cv.Rect(27, 2, 30, 10, M);
    cv.Ellipse(24, 15, 9, 9, M); cv.Ellipse(24, 14, 5.5, 7, H("#DDF6FF"));
    cv.Rect(22, 23, 26, 28, M);
    cv.Ellipse(24, 31, 6.5, 5, M); cv.Ellipse(20, 30, 4, 3, M);
    for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 2, 34, 24 + s2 * 4, 34, 24 + s2 * 7, 41, AC);
    for (let i = 0; i < 4; i++) cv.Tri(26 + i * 0.5, 34 - i * 4, 28, 33 - i * 4, 30, 35 - i * 4, AC);   // spine crystals
    return [[22, 32, "fierce"]];
  },
  Siltlet(cv, M, AC, dk, lt, st, n) {   // a mud crocodile hatchling -> a croc -> a rock-armoured crocodile
    const f = g3(st, n, 0.78, 1, 1.15), by = 6 * f + 2, rx = 11 * f;
    for (const lx of [24 - rx + 4, 24 - rx + 8, 24 + rx - 6, 24 + rx - 2]) { cv.Line(lx, by - 2, lx - 2, 2, M); cv.Rect(lx - 3, 2, lx, 2, M); }
    for (let i = 0; i < 4; i++) cv.Ellipse(24 + rx + i * 3, by + 1 - i * 0.5, 3.5 - i * 0.6, 3 - i * 0.5, M);
    cv.Ellipse(24, by, rx, 5 * f, M);
    for (let i = 0; i < 5; i++) cv.Tri(15 + i * 4 * f, by + 4 * f, 18 + i * 4 * f, by + 4 * f, 16.5 + i * 4 * f, by + 4 * f + (st === 3 ? 4 : 2), st > 1 ? AC : shadeOf(M, 0.8));   // back ridges / rock plates
    const hx = 24 - rx, hy = by + 1;
    cv.Ellipse(hx + 2, hy + 1, 5 * f, 4 * f, M); cv.Rect(hx - 11 * f, hy - 2, hx + 1, hy + 1, M); cv.Rect(hx - 11 * f, hy - 4, hx + 1, hy - 3, lightOf(M, 0.25));
    for (let i = 0; i < 4; i++) cv.Tri(hx - 10 * f + i * 3, hy - 3, hx - 9 * f + i * 3, hy - 3, hx - 9.5 * f + i * 3, hy - 1, WHITE());
    cv.Ellipse(hx + 2, hy + 4 * f, 2.5, 2, M);
    return [[hx + 2, hy + 4 * f, st === 1 ? "big" : "fierce"]];
  },
  Rivetlet(cv, M, AC, dk, lt, st, n) {   // an iron calf -> a riveted bull -> an iron bull with forge-hot horns
    const f = g3(st, n, 0.78, 1, 1.18), by = 10 * f + 2, rx = 11 * f;
    quad(cv, 27, by, rx, 6.5 * f, M, dk, 2);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) cv.Set(20 + i * 5, by - 2 + j * 4, lightOf(M, 0.5));   // rivets
    cv.Rect(27 - rx + 3, by + 2 * f, 27 + rx - 3, by + 2 * f + 1, shadeOf(M, 0.7));
    cv.Line(27 + rx - 1, by + 2, 27 + rx + 4, by - 3, M); cv.Ellipse(27 + rx + 4, by - 4, 1.6, 2, dk);
    const hx = 27 - rx - 1, hy = by + 3 * f;
    cv.Ellipse(hx, hy, 6 * f, 5.5 * f, M); cv.Ellipse(hx - 3 * f, hy - 2.5, 3.5 * f, 2.5 * f, lightOf(M, 0.3)); cv.Ring(hx - 3 * f, hy - 3, 1.6, 1.4, H("#C9A227"));   // nose ring
    const hc = st === 3 ? H("#FF8A3D") : BONE();
    for (const s2 of [-1, 1]) { cv.Line(hx + s2 * 4, hy + 4, hx + s2 * (5 + st * 2), hy + 6, hc); cv.Line(hx + s2 * (5 + st * 2), hy + 6, hx + s2 * (5 + st * 2), hy + 8 + st, hc); }
    return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Dracolet(cv, M, AC, dk, lt, st, n) {   // a dino hatchling -> a raptor -> a great tyrant dragon
    const f = g3(st, n, 0.78, 1, 1.2);
    const by = 12 * f + 2;
    cv.Line(28, by - 2, 44, by - 4 * f, M); cv.Line(28, by - 1, 44, by - 3 * f, M); cv.Line(28, by, 42, by - 2 * f, M);   // heavy tail
    cv.Rect(20, 2, 23, by - 4, M); cv.Rect(26, 2, 29, by - 4, M); cv.Rect(18, 2, 23, 3, dk); cv.Rect(24, 2, 29, 3, dk);
    cv.Ellipse(24, by, 8 * f, 9 * f, M); cv.Ellipse(22, by - 1, 5 * f, 7 * f, lightOf(M, 0.35));
    for (let i = 0; i < 3 + st; i++) cv.Tri(28 + i * 0.5, by + 6 - i * 3.5, 30 + i * 0.5, by + 6 - i * 3.5, 32 + i, by + 8 - i * 3.5, AC);   // back spikes
    cv.Line(18, by + 3, 15, by + 1, M); cv.Line(18, by + 4, 15, by + 2, M);   // tiny arms
    const hx = 21 - st, hy = by + 9 * f + 2;
    cv.Ellipse(hx + 3, hy, 6 * f, 5 * f, M); cv.Rect(hx - 6 * f, hy - 3 * f, hx + 2, hy + 1, M);
    cv.Line(hx - 6 * f, hy - 1.5 * f, hx, hy - 1.5 * f, shadeOf(M, 0.55));
    if (st > 1) for (let i = 0; i < 3; i++) cv.Tri(hx - 5 * f + i * 2.5, hy - 1.5 * f, hx - 4 * f + i * 2.5, hy - 1.5 * f, hx - 4.5 * f + i * 2.5, hy - 3 * f, WHITE());
    if (st === 3) cv.Tri(hx + 4, hy + 4, hx + 7, hy + 4, hx + 9, hy + 9, AC);
    return [[hx + 2, hy + 1.5, st === 1 ? "big" : "fierce"]];
  },
  Talontot(cv, M, AC, dk, lt, st, n) {   // a pterosaur hatchling -> a crested frost pterosaur
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 20;
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 3, cy + 4, 24 + s2 * 20 * f, cy + 8, 24 + s2 * 5, cy - 6, M); cv.Tri(24 + s2 * 6, cy + 2, 24 + s2 * 18 * f, cy + 6, 24 + s2 * 7, cy - 3, big ? H("#BFEFFF") : lightOf(M, 0.3)); }
    cv.Ellipse(24, cy, 4.5 * f, 6 * f, M);
    for (const s2 of [-1, 1]) cv.Line(24 + s2 * 2, cy - 6, 24 + s2 * 3, cy - 12, dk);
    const hy = cy + 8 * f;
    cv.Ellipse(24, hy, 4.5 * f, 4 * f, M); cv.Tri(21, hy, 21, hy + 2, 21 - 9 * f, hy, BEAK());
    cv.Tri(25, hy + 2, 27, hy + 3, 32 + st * 2, hy + 6 + st * 2, big ? H("#BFEFFF") : AC);   // head crest
    return [[23, hy + 1, big ? "fierce" : "big"]];
  },
  Wyrmling(cv, M, AC, dk, lt, st, n) {   // an ice plesiosaur calf -> a great loch serpent with an ice-floe back
    const big = st > 1, f = big ? 1.2 : 0.85;
    cv.Rect(4, 2, 44, 5, new Color32(120, 190, 240, 140));   // water line
    cv.Ellipse(28, 6, 11 * f, 5 * f, M); if (big) for (let i = 0; i < 3; i++) cv.Tri(22 + i * 6, 9, 26 + i * 6, 9, 24 + i * 6, 14, H("#DDF6FF"));
    for (const s2 of [-1, 1]) cv.Ellipse(28 + s2 * 9 * f, 4, 4, 2, lightOf(M, 0.2));   // flippers
    const neck = big ? [[20, 7], [16, 14], [15, 22], [18, 30]] : [[21, 7], [18, 13], [18, 19]];
    serp(cv, neck, 2.6 * f, M);
    const [hx, hy] = neck[neck.length - 1];
    cv.Ellipse(hx - 1, hy + 1, 5 * f, 3.8 * f, M); cv.Ellipse(hx - 3, hy, 3 * f, 2 * f, lightOf(M, 0.3));
    if (big) for (const s2 of [-1, 1]) cv.Line(hx + 2, hy + 3, hx + 6, hy + 5 + s2, AC);
    return [[hx - 2, hy + 2, big ? "normal" : "big"], [hx + 1.5, hy + 2, big ? "normal" : "big"]];
  },
  Hailokin(cv, M, AC, dk, lt, st, n) {   // a snowflake sprite -> a six-pointed hail crystal spirit
    const big = st > 1, f = big ? 1.25 : 0.85, cy = 22;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 2, ex = 24 + Math.cos(a) * 14 * f, ey = cy + Math.sin(a) * 14 * f;
      cv.Line(24, cy, ex, ey, lightOf(M, 0.3)); cv.Line(24 + Math.cos(a) * 0.8, cy + Math.sin(a) * 0.8, ex + Math.cos(a) * 0.8, ey + Math.sin(a) * 0.8, lightOf(M, 0.3));
      for (const s2 of [-1, 1]) { const mx = 24 + Math.cos(a) * 9 * f, my = cy + Math.sin(a) * 9 * f, b = a + s2 * 0.7; cv.Line(mx, my, mx + Math.cos(b) * 4 * f, my + Math.sin(b) * 4 * f, AC); }
      if (big) cv.Tri(ex - 1.5, ey, ex + 1.5, ey, ex + Math.cos(a) * 3, ey + Math.sin(a) * 3, WHITE()); }
    cv.Ellipse(24, cy, 7 * f, 7 * f, M); cv.Ellipse(22, cy + 2, 2.5 * f, 2 * f, WHITE());
    return [[24 - 2.5 * f, cy, big ? "glowy" : "big"], [24 + 2.5 * f, cy, big ? "glowy" : "big"]];
  },
  Snowylet(cv, M, AC, dk, lt, st, n) {   // a polar bear cub -> a polar bear -> a great bear wearing ice armour
    const f = g3(st, n, 0.75, 1, 1.18);
    if (st < 3) {
      const by = 9 * f + 2, rx = 11 * f;
      quad(cv, 27, by, rx, 7 * f, M, dk, 2);
      cv.Ellipse(27 + rx - 1, by + 2, 2.5, 2.5, M);
      const hx = 27 - rx, hy = by + 4 * f;
      cv.Ellipse(hx, hy, 6.5 * f, 5.5 * f, M); cv.Ellipse(hx - 4 * f, hy - 1, 3.5 * f, 2.6 * f, M); cv.Ellipse(hx - 6.5 * f, hy - 0.5, 1.4, 1.2, dk);
      for (const s2 of [-1, 1]) cv.Ellipse(hx + 1 + s2 * 3.5 * f, hy + 5 * f, 2.2, 2.2, M);
      if (st === 2) cv.Ellipse(hx + 1, hy - 4 * f - 1, 4, 1.5, AC);   // a frosty scarf
      return [[hx - 1, hy + 1.5, st === 1 ? "big" : "normal"]];
    }
    const hy = upright(cv, 24, f, M, dk, lightOf(M, 0.2));
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 10, 22, 4, 5, M); for (let i = 0; i < 3; i++) cv.Tri(24 + s2 * (8 + i * 2), 26, 24 + s2 * (9 + i * 2), 26, 24 + s2 * (8.5 + i * 2), 31, H("#BFF0FF")); }   // ice-shard pauldrons
    cv.Tri(18, 20, 30, 20, 24, 12, H("#BFF0FF"));
    cv.Ellipse(24, hy, 6.5 * f, 6 * f, M); cv.Ellipse(24, hy - 2.5, 3.5 * f, 2.5 * f, M); cv.Ellipse(24, hy - 2, 1.4, 1.1, dk);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 5.5 * f, hy + 4.5 * f, 2.2, 2.2, M);
    return [[24 - 2.5 * f, hy + 1, "fierce"], [24 + 2.5 * f, hy + 1, "fierce"]];
  },
  Rumbletot(cv, M, AC, dk, lt, st, n) {   // a joey in boxing gloves -> a boxing kangaroo -> a kangaroo titan with steel gauntlets
    const f = g3(st, n, 0.75, 1, 1.15);
    cv.Line(28, 4, 40, 2, M); cv.Line(28, 5, 40, 3, M); cv.Line(28, 6, 38, 4, M);   // thick tail
    cv.Ellipse(19, 3, 5 * f, 2, dk); cv.Ellipse(27, 3, 5 * f, 2, dk);   // big feet
    const by = 12 * f + 3; cv.Ellipse(24, by, 8 * f, 10 * f, M); cv.Ellipse(23, by - 1, 5 * f, 7 * f, lightOf(M, 0.35));
    if (st > 1) cv.Ellipse(23, by - 4, 3.5 * f, 2.5 * f, shadeOf(M, 0.8));   // pouch
    const hy = by + 10 * f + 3 * f;
    const gc = st === 3 ? H("#9AA6B2") : H("#E2504A");
    for (const s2 of [-1, 1]) { const gx = 24 + s2 * 9 * f, gy = hy - 5 * f; cv.Line(24 + s2 * 6 * f, by + 5, gx, gy, M); cv.Ellipse(gx, gy, 3.5 * f, 3.5 * f, gc); if (st === 3) cv.Set(gx, gy + 1, AC); }
    cv.Ellipse(24, hy, 5 * f, 5 * f, M); cv.Ellipse(21, hy - 1, 3 * f, 2.5 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 3 * f, hy + 6 * f, 1.8, 3.5 * f, M);
    return [[22, hy + 1, st === 1 ? "big" : "fierce"], [26, hy + 1, st === 1 ? "big" : "fierce"]];
  },
  Omenkin(cv, M, AC, dk, lt, st, n) {   // a bronze bell spirit -> a bell totem with a third eye
    const big = st > 1, f = big ? 1.15 : 0.85;
    if (big) { cv.Ellipse(24, 4, 8, 2, shadeOf(M, 0.7)); cv.Rect(21, 4, 27, 12, shadeOf(M, 0.85)); }
    const cy = big ? 24 : 18;
    cv.Ellipse(24, cy - 8 * f, 11 * f, 3 * f, shadeOf(M, 0.75));
    cv.Tri(24 - 11 * f, cy - 8 * f, 24 + 11 * f, cy - 8 * f, 24, cy + 12 * f, M); cv.Ellipse(24, cy + 2 * f, 7 * f, 10 * f, M);
    cv.Rect(24 - 9 * f, cy - 5 * f, 24 + 9 * f, cy - 4 * f, AC);
    cv.Ellipse(24, cy + 12 * f, 2, 2.5, M); cv.Ellipse(24, cy - 10 * f, 2, 2, shadeOf(M, 0.6));   // clapper / knob
    if (big) { cv.Ellipse(24, cy + 6 * f, 2.5, 2, WHITE()); cv.Ellipse(24, cy + 6 * f, 1.2, 1.2, AC); for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 13, cy + 2, 2.5, 4, M); }
    return [[24 - 3 * f, cy + 1 * f, big ? "glowy" : "big"], [24 + 3 * f, cy + 1 * f, big ? "glowy" : "big"]];
  },
  Ironpup(cv, M, AC, dk, lt, st, n) {   // an iron bulldog pup -> a bulldog -> a steel mastiff with a spiked collar
    const f = g3(st, n, 0.78, 1, 1.18), by = 9 * f + 2, rx = 10 * f;
    for (const lx of [27 - rx + 3, 27 - rx + 7, 27 + rx - 6, 27 + rx - 2]) { cv.Rect(lx - 2, 2, lx + 2, by - 2, M); }
    cv.Ellipse(27, by, rx, 6.5 * f, M); cv.Ellipse(27 + rx, by + 2, 2, 2, M);
    cv.Ellipse(23, by - 1, 6 * f, 4 * f, lightOf(M, 0.3));
    const hx = 27 - rx, hy = by + 5 * f;
    cv.Ellipse(hx, hy, 7 * f, 6 * f, M); cv.Ellipse(hx - 2, hy - 3 * f, 5 * f, 2.5 * f, lightOf(M, 0.3));   // jowls
    cv.Ellipse(hx - 4 * f, hy - 1, 2, 1.5, dk);
    for (const s2 of [-1, 1]) cv.Tri(hx + s2 * 4 * f, hy + 3, hx + s2 * 7 * f, hy + 3, hx + s2 * 6 * f, hy + 6 * f, shadeOf(M, 0.8));
    if (st > 1) { cv.Tri(hx - 4, hy - 4 * f, hx - 3, hy - 4 * f, hx - 3.5, hy - 2 * f, WHITE()); cv.Tri(hx + 1, hy - 4 * f, hx + 2, hy - 4 * f, hx + 1.5, hy - 2 * f, WHITE()); }
    cv.Rect(hx + 3, hy - 6 * f, hx + 8, hy - 3 * f, AC);
    if (st === 3) for (let i = 0; i < 3; i++) cv.Tri(hx + 3 + i * 2, hy - 3 * f, hx + 4 + i * 2, hy - 3 * f, hx + 3.5 + i * 2, hy - 1, H("#E0E6EC"));
    return [[hx - 1, hy + 1, st === 1 ? "big" : "fierce"]];
  },
});


// ---------------- hand-designed families, batch 7 (the last) ----------------
Object.assign(FAMILY_ART, {
  Flurrytot(cv, M, AC, dk, lt, st, n) {   // a yeti cub -> a great shaggy yeti
    const big = st > 1, f = big ? 1.2 : 0.85;
    const hy = upright(cv, 24, f, M, dk, null);
    for (let i = 0; i < 6; i++) cv.Tri(24 - 8 * f + i * 3 * f, 9 * f, 24 - 7 * f + i * 3 * f, 9 * f, 24 - 7.5 * f + i * 3 * f, 5 * f, M);   // shaggy hem
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 9 * f, hy - 8 * f, 3 * f, 6 * f, M); cv.Ellipse(24 + s2 * 9 * f, hy - 13 * f, 2.5 * f, 2 * f, AC); }   // long arms, blue palms
    cv.Ellipse(24, hy, 6.5 * f, 6 * f, M); cv.Ellipse(24, hy - 0.5, 4.5 * f, 3.5 * f, AC);   // blue face
    if (big) for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 4, hy + 4, 24 + s2 * 6, hy + 4, 24 + s2 * 8, hy + 9, BONE());
    for (let i = 0; i < 3; i++) cv.Tri(22 + i * 2, hy + 5 * f, 23 + i * 2, hy + 5 * f, 22 + i * 2.5, hy + 8 * f, M);
    return [[24 - 2 * f, hy, big ? "fierce" : "big"], [24 + 2 * f, hy, big ? "fierce" : "big"]];
  },
  Mysticcub(cv, M, AC, dk, lt, st, n) {   // a sphinx kitten -> a winged sphinx -> a psychic sphinx drake with a gem crown
    const f = g3(st, n, 0.78, 1, 1.15), by = 9 * f + 2, rx = 10 * f;
    if (st > 1) for (const s2 of [-1, 1]) { cv.Tri(28, by + 3, 28 + s2 * (6 + st * 4) + 3, by + 12 + st * 3, 28 + s2 * 2 + 4, by + 18 + st * 2, H("#E8D9A8")); cv.Line(28, by + 3, 28 + s2 * (6 + st * 4) + 3, by + 12 + st * 3, AC); }
    cv.Line(28 + rx - 1, by + 1, 28 + rx + 5, by + 6, M); cv.Ellipse(28 + rx + 5, by + 7, 2, 2, AC);
    quad(cv, 28, by, rx, 5 * f, M, dk, 1);
    const hx = 28 - rx, hy = by + 7 * f;
    cv.Ellipse(hx, hy, 5.5 * f, 5 * f, M);
    for (const s2 of [-1, 1]) { cv.Rect(hx + s2 * 4 * f - 1.5, hy - 6 * f, hx + s2 * 4 * f + 1.5, hy + 1, AC); for (let i = 0; i < 3; i++) cv.Set(hx + s2 * 4 * f, hy - 5 + i * 2, shadeOf(AC, 0.6)); }   // striped headdress
    cv.Tri(hx - 4 * f, hy + 3, hx + 4 * f, hy + 3, hx, hy + 9 * f, AC);
    if (st === 3) cv.Ellipse(hx, hy + 6, 1.8, 1.8, H("#7FE7FF"));
    return [[hx - 2 * f, hy + 1, st === 1 ? "big" : "glowy"], [hx + 2 * f, hy + 1, st === 1 ? "big" : "glowy"]];
  },
  Hauntcub(cv, M, AC, dk, lt, st, n) {   // a gargoyle cub -> a gargoyle -> a great horned gargoyle
    const f = g3(st, n, 0.78, 1, 1.18);
    cv.Rect(15, 2, 33, 5, H("#8A8A92")); cv.Rect(14, 5, 34, 6, H("#9E9EA8"));   // a perch
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 4, 18, 24 + s2 * (10 + st * 4), 26 + st * 2, 24 + s2 * (6 + st), 10, shadeOf(M, 0.8)); for (let i = 0; i < 2; i++) cv.Tri(24 + s2 * (8 + i * 4), 13, 24 + s2 * (10 + i * 4), 13, 24 + s2 * (9 + i * 4), 10, new Color32(0, 0, 0, 0)); }
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 5 * f, 8, 3 * f, 2.5 * f, M);   // crouched legs
    cv.Ellipse(24, 13 * f, 7 * f, 7 * f, M); cv.Ellipse(24, 12 * f, 4 * f, 5 * f, lightOf(M, 0.25));
    const hy = 13 * f + 10 * f;
    cv.Ellipse(24, hy, 6 * f, 5.5 * f, M); cv.Rect(24 - 3 * f, hy - 4 * f, 24 + 3 * f, hy - 2 * f, M);
    for (const s2 of [-1, 1]) { cv.Tri(24 + s2 * 2, hy - 4 * f, 24 + s2 * 3, hy - 4 * f, 24 + s2 * 2.5, hy - 2.5 * f, WHITE()); cv.Line(24 + s2 * 3 * f, hy + 4 * f, 24 + s2 * (5 + st) * f, hy + (6 + st * 2) * f, st > 1 ? AC : M); cv.Line(24 + s2 * 3 * f + 1, hy + 4 * f, 24 + s2 * (5 + st) * f + 1, hy + (6 + st * 2) * f, st > 1 ? AC : M); }
    return [[24 - 2.5 * f, hy + 1, st === 1 ? "big" : "glowy"], [24 + 2.5 * f, hy + 1, st === 1 ? "big" : "glowy"]];
  },
  Wisppip(cv, M, AC, dk, lt, st, n) {   // a will-o-wisp -> a floating flame jellyfish -> a grand wisp jellyfish with long tendrils
    const f = g3(st, n, 0.7, 0.95, 1.2), cy = 26;
    cv.Ellipse(24, cy, 13 * f, 12 * f, new Color32(160, 140, 255, 45));
    if (st > 1) for (let i = 0; i < 2 + st; i++) { const x = 24 - 7 * f + i * (14 * f / (1 + st)); for (let k = 0; k < 4 + st * 2; k++) cv.Set(x + Math.sin(k * 0.9 + i) * 1.5, cy - 6 * f - k * 1.6, k % 2 ? AC : lightOf(AC, 0.4)); }
    cv.Ellipse(24, cy, 8 * f, 7 * f, M); cv.Rect(24 - 8 * f, cy - 6 * f, 24 + 8 * f, cy - 1, M);
    for (let i = 0; i < 4; i++) cv.Ellipse(24 - 6 * f + i * 4 * f, cy - 6 * f, 2 * f, 2 * f, M);
    cv.Tri(24 - 4 * f, cy + 5 * f, 24 + 4 * f, cy + 5 * f, 24, cy + (11 + st * 2) * f, AC); cv.Tri(24 - 2 * f, cy + 5 * f, 24 + 2 * f, cy + 5 * f, 24, cy + 9 * f, WHITE());   // a flame crest on top
    cv.Ellipse(21, cy + 3, 2 * f, 1.5 * f, WHITE());
    return [[24 - 3 * f, cy, st === 1 ? "big" : "glowy"], [24 + 3 * f, cy, st === 1 ? "big" : "glowy"]];
  },
  Charmbud(cv, M, AC, dk, lt, st, n) {   // a heart-spotted fawn -> a fairy stag with blossom antlers
    const big = st > 1, f = big ? 1.15 : 0.85, by = 14 * f + 2, rx = 9 * f;
    for (const lx of [26 - rx + 3, 26 - rx + 6, 26 + rx - 6, 26 + rx - 3]) { cv.Rect(lx - 1, 3, lx, by - 3, M); cv.Rect(lx - 1, 2, lx, 3, dk); }
    cv.Ellipse(26, by, rx, 5 * f, M); cv.Ellipse(26 + rx, by + 2, 2, 2, WHITE());
    for (const [x, y] of [[23, by + 2], [28, by + 3], [31, by]]) { cv.Ellipse(x - 0.7, y + 0.5, 1, 1, WHITE()); cv.Ellipse(x + 0.7, y + 0.5, 1, 1, WHITE()); cv.Set(x, y - 0.6, WHITE()); }   // heart spots
    cv.Ellipse(26 - rx + 2, by + 5 * f, 2.5 * f, 5 * f, M);
    const hx = 26 - rx, hy = by + 10 * f;
    cv.Ellipse(hx, hy, 4 * f, 3.5 * f, M); cv.Ellipse(hx - 3.5 * f, hy - 1, 2.5 * f, 2 * f, M); cv.Ellipse(hx - 5 * f, hy - 1, 1, 1, dk);
    cv.Tri(hx + 1, hy + 2, hx + 4, hy + 2, hx + 6, hy + 5, M);
    if (big) for (const s2 of [-1, 1]) { const bx = hx + s2 * 2; cv.Line(bx, hy + 3, bx + s2 * 3, hy + 10, H("#8D6E4A")); cv.Line(bx + s2 * 2, hy + 7, bx + s2 * 6, hy + 9, H("#8D6E4A")); for (const [x, y] of [[bx + s2 * 3, hy + 11], [bx + s2 * 6, hy + 10]]) cv.Ellipse(x, y, 1.8, 1.8, AC); }
    else cv.Ellipse(hx, hy + 4, 2, 1.5, AC);
    return [[hx - 1, hy + 0.5, "big"]];
  },
  Hollowling(cv, M, AC, dk, lt, st, n) {   // a haunted stump -> a walking hollow tree -> a great haunted tree with a ghost-lit crown
    const f = g3(st, n, 0.75, 1, 1.15), top = (st === 1 ? 18 : 26) * f;
    for (const s2 of [-2, -1, 1, 2]) cv.Line(24 + s2 * 3, 4, 24 + s2 * 6, 2, H("#5D4A3A"));   // roots
    cv.Rect(24 - 7 * f, 3, 24 + 7 * f, top, M);
    for (let i = 0; i < 3; i++) cv.Line(24 - 4 * f + i * 4 * f, 4, 24 - 4.5 * f + i * 4 * f, top - 2, shadeOf(M, 0.75));   // bark lines
    cv.Ellipse(24, top, 7 * f, 2.5, lightOf(M, 0.4)); cv.Ring(24, top, 4 * f, 1.4, shadeOf(M, 0.7));
    if (st > 1) for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 7 * f, top - 8, 24 + s2 * 15, top - 2, M); cv.Line(24 + s2 * 15, top - 2, 24 + s2 * 18, top + 3, M); cv.Line(24 + s2 * 12, top - 3, 24 + s2 * 13, top + 2, M); }
    if (st === 3) for (const [x, y] of [[12, top + 4], [36, top + 4], [24, top + 4]]) cv.Ellipse(x, y, 2.5, 2.5, AC);   // ghost-light wisps
    cv.Ellipse(24, top * 0.42, 3 * f, 2 * f, H("#1C1424"));   // a hollow mouth
    return [[24 - 3 * f, top * 0.68, "glowy"], [24 + 3 * f, top * 0.68, "glowy"]];
  },
  Hushbit(cv, M, AC, dk, lt, st, n) {   // a shadow froglet -> a scarfed ninja frog -> a shadow ninja toad with twin blades
    const f = g3(st, n, 0.75, 1, 1.15), by = 8 * f + 2;
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 9 * f, 4, 5 * f, 2.5, M); cv.Ellipse(24 + s2 * 12 * f, 3, 2, 1.5, lightOf(M, 0.3)); }
    if (st === 3) for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 6, by + 14, 24 + s2 * 13, by + 26, H("#DDE3EA")); cv.Line(24 + s2 * 6 + 1, by + 14, 24 + s2 * 13 + 1, by + 26, H("#DDE3EA")); cv.Rect(24 + s2 * 6 - 1, by + 12, 24 + s2 * 6 + 1, by + 14, H("#5D4037")); }
    cv.Ellipse(24, by, 10 * f, 7 * f, M); cv.Ellipse(24, by - 1, 7 * f, 4.5 * f, lightOf(M, 0.35));
    const hy = by + 7 * f + 3 * f;
    cv.Ellipse(24, hy, 9 * f, 5.5 * f, M);
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 4.5 * f, hy + 4 * f, 3 * f, 3 * f, M);   // eye bumps
    if (st > 1) { cv.Rect(24 - 9 * f, hy - 2.5 * f, 24 + 9 * f, hy - 1, AC); cv.Line(24 + 9 * f, hy - 2, 24 + 14 * f, hy - 6, AC); cv.Line(24 + 9 * f, hy - 1, 24 + 14 * f, hy - 4, AC); }   // the ninja scarf
    if (st === 3) cv.Rect(24 - 7 * f, hy + 2.5 * f, 24 + 7 * f, hy + 3.5 * f, H("#1C1424"));   // a mask band
    return [[24 - 4.5 * f, hy + 4 * f, st === 1 ? "big" : "fierce"], [24 + 4.5 * f, hy + 4 * f, st === 1 ? "big" : "fierce"]];
  },
  Venombud(cv, M, AC, dk, lt, st, n) {   // a scorpling -> a scorpion -> a great venom-crowned scorpion
    const f = g3(st, n, 0.75, 1, 1.18), cy = 7 * f + 2;
    for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) cv.Line(28 + i * 3, cy, 28 + i * 3 + s2 * 0 - 2, 2, dk);
    cv.Ellipse(26, cy, 9 * f, 4.5 * f, M); for (let i = 0; i < 3; i++) cv.Line(21 + i * 4 * f, cy - 4, 21 + i * 4 * f, cy + 4, shadeOf(M, 0.7));
    const tail = [[34, cy + 1], [39, cy + 6], [41, cy + 12 * f], [38, cy + 17 * f], [33, cy + 18 * f]];
    serp(cv, tail, 2.2 * f, M);
    cv.Ellipse(32, cy + 17 * f, 2.6 * f, 2.6 * f, AC); cv.Tri(31, cy + 15 * f, 30, cy + 15 * f, 26, cy + 13 * f, AC);   // stinger
    for (const s2 of [-1, 1]) { const cx2 = 12, cy2 = cy + 3 + s2 * 4; cv.Line(19, cy + 1, cx2 + 3, cy2, M); cv.Ellipse(cx2, cy2, 4 * f, 2.6 * f, M); cv.Tri(cx2 - 4 * f, cy2, cx2 - 2, cy2 + s2 * 2, cx2 - 6 * f, cy2 + s2 * 2, M); }
    if (st === 3) for (let i = -1; i <= 1; i++) cv.Tri(19 + i * 2.5 - 1, cy + 4, 19 + i * 2.5 + 1, cy + 4, 19 + i * 2.5, cy + 8, AC);
    return [[17, cy + 1.5, st === 1 ? "big" : "glowy"], [20, cy + 2, st === 1 ? "big" : "glowy"]];
  },
  Grapplekin(cv, M, AC, dk, lt, st, n) {   // a badger cub -> a wrestling badger with a champion belt
    const big = st > 1, f = big ? 1.2 : 0.85;
    const hy = upright(cv, 24, f, M, dk, null);
    if (big) { cv.Rect(24 - 8 * f, 9 * f, 24 + 8 * f, 11 * f, H("#C9A227")); cv.Ellipse(24, 10 * f, 3, 2.5, H("#FFE27A")); }
    for (const s2 of [-1, 1]) { cv.Line(24 + s2 * 6 * f, hy - 5 * f, 24 + s2 * 11 * f, hy - 9 * f, M); cv.Line(24 + s2 * 6 * f, hy - 6 * f, 24 + s2 * 11 * f, hy - 10 * f, M); cv.Ellipse(24 + s2 * 11 * f, hy - 9.5 * f, 2.5 * f, 2.5 * f, M); for (let i = -1; i <= 1; i++) cv.Set(24 + s2 * 11 * f + i, hy - 12.5 * f, BONE()); }   // digging claws
    cv.Ellipse(24, hy, 6 * f, 5.5 * f, M);
    cv.Rect(23, hy - 5 * f, 25, hy + 5 * f, WHITE()); for (const s2 of [-1, 1]) cv.Rect(24 + s2 * 4 * f - 0.5, hy - 2, 24 + s2 * 4 * f + 0.5, hy + 4 * f, WHITE());   // white face stripes
    cv.Ellipse(24, hy - 3.5 * f, 1.4, 1.1, dk);
    return [[24 - 2.2 * f, hy + 1, big ? "fierce" : "big"], [24 + 2.2 * f, hy + 1, big ? "fierce" : "big"]];
  },
  Knucklekit(cv, M, AC, dk, lt, st, n) {   // a mantis shrimp -> a great mantis shrimp boxer with club fists
    const big = st > 1, f = big ? 1.2 : 0.85, cy = 12 * f;
    for (let i = 0; i < 4; i++) cv.Line(28 + i * 2.5, cy - 5, 27 + i * 2.5, 2, dk);
    const seg = [[34, cy - 1], [29, cy], [24, cy + 1], [19, cy + 3]];
    for (let i = 0; i < seg.length; i++) cv.Ellipse(seg[i][0], seg[i][1], 4.5 * f, 5 * f, i % 2 ? AC : M);
    cv.Tri(37, cy - 4, 37, cy + 3, 44, cy - 1, AC); cv.Tri(37, cy - 4, 37, cy + 3, 42, cy - 6, M);   // fan tail
    const hx = 15, hy = cy + 6;
    cv.Ellipse(hx, hy, 4.5 * f, 4 * f, M);
    for (const s2 of [-1, 1]) { cv.Line(hx, hy + 3, hx + s2 * 2, hy + 8 * f, dk); cv.Ellipse(hx + s2 * 2, hy + 8 * f, 1.8, 1.8, H("#7FE7FF")); }   // stalk eyes
    cv.Line(hx - 1, hy - 3, hx - 4, hy - 8, M); cv.Ellipse(hx - 6, hy - 8, (big ? 4 : 2.5) * f, (big ? 3.5 : 2.2) * f, AC);   // the club
    if (big) for (const [x, y] of [[hx - 12, hy - 6], [hx - 12, hy - 10]]) cv.Line(x, y, x + 2, y, WHITE());
    return [];
  },
  Scraptot(cv, M, AC, dk, lt, st, n) {   // a crane chick -> a karate crane -> a great crane master balanced on one leg
    const f = g3(st, n, 0.75, 1, 1.15), by = (st === 1 ? 10 : 18) * f;
    if (st === 1) birdBody(cv, M, AC, dk, 24, by, 7 * f, 7 * f);
    else { cv.Line(24, 2, 24, by - 6, BEAK()); cv.Line(25, 2, 25, by - 6, BEAK()); cv.Line(24, by - 8, 30, by - 4, BEAK()); cv.Rect(22, 2, 27, 2, BEAK()); cv.Ellipse(24, by, 8 * f, 6 * f, M); }
    if (st > 1) for (const s2 of [-1, 1]) cv.Tri(24 + s2 * 4, by + 2, 24 + s2 * (12 + st * 3), by + 10, 24 + s2 * 7, by - 4, M), cv.Tri(24 + s2 * (10 + st * 3), by + 8, 24 + s2 * (12 + st * 3), by + 10, 24 + s2 * (13 + st * 3), by + 5, dk);   // wings spread in a stance
    if (st > 1) cv.Rect(18, by - 1, 30, by, AC);   // a belt
    const neck = st === 1 ? 2 : 6 * f, hy = by + 6 * f + neck;
    cv.Rect(23, by + 5 * f, 25, hy - 2, WHITE());
    cv.Ellipse(24, hy, 4 * f, 3.5 * f, WHITE()); cv.Ellipse(24, hy + 3 * f, 2.5 * f, 1.4, H("#E2504A"));   // red crown
    cv.Tri(20, hy, 20, hy + 1, 20 - (st === 1 ? 4 : 8) * f, hy, BEAK());
    return [[22, hy + 0.5, st === 1 ? "big" : "fierce"]];
  },
  Dojoling(cv, M, AC, dk, lt, st, n) {   // a panda cub -> a kung-fu panda with a black belt
    const big = st > 1, f = big ? 1.2 : 0.85;
    const by = 11 * f + 3; cv.Ellipse(18, 3, 4 * f, 2.5, dk); cv.Ellipse(30, 3, 4 * f, 2.5, dk);
    cv.Ellipse(24, by, 9 * f, 9 * f, WHITE());
    cv.Rect(24 - 9 * f, by - 1, 24 + 9 * f, by + 1, big ? H("#1C1C24") : AC);
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 9 * f, by + 4 * f, 3 * f, 5 * f, dk); if (big) cv.Ellipse(24 + s2 * 11 * f, by + 9 * f, 3 * f, 3 * f, dk); }
    const hy = by + 9 * f + 4 * f;
    cv.Ellipse(24, hy, 7 * f, 6 * f, WHITE());
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 5.5 * f, hy + 5 * f, 2.5 * f, 2.5 * f, dk); cv.Ellipse(24 + s2 * 2.6 * f, hy + 0.5, 2.2 * f, 2.8 * f, dk); }   // ears and eye patches
    cv.Ellipse(24, hy - 2.5 * f, 1.4, 1, dk);
    if (big) { cv.Rect(24 - 7 * f, hy + 3 * f, 24 + 7 * f, hy + 4 * f, AC); cv.Line(24 + 7 * f, hy + 3.5 * f, 24 + 11 * f, hy + 1 * f, AC); }
    return [[24 - 2.6 * f, hy + 0.5, big ? "fierce" : "big"], [24 + 2.6 * f, hy + 0.5, big ? "fierce" : "big"]];
  },
  Brawlbit(cv, M, AC, dk, lt, st, n) {   // a crayfish -> an armoured lobster -> a steel-clawed lobster champion
    const f = g3(st, n, 0.75, 1, 1.15), cy = 8 * f + 2;
    for (let i = 0; i < 4; i++) cv.Line(22 + i * 3, cy - 2, 21 + i * 3, 2, dk);
    const seg = [[36, cy + 1], [31, cy], [26, cy]];
    cv.Tri(39, cy - 3, 39, cy + 4, 45, cy + 1, M);
    for (const [x, y] of seg) cv.Ellipse(x, y, 4 * f, 3.6 * f, M);
    cv.Ellipse(19, cy + 1, 7 * f, 4.5 * f, M); cv.Ellipse(18, cy + 2, 4 * f, 2, lightOf(M, 0.3));
    const cc = st === 3 ? H("#9AA6B2") : AC;
    for (const s2 of [-1, 1]) { const px = 8, py = cy + 4 + s2 * 5 * f; cv.Line(14, cy + 2, px + 4, py, M); cv.Ellipse(px, py, (3 + st) * f, (2.2 + st * 0.6) * f, cc); cv.Tri(px - (3 + st) * f, py, px - 1, py + s2 * 2, px - (5 + st) * f, py + s2 * 3, cc); }
    for (const s2 of [-1, 1]) cv.Line(14, cy + 3, 4, cy + 12 + s2 * 2, H("#E2504A"));   // feelers
    return [[15, cy + 3, st === 1 ? "big" : "fierce"], [19, cy + 3.5, st === 1 ? "big" : "fierce"]];
  },
  Visiobit(cv, M, AC, dk, lt, st, n) {   // a tarsier -> a seer tarsier with a brow gem -> a floating tarsier oracle
    const f = g3(st, n, 0.75, 1, 1.12), lift = st === 3 ? 6 : 0;
    if (lift) { cv.Ellipse(24, 3, 8, 1.5, new Color32(0, 0, 0, 50)); cv.Ring(24, 22, 16, 15, lightOf(AC, 0.4)); }
    cv.Line(29, 6 + lift, 38, 3 + lift, M); cv.Ellipse(39, 3 + lift, 2, 1.5, M);
    const by = 9 * f + 3 + lift;
    cv.Ellipse(24, by, 6 * f, 7 * f, M); cv.Ellipse(24, by, 3.5 * f, 5 * f, CREAM());
    if (!lift) for (const s2 of [-1, 1]) cv.Line(24 + s2 * 3, by - 5, 24 + s2 * 5, 2, M);
    const hy = by + 7 * f + 5 * f;
    for (const s2 of [-1, 1]) cv.Ellipse(24 + s2 * 7 * f, hy + 3, 3 * f, 3.5 * f, M);
    cv.Ellipse(24, hy, 7 * f, 6.5 * f, M);
    for (const s2 of [-1, 1]) { cv.Ellipse(24 + s2 * 3 * f, hy + 0.5, 3 * f, 3 * f, H("#FFE08A")); cv.Ellipse(24 + s2 * 3 * f, hy + 0.5, 1.5 * f, 1.5 * f, H("#1C1424")); cv.Set(24 + s2 * 3 * f - 1, hy + 1.5, WHITE()); }   // huge round eyes
    if (st > 1) cv.Ellipse(24, hy + 4.5 * f, 1.6, 1.6, AC);
    return [];
  },
  Trancebit(cv, M, AC, dk, lt, st, n) {   // a little nautilus -> a tentacled nautilus -> a grand hypnotic nautilus
    const f = g3(st, n, 0.75, 1, 1.18), cx = 27, cy = 22;
    for (let i = 0; i < 3 + st; i++) { const y = cy - 6 * f + i * 2; cv.Line(cx - 9 * f, y, cx - 15 * f - (i % 2) * 2, y - 6 - st * 2, M); }
    cv.Ellipse(cx, cy, 11 * f, 11 * f, H("#F3E9D8"));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cv.Line(cx + Math.cos(a) * 3 * f, cy + Math.sin(a) * 3 * f, cx + Math.cos(a + 0.6) * 10 * f, cy + Math.sin(a + 0.6) * 10 * f, M); }   // tiger stripes
    for (let r = 2; r < 10; r += 2.6) cv.Ring(cx, cy, r * f, r * f, AC);   // the spiral
    cv.Ellipse(cx - 9 * f, cy - 2, 4.5 * f, 5 * f, M);
    if (st === 3) for (let i = 0; i < 3; i++) cv.Ring(cx, cy, (12 + i * 2.5) * f, (12 + i * 2.5) * f, new Color32(220, 160, 255, 120 - i * 30));
    return [[cx - 10 * f, cy, st === 1 ? "big" : "glowy"]];
  },
  Anvilpup(cv, M, AC, dk, lt, st, n) {   // an anvil pup -> an anvil golem with a hammer arm -> a forge golem with a lightning hammer
    const f = g3(st, n, 0.75, 1, 1.15);
    if (st === 1) {
      for (const lx of [17, 31]) cv.Rect(lx - 2, 2, lx + 2, 6, dk);
      cv.Rect(15, 6, 33, 10, M); cv.Rect(19, 10, 29, 15, M); cv.Rect(11, 15, 37, 19, M); cv.Tri(11, 15, 11, 19, 5, 18, M);   // anvil body
      cv.Rect(12, 18, 36, 19, lightOf(M, 0.4));
      return [[20, 13, "big"], [28, 13, "big"]];
    }
    for (const lx of [17, 31]) cv.Rect(lx - 3, 2, lx + 3, 10, dk);
    cv.Rect(14, 10, 34, 24, M); cv.Rect(8, 24, 40, 29, M); cv.Tri(8, 24, 8, 29, 2, 28, M); cv.Rect(9, 28, 39, 29, lightOf(M, 0.4));   // anvil-shaped body
    cv.Rect(19, 14, 29, 18, H("#FF8A3D")); cv.Rect(21, 15, 27, 17, H("#FFD54F"));   // forge-glow core
    cv.Line(34, 18, 41, 22, M); cv.Line(41, 22, 41, 32, H("#8D6E4A")); cv.Rect(37, 32, 45, 36, st === 3 ? H("#B0BEC5") : shadeOf(M, 0.8));   // hammer arm
    if (st === 3) { cv.Line(44, 36, 41, 40, H("#FFE14D")); cv.Line(41, 40, 44, 41, H("#FFE14D")); cv.Line(44, 41, 41, 46, H("#FFE14D")); }
    cv.Line(14, 18, 8, 14, M);
    return [[19, 21, st === 3 ? "visor" : "fierce"], [29, 21, st === 3 ? "visor" : "fierce"]];
  },
});

const FAMILY_ROOT = {};   // species name -> [root name, stage, family size]
function familyOf(s) {
  if (FAMILY_ROOT[s.Name]) return FAMILY_ROOT[s.Name];
  const all = Dex.Species; let r = s, guard = 0;
  while (guard++ < 4) { const p = all.find((x) => x.EvolvesTo === r.Id); if (!p) break; r = p; }
  const fam = [r]; while (fam[fam.length - 1].EvolvesTo >= 0 && fam.length < 4) fam.push(all[fam[fam.length - 1].EvolvesTo]);
  return (FAMILY_ROOT[s.Name] = [r.Name, fam.indexOf(s) + 1, fam.length]);
}

// ---------------- the whole MonCub ----------------

// ---------------- detail pass: form shading on every part ----------------
// Light comes from the top-left. Each colour region gets a cool, purple-ish core shadow on its
// bottom-right side (two steps, the inner one dithered) and a warm highlight along its top-left rim.
// Regions come from the drawing BEFORE the big gradient shade, so that shade's bands don't count as edges.
const SHADOW_TINT = [42, 30, 78], LIGHT_TINT = [255, 246, 214];
function mixTo(c, t, a) { return new Color32(T(c.r + (t[0] - c.r) * a), T(c.g + (t[1] - c.g) * a), T(c.b + (t[2] - c.b) * a), c.a); }
function snapshot(cv) { const px = []; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = cv.Get(x, y); px.push(c.a > 0 ? (c.r << 16) | (c.g << 8) | c.b : -1); } return px; }
function detail(cv, snap) {
  const at = (x, y) => (x < 0 || y < 0 || x > 47 || y > 47) ? -1 : snap[y * 48 + x];
  const out = [];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const c = at(x, y); if (c < 0) continue;
    const step = (dx, dy) => { for (let k = 1; k <= 3; k++) { const a = at(x + dx * k, y), b = at(x, y + dy * k), d = at(x + dx * k, y + dy * k); if (a !== c || b !== c || d !== c) return [k, a < 0 || b < 0 || d < 0]; } return [9, false]; };
    const [dS] = step(1, -1), [dL, rim] = step(-1, 1);
    if (dS === 1 && dL === 1) continue;            // thin bits keep their colour
    const cur = cv.Get(x, y);
    let n = null;
    if (dS === 1) n = mixTo(cur, SHADOW_TINT, 0.34);
    else if (dS === 2) n = mixTo(cur, SHADOW_TINT, (x + y) % 2 ? 0.22 : 0.12);
    else if (dL === 1) n = mixTo(cur, LIGHT_TINT, rim ? 0.32 : 0.16);
    else if (dL === 2 && rim && (x + y) % 2) n = mixTo(cur, LIGHT_TINT, 0.12);
    else { const up = at(x, y + 1); if (up >= 0 && up !== c && dL > 1) n = mixTo(cur, SHADOW_TINT, 0.2); }   // contact shadow under the part above
    if (n) out.push([x, y, n]);
  }
  for (const [x, y, n] of out) cv.Set(x, y, n);
}

export function designCreature(cv, s, back) {
  const d = s.Design, k = [0.9, 1.7, 2.4][Math.min(3, Math.max(1, d.stage || 1)) - 1];
  const M = toC32(s.Main), AC = toC32(s.Accent);
  const dk = shadeOf(M, 0.55), lt = lightOf(M, 0.5);
  const [fr, fst, fn] = familyOf(s), fart = FAMILY_ART[fr];
  if (fart) { const eyes = fart(cv, M, AC, dk, lt, fst, fn); const sn = snapshot(cv); shade(cv, M, dk, lt); detail(cv, sn); if (!back) bespokeEyes(cv, eyes, shadeOf(AC, 0.6)); return; }
  const sart = STARTER_ART[s.Name];
  if (sart) { const eyes = sart(cv, M, AC, dk, lt); const sn = snapshot(cv); shade(cv, M, dk, lt); detail(cv, sn); if (!back) bespokeEyes(cv, eyes, shadeOf(AC, 0.6)); return; }
  const art = d.legend && LEGEND_ART[s.Name];
  if (art) { const info = art(cv, M, AC, dk, lt); const sn = snapshot(cv); shade(cv, M, dk, lt); detail(cv, sn); if (!back) legendEyes(cv, info); return; }
  const probe = new Canvas(48, 48);
  probe.acc = AC; cv.acc = AC;
  const A = body(probe, d, M, dk, k);          // where things go, so wings and tails can be drawn first, behind the body
  behind(cv, d, A, M, AC, dk, lt, k);
  const A2 = body(cv, d, M, dk, k);
  head(cv, d, A2, M, AC, dk, lt, k);
  if (A2.shellAt) {
    const [sx, sy, rx, ry] = A2.shellAt, sd = shadeOf(AC, 0.7);
    if (A2.dome) { cv.Ellipse(sx, sy, rx, ry, AC); for (let i = -1; i <= 1; i++) cv.Ellipse(sx + i * rx * 0.55, sy + 1, rx * 0.22, ry * 0.4, sd); }
    else if (d.sk === 1) { cv.Tri(sx - rx, sy - ry * 0.6, sx + rx, sy - ry * 0.6, sx + rx * 0.3, sy + ry * 1.5, AC); for (let i = 1; i < 4; i++) cv.Line(sx - rx + i * rx * 0.45, sy - ry * 0.6 + i * ry * 0.5, sx + rx - i * rx * 0.2, sy - ry * 0.6 + i * ry * 0.5, sd); }
    else if (d.sk === 2) { cv.Ellipse(sx, sy, rx, ry * 0.8, AC); for (let i = -2; i <= 2; i++) cv.Tri(sx + i * rx * 0.4 - 2, sy + ry * 0.5, sx + i * rx * 0.4 + 2, sy + ry * 0.5, sx + i * rx * 0.45, sy + ry * 0.8 + 5 - Math.abs(i), sd); cv.Ring(sx, sy, rx * 0.45, ry * 0.4, sd); }
    else { cv.Ellipse(sx, sy, rx, ry, AC); cv.Ring(sx, sy, rx * 0.55, ry * 0.55, sd); cv.Ring(sx, sy, rx * 0.25, ry * 0.25, sd); }
    cv.Ellipse(sx - rx * 0.35, sy + ry * 0.45, 2.5, 1.5, lightOf(AC, 0.5));
  }
  if (A2.wingSpots) for (const [x, y] of A2.wingSpots) { cv.Ellipse(x, y, 3, 3, lt); cv.Ellipse(x, y, 1.5, 1.5, dk); }
  const sn0 = snapshot(cv), box = shade(cv, M, dk, lt);
  pattern(cv, d, A2, M, AC, dk, lt, box, back);
  crown(cv, d, A2, M, AC, dk, lt, k);
  detail(cv, sn0);
  if (!back) face(cv, d, A2, dk, shadeOf(AC, 0.6));
  if (d.legend) for (let i = 0; i < 6; i++) cv.Set(T(6 + i * 7), T(42 - (i % 2) * 3), H("#FFE27A"));
}
function toC32(c) { return new Color32(T(c.r * 255), T(c.g * 255), T(c.b * 255), 255); }
