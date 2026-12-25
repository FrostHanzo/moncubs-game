// =====================================================================
// MonCubs web engine: a small "mini-Unity" in plain JavaScript.
// It copies the parts of Unity the game uses, with the same names, so the
// Unity C# scripts translate almost line by line:
//   Mathf, Random, Time, Vector2/Vector3/Vector2Int, Color/Color32, Rect,
//   Texture2D, Sprite, GameObject/Transform/SpriteRenderer, Camera,
//   Keyboard/Mouse, coroutines (generators), IMGUI (GUI, GUIStyle...),
//   PlayerPrefs (localStorage), Resources (preloaded JSON).
// Differences from C#: operators are methods (a.add(b), a.eq(b)), coroutines
// are function* generators, and `new GUIStyle(x) { a = 1 }` is GUIStyle.from(x, {a: 1}).
// =====================================================================

// ---------------- maths ----------------
export const Mathf = {
  PI: Math.PI, Deg2Rad: Math.PI / 180, Rad2Deg: 180 / Math.PI, Infinity: Infinity,
  Sin: Math.sin, Cos: Math.cos, Tan: Math.tan, Atan2: Math.atan2, Sqrt: Math.sqrt, Pow: Math.pow, Exp: Math.exp, Log: Math.log,
  Abs: Math.abs, Floor: Math.floor, Ceil: Math.ceil, Sign: (v) => (v >= 0 ? 1 : -1),
  Min: (...a) => Math.min(...a), Max: (...a) => Math.max(...a),
  Clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  Clamp01: (v) => (v < 0 ? 0 : v > 1 ? 1 : v),
  Lerp: (a, b, t) => a + (b - a) * Mathf.Clamp01(t),
  LerpUnclamped: (a, b, t) => a + (b - a) * t,
  InverseLerp: (a, b, v) => (a === b ? 0 : Mathf.Clamp01((v - a) / (b - a))),
  MoveTowards: (c, t, d) => (Math.abs(t - c) <= d ? t : c + Math.sign(t - c) * d),
  Repeat: (t, l) => Mathf.Clamp(t - Math.floor(t / l) * l, 0, l),
  PingPong: (t, l) => { t = Mathf.Repeat(t, l * 2); return l - Math.abs(t - l); },
  // C#'s rounding: halves go to the even number (2.5 -> 2, 3.5 -> 4)
  Round: (v) => { const f = Math.floor(v), d = v - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; },
  RoundToInt: (v) => Mathf.Round(v),
  FloorToInt: (v) => Math.floor(v),
  CeilToInt: (v) => Math.ceil(v),
  Approximately: (a, b) => Math.abs(b - a) < Math.max(1e-6 * Math.max(Math.abs(a), Math.abs(b)), 1.1920929e-7 * 8),
  SmoothStep: (a, b, t) => { t = Mathf.Clamp01(t); t = -2 * t * t * t + 3 * t * t; return b * t + a * (1 - t); },
  PerlinNoise: (x, y) => perlin2(x, y),
};

// classic 2D Perlin noise in 0..1, like Unity's
const _perm = (() => { const p = []; for (let i = 0; i < 256; i++) p[i] = i; let s = 1337; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } return p.concat(p); })();
function _fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function _grad(h, x, y) { switch (h & 3) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; default: return -x - y; } }
function perlin2(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
  const u = _fade(x), v = _fade(y), a = _perm[X] + Y, b = _perm[X + 1] + Y;
  const n = (1 - v) * ((1 - u) * _grad(_perm[a], x, y) + u * _grad(_perm[b], x - 1, y)) + v * ((1 - u) * _grad(_perm[a + 1], x, y - 1) + u * _grad(_perm[b + 1], x - 1, y - 1));
  return Mathf.Clamp01(n * 0.5 + 0.5);
}

export const Random = {
  // ints: max exclusive; floats: max inclusive (like Unity)
  Range(a, b) { return Number.isInteger(a) && Number.isInteger(b) && !Random._float ? (b <= a ? a : a + Math.floor(Math.random() * (b - a))) : a + Math.random() * (b - a); },
  RangeF(a, b) { return a + Math.random() * (b - a); },
  get value() { return Math.random(); },
  _float: false,
};

export class Vector2 {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  add(o) { return new Vector2(this.x + o.x, this.y + o.y); }
  sub(o) { return new Vector2(this.x - o.x, this.y - o.y); }
  mul(s) { return new Vector2(this.x * s, this.y * s); }
  div(s) { return new Vector2(this.x / s, this.y / s); }
  neg() { return new Vector2(-this.x, -this.y); }
  eq(o) { return this.x === o.x && this.y === o.y; }
  get magnitude() { return Math.hypot(this.x, this.y); }
  get sqrMagnitude() { return this.x * this.x + this.y * this.y; }
  get normalized() { const m = this.magnitude; return m > 1e-5 ? this.div(m) : new Vector2(); }
  clone() { return new Vector2(this.x, this.y); }
  static get zero() { return new Vector2(0, 0); }
  static get one() { return new Vector2(1, 1); }
  static Lerp(a, b, t) { t = Mathf.Clamp01(t); return new Vector2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }
  static Distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  static Dot(a, b) { return a.x * b.x + a.y * b.y; }
  static MoveTowards(c, t, d) { const v = t.sub(c), m = v.magnitude; return m <= d || m === 0 ? t.clone() : c.add(v.div(m).mul(d)); }
}

export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  add(o) { return new Vector3(this.x + o.x, this.y + o.y, this.z + (o.z || 0)); }
  sub(o) { return new Vector3(this.x - o.x, this.y - o.y, this.z - (o.z || 0)); }
  mul(s) { return new Vector3(this.x * s, this.y * s, this.z * s); }
  div(s) { return new Vector3(this.x / s, this.y / s, this.z / s); }
  eq(o) { return this.x === o.x && this.y === o.y && this.z === (o.z || 0); }
  get magnitude() { return Math.hypot(this.x, this.y, this.z); }
  get sqrMagnitude() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  static get zero() { return new Vector3(0, 0, 0); }
  static get one() { return new Vector3(1, 1, 1); }
  static Lerp(a, b, t) { t = Mathf.Clamp01(t); return new Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, (a.z || 0) + ((b.z || 0) - (a.z || 0)) * t); }
  static Distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)); }
  static MoveTowards(c, t, d) { const v = t.sub(c), m = v.magnitude; return m <= d || m === 0 ? t.clone() : c.add(v.div(m).mul(d)); }
}

export class Vector2Int {
  constructor(x = 0, y = 0) { this.x = x | 0; this.y = y | 0; }
  add(o) { return new Vector2Int(this.x + o.x, this.y + o.y); }
  sub(o) { return new Vector2Int(this.x - o.x, this.y - o.y); }
  mul(s) { return new Vector2Int(this.x * s, this.y * s); }
  eq(o) { return o != null && this.x === o.x && this.y === o.y; }
  clone() { return new Vector2Int(this.x, this.y); }
  get magnitude() { return Math.hypot(this.x, this.y); }
  get sqrMagnitude() { return this.x * this.x + this.y * this.y; }
  key() { return this.x + "," + this.y; }
  static get zero() { return new Vector2Int(0, 0); }
  static get up() { return new Vector2Int(0, 1); }
  static get down() { return new Vector2Int(0, -1); }
  static get left() { return new Vector2Int(-1, 0); }
  static get right() { return new Vector2Int(1, 0); }
}

// ---------------- colours ----------------
export class Color {
  constructor(r = 0, g = 0, b = 0, a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
  static get white() { return new Color(1, 1, 1, 1); }
  static get black() { return new Color(0, 0, 0, 1); }
  static get clear() { return new Color(0, 0, 0, 0); }
  static get red() { return new Color(1, 0, 0, 1); }
  static get magenta() { return new Color(1, 0, 1, 1); }
  static get gray() { return new Color(0.5, 0.5, 0.5, 1); }
  static Lerp(a, b, t) { a = toColor(a); b = toColor(b); t = Mathf.Clamp01(t); return new Color(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, a.a + (b.a - a.a) * t); }
  mul(o) { return typeof o === "number" ? new Color(this.r * o, this.g * o, this.b * o, this.a * o) : new Color(this.r * o.r, this.g * o.g, this.b * o.b, this.a * o.a); }
  eq(o) { o = toColor(o); return this.r === o.r && this.g === o.g && this.b === o.b && this.a === o.a; }
  Equals(o) { return this.eq(o); }
  css() { return `rgba(${Math.round(this.r * 255)},${Math.round(this.g * 255)},${Math.round(this.b * 255)},${this.a})`; }
}

export class Color32 {
  constructor(r = 0, g = 0, b = 0, a = 255) { this.r = r & 255; this.g = g & 255; this.b = b & 255; this.a = a & 255; }
  static Lerp(a, b, t) { a = toColor32(a); b = toColor32(b); t = Mathf.Clamp01(t); return new Color32(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, a.a + (b.a - a.a) * t); }
  eq(o) { o = toColor32(o); return this.r === o.r && this.g === o.g && this.b === o.b && this.a === o.a; }
  Equals(o) { return this.eq(o); }
}

// C# converts between Color and Color32 silently; here these do it.
export function toColor32(c) {
  if (c instanceof Color32) return c;
  if (c instanceof Color) return new Color32(Math.round(Mathf.Clamp01(c.r) * 255), Math.round(Mathf.Clamp01(c.g) * 255), Math.round(Mathf.Clamp01(c.b) * 255), Math.round(Mathf.Clamp01(c.a) * 255));
  return new Color32(c.r, c.g, c.b, c.a === undefined ? 255 : c.a);
}
export function toColor(c) {
  if (c instanceof Color) return c;
  if (c instanceof Color32) return new Color(c.r / 255, c.g / 255, c.b / 255, c.a / 255);
  return new Color(c.r, c.g, c.b, c.a === undefined ? 1 : c.a);
}

export class Rect {
  constructor(x = 0, y = 0, w = 0, h = 0) { this.x = x; this.y = y; this.width = w; this.height = h; }
  get xMin() { return this.x; } get yMin() { return this.y; }
  get xMax() { return this.x + this.width; } get yMax() { return this.y + this.height; }
  get center() { return new Vector2(this.x + this.width / 2, this.y + this.height / 2); }
  get position() { return new Vector2(this.x, this.y); }
  get size() { return new Vector2(this.width, this.height); }
  Contains(p) { return p.x >= this.x && p.x < this.x + this.width && p.y >= this.y && p.y < this.y + this.height; }
  Overlaps(o) { return o.xMax > this.x && o.x < this.xMax && o.yMax > this.y && o.y < this.yMax; }
}

export class RectOffset { constructor(l = 0, r = 0, t = 0, b = 0) { this.left = l; this.right = r; this.top = t; this.bottom = b; } }

// ---------------- textures and sprites ----------------
// Pixels are stored like Unity: row 0 is the BOTTOM row.
let _texId = 0;
export const FilterMode = { Point: 0, Bilinear: 1 };
export const TextureWrapMode = { Clamp: 0, Repeat: 1 };
export const TextureFormat = { RGBA32: 0 };

export class Texture2D {
  constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); this.id = ++_texId; this._canvas = null; this._dirty = true; this.filterMode = FilterMode.Bilinear; this.wrapMode = TextureWrapMode.Clamp; }
  SetPixels32(px) {
    // px: array of Color32 (or a Uint8ClampedArray of RGBA bytes)
    if (px instanceof Uint8ClampedArray || px instanceof Uint8Array) { this.data.set(px); this._dirty = true; return; }
    const d = this.data;
    for (let i = 0; i < px.length; i++) { const c = px[i]; if (!c) { d[i * 4 + 3] = 0; continue; } d[i * 4] = c.r; d[i * 4 + 1] = c.g; d[i * 4 + 2] = c.b; d[i * 4 + 3] = c.a; }
    this._dirty = true;
  }
  GetPixels32() { const out = new Array(this.width * this.height), d = this.data; for (let i = 0; i < out.length; i++) out[i] = new Color32(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]); return out; }
  SetPixel(x, y, c) { c = toColor32(c); const i = (y * this.width + x) * 4; this.data[i] = c.r; this.data[i + 1] = c.g; this.data[i + 2] = c.b; this.data[i + 3] = c.a; this._dirty = true; }
  GetPixel(x, y) { const i = (y * this.width + x) * 4, d = this.data; return new Color(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, d[i + 3] / 255); }
  Apply() { this._dirty = true; }
  // the picture as a canvas (top row first, for drawing)
  get canvas() {
    if (!this._canvas || this._dirty) {
      if (!this._canvas) { this._canvas = document.createElement("canvas"); this._canvas.width = this.width; this._canvas.height = this.height; }
      const img = new ImageData(this.width, this.height), w4 = this.width * 4;
      for (let y = 0; y < this.height; y++) img.data.set(this.data.subarray(y * w4, y * w4 + w4), (this.height - 1 - y) * w4);
      this._canvas.getContext("2d").putImageData(img, 0, 0);
      this._dirty = false;
      this._tints = null;
    }
    return this._canvas;
  }
  // a tinted copy (for GUI.color / SpriteRenderer.color that isn't plain white)
  tinted(c) {
    const key = Math.round(c.r * 31) + "," + Math.round(c.g * 31) + "," + Math.round(c.b * 31);
    const base = this.canvas;
    if (!this._tints) this._tints = new Map();
    let t = this._tints.get(key);
    if (!t) {
      t = document.createElement("canvas"); t.width = this.width; t.height = this.height;
      const g = t.getContext("2d"); g.drawImage(base, 0, 0);
      g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${c.r * 255},${c.g * 255},${c.b * 255})`; g.fillRect(0, 0, t.width, t.height);
      g.globalCompositeOperation = "destination-in"; g.drawImage(base, 0, 0);
      if (this._tints.size > 64) this._tints.clear();
      this._tints.set(key, t);
    }
    return t;
  }
  static get whiteTexture() { if (!Texture2D._white) { Texture2D._white = new Texture2D(1, 1); Texture2D._white.SetPixel(0, 0, Color.white); } return Texture2D._white; }
}

export class Sprite {
  constructor(tex, rect, pivot, ppu) { this.texture = tex; this.rect = rect; this.pivot = pivot; this.pixelsPerUnit = ppu; }
  static Create(tex, rect, pivot, ppu = 100) { return new Sprite(tex, rect, pivot, ppu); }
}

// ---------------- scene: game objects, transforms, sprite renderers, camera ----------------
const scene = { objects: [], renderers: [] };
let _order = 0;

export class Transform {
  constructor(go) { this.gameObject = go; this.parent = null; this.localPosition = new Vector3(); this.localScale = new Vector3(1, 1, 1); this.localEulerZ = 0; }
  get position() { return this.parent ? this.parent.position.add(new Vector3(this.localPosition.x * this.parent.lossyX, this.localPosition.y * this.parent.lossyY, this.localPosition.z)) : this.localPosition.clone(); }
  set position(v) { const p = new Vector3(v.x, v.y, v.z || 0); if (!this.parent) { this.localPosition = p; return; } const pp = this.parent.position; this.localPosition = new Vector3((p.x - pp.x) / this.parent.lossyX, (p.y - pp.y) / this.parent.lossyY, p.z); }
  get lossyX() { return this.localScale.x * (this.parent ? this.parent.lossyX : 1); }
  get lossyY() { return this.localScale.y * (this.parent ? this.parent.lossyY : 1); }
  get rotation() { return Quaternion.Euler(0, 0, this.worldEulerZ); }
  set rotation(q) { this.localEulerZ = q.z - (this.parent ? this.parent.worldEulerZ : 0); }
  get localRotation() { return Quaternion.Euler(0, 0, this.localEulerZ); }
  set localRotation(q) { this.localEulerZ = q.z; }
  get worldEulerZ() { return this.localEulerZ + (this.parent ? this.parent.worldEulerZ : 0); }
  get eulerAngles() { return new Vector3(0, 0, this.worldEulerZ); }
  set eulerAngles(v) { this.rotation = Quaternion.Euler(0, 0, v.z); }
  get localEulerAngles() { return new Vector3(0, 0, this.localEulerZ); }
  set localEulerAngles(v) { this.localEulerZ = v.z; }
  SetParent(p, worldPositionStays = true) { const wp = this.position; this.parent = p; if (worldPositionStays) this.position = wp; }
  get transform() { return this; }
}

export class GameObject {
  constructor(name = "GameObject") { this.name = name; this.transform = new Transform(this); this._active = true; this.components = []; this._destroyed = false; scene.objects.push(this); }
  AddComponent(type) {
    const c = new type(this);
    this.components.push(c);
    if (c instanceof SpriteRenderer) scene.renderers.push(c);
    return c;
  }
  GetComponent(type) { return this.components.find((c) => c instanceof type) || null; }
  SetActive(v) { this._active = !!v; }
  get activeSelf() { return this._active; }
  get activeInHierarchy() { let t = this.transform; while (t) { if (!t.gameObject._active) return false; t = t.parent; } return true; }
  get gameObject() { return this; }
}

export class Component {
  constructor(go) { this.gameObject = go; this.enabled = true; }
  get transform() { return this.gameObject.transform; }
}

export class SpriteRenderer extends Component {
  constructor(go) { super(go); this.sprite = null; this.color = Color.white; this.flipX = false; this.flipY = false; this.sortingOrder = 0; this._order = ++_order; }
}

export function Destroy(obj) {
  if (!obj) return;
  const go = obj instanceof GameObject ? obj : obj.gameObject;
  if (!go) return;   // textures etc.: nothing to do
  for (const o of scene.objects) if (o.transform.parent && isChildOf(o, go)) o._destroyed = true;
  go._destroyed = true;
  scene.objects = scene.objects.filter((o) => !o._destroyed);
  scene.renderers = scene.renderers.filter((r) => !r.gameObject._destroyed);
}
function isChildOf(o, go) { let t = o.transform.parent; while (t) { if (t.gameObject === go) return true; t = t.parent; } return false; }

export const Quaternion = {
  Euler(x, y, z) { return { x, y, z }; },
  get identity() { return { x: 0, y: 0, z: 0 }; },
};

// 2D affine matrix standing in for Unity's Matrix4x4 (used for GUI.matrix)
export class Matrix4x4 {
  constructor(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) { this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; }
  static TRS(t, q, s) {
    const r = ((q && q.z) || 0) * Mathf.Deg2Rad, cos = Math.cos(r), sin = Math.sin(r);
    return new Matrix4x4(cos * s.x, sin * s.x, -sin * s.y, cos * s.y, t.x, t.y);
  }
  static get identity() { return new Matrix4x4(); }
  mul(m) {   // this * m
    return new Matrix4x4(this.a * m.a + this.c * m.b, this.b * m.a + this.d * m.b, this.a * m.c + this.c * m.d, this.b * m.c + this.d * m.d, this.a * m.e + this.c * m.f + this.e, this.b * m.e + this.d * m.f + this.f);
  }
  MultiplyPoint(p) { return new Vector2(this.a * p.x + this.c * p.y + this.e, this.b * p.x + this.d * p.y + this.f); }
  get inverse() { const det = this.a * this.d - this.b * this.c; return new Matrix4x4(this.d / det, -this.b / det, -this.c / det, this.a / det, (this.c * this.f - this.d * this.e) / det, (this.b * this.e - this.a * this.f) / det); }
}

export class Camera {
  constructor() { this.transform = new Transform({}); this.orthographic = true; this.orthographicSize = 5; this.backgroundColor = Color.black; }
  get aspect() { return Screen.width / Math.max(1, Screen.height); }
  get gameObject() { return { AddComponent: (t) => { const c = new t(this); return c; } }; }
}
export class AudioListener {}

// ---------------- time, screen, input ----------------
export const Time = { time: 0, deltaTime: 1 / 60, unscaledDeltaTime: 1 / 60, smoothDeltaTime: 1 / 60, frameCount: 0, realtimeSinceStartup: 0 };
export const Screen = { width: 960, height: 540 };
export const Application = { persistentDataPath: "", get isFocused() { return document.hasFocus(); }, OpenURL(u) { window.open(u, "_blank"); } };
export const Debug = { Log: (...a) => console.log(...a), LogWarning: (...a) => console.warn(...a), LogError: (...a) => console.error(...a), LogException: (e) => console.error(e) };

class ButtonControl {
  constructor() { this.isPressed = false; this.wasPressedThisFrame = false; this.wasReleasedThisFrame = false; this._down = false; this._pressed = false; this._released = false; }
}
const KEY_CODES = {
  aKey: "KeyA", bKey: "KeyB", cKey: "KeyC", dKey: "KeyD", eKey: "KeyE", fKey: "KeyF", gKey: "KeyG", hKey: "KeyH", iKey: "KeyI", jKey: "KeyJ", kKey: "KeyK", lKey: "KeyL", mKey: "KeyM",
  nKey: "KeyN", oKey: "KeyO", pKey: "KeyP", qKey: "KeyQ", rKey: "KeyR", sKey: "KeyS", tKey: "KeyT", uKey: "KeyU", vKey: "KeyV", wKey: "KeyW", xKey: "KeyX", yKey: "KeyY", zKey: "KeyZ",
  upArrowKey: "ArrowUp", downArrowKey: "ArrowDown", leftArrowKey: "ArrowLeft", rightArrowKey: "ArrowRight",
  spaceKey: "Space", enterKey: "Enter", numpadEnterKey: "NumpadEnter", escapeKey: "Escape", tabKey: "Tab", backspaceKey: "Backspace",
  leftShiftKey: "ShiftLeft", rightShiftKey: "ShiftRight", f1Key: "F1", f2Key: "F2", f3Key: "F3", f4Key: "F4", f6Key: "F6",
};
const keyboard = {};
const byCode = {};
for (const k in KEY_CODES) { keyboard[k] = new ButtonControl(); byCode[KEY_CODES[k]] = keyboard[k]; }
export const Keyboard = { get current() { return keyboard; } };

const mouse = { position: new Vector2(), leftButton: new ButtonControl(), rightButton: new ButtonControl(), scroll: 0 };
mouse.position.ReadValue = () => mouse.position;
export const Mouse = { get current() { return mouse; } };

// typed characters (for text boxes)
const typed = [];

// ---- touch screens ----
// Phones only open their keyboard for a real text box, so a hidden one sits over the game's text field and takes the typing.
// The on-screen buttons (index.html) press keys through virtualKey().
let hiddenInput = null, fieldRect = null, fieldFrame = -10, fieldText = "";
function getHiddenInput() {
  if (hiddenInput) return hiddenInput;
  const i = document.createElement("input");
  Object.assign(i, { type: "text", autocomplete: "off", spellcheck: false });
  i.setAttribute("autocapitalize", "words"); i.setAttribute("enterkeyhint", "done"); i.setAttribute("aria-label", "Name");
  Object.assign(i.style, { position: "fixed", left: "0", top: "0", width: "10px", height: "10px", opacity: "0", fontSize: "16px", border: "0", padding: "0", zIndex: "1" });
  i.addEventListener("keydown", (e) => { if (e.key === "Enter") { virtualKey("Enter", true); setTimeout(() => virtualKey("Enter", false), 60); e.preventDefault(); } });
  document.body.appendChild(i);
  hiddenInput = i;
  return i;
}
function typingInHiddenInput() { return !!hiddenInput && document.activeElement === hiddenInput; }
function focusHiddenInput() {
  const i = getHiddenInput(), c = engine.canvas, r = c.getBoundingClientRect(), sx = r.width / c.width, sy = r.height / c.height;
  Object.assign(i.style, { left: r.left + fieldRect.x * sx + "px", top: r.top + fieldRect.y * sy + "px", width: Math.max(10, fieldRect.w * sx) + "px", height: Math.max(10, fieldRect.h * sy) + "px" });
  i.value = fieldText;
  i.focus({ preventScroll: true });
  try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* some inputs refuse */ }
}
export function virtualKey(code, down) {
  const b = byCode[code];
  if (!b) return;
  if (down) { if (!b._down) b._pressed = true; b._down = true; resumeAudio(); }
  else if (b._down) { b._down = false; b._released = true; }
}
const isTouch = () => window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

function installInput(canvas) {
  window.addEventListener("keydown", (e) => {
    if (typingInHiddenInput()) return;   // the phone keyboard types into the hidden box; TextField reads it
    const b = byCode[e.code];
    if (b) { if (!b._down) b._pressed = true; b._down = true; }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab", "F3", "F4", "Backspace"].includes(e.code)) e.preventDefault();
    if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter") typed.push(e.key);
    resumeAudio();
  });
  window.addEventListener("keyup", (e) => { const b = byCode[e.code]; if (b) { b._down = false; b._released = true; } });
  window.addEventListener("blur", () => { for (const k in keyboard) { if (keyboard[k]._down) keyboard[k]._released = true; keyboard[k]._down = false; } });
  const toLocal = (e) => { const r = canvas.getBoundingClientRect(); return new Vector2((e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)); };
  canvas.addEventListener("pointermove", (e) => { const p = toLocal(e); mouse.position.x = p.x; mouse.position.y = p.y; });
  canvas.addEventListener("pointerdown", (e) => {
    const p0 = toLocal(e);
    const onField = fieldRect && Time.frameCount - fieldFrame < 3 && p0.x >= fieldRect.x && p0.x <= fieldRect.x + fieldRect.w && p0.y >= fieldRect.y && p0.y <= fieldRect.y + fieldRect.h;
    if (e.pointerType !== "mouse" && onField) focusHiddenInput();
    else if (typingInHiddenInput()) hiddenInput.blur();
  });
  canvas.addEventListener("click", (e) => {   // some phones only open the keyboard from a click
    if (e.pointerType === "mouse" || !isTouch() || typingInHiddenInput()) return;
    const p0 = toLocal(e);
    if (fieldRect && Time.frameCount - fieldFrame < 3 && p0.x >= fieldRect.x && p0.x <= fieldRect.x + fieldRect.w && p0.y >= fieldRect.y && p0.y <= fieldRect.y + fieldRect.h) focusHiddenInput();
  });
  canvas.addEventListener("pointerdown", (e) => { const p = toLocal(e); mouse.position.x = p.x; mouse.position.y = p.y; const b = e.button === 2 ? mouse.rightButton : mouse.leftButton; b._pressed = true; b._down = true; resumeAudio(); });
  window.addEventListener("pointerup", (e) => { const b = e.button === 2 ? mouse.rightButton : mouse.leftButton; if (b._down) b._released = true; b._down = false; });
  canvas.addEventListener("wheel", (e) => { mouse.scroll += e.deltaY; e.preventDefault(); }, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---- controllers (the browser Gamepad API: Xbox, PlayStation, Switch Pro, 8BitDo and most USB/Bluetooth pads) ----
// Buttons by position, like the Gen 3-5 games: bottom = A (talk / confirm), right = B (back, or hold to run),
// left = X / Start (menu), top = Y (bike), Select = region map, L / R = Q / E, D-pad or left stick = move.
// The game sets GamePad.context each frame: "world", "dialog" or "other".
export const GamePad = { context: "other", connected: false, name: "" };
function padButtons() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
  GamePad.connected = pads.length > 0; GamePad.name = pads.length ? pads[0].id : "";
  const o = { up: false, down: false, left: false, right: false, a: false, b: false, x: false, y: false, start: false, select: false, l: false, r: false };
  for (const p of pads) {
    const btn = (i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);
    const ax = (i) => p.axes[i] || 0;
    o.a = o.a || btn(0); o.b = o.b || btn(1); o.x = o.x || btn(2); o.y = o.y || btn(3);
    o.l = o.l || btn(4); o.r = o.r || btn(5); o.select = o.select || btn(8); o.start = o.start || btn(9);
    o.up = o.up || btn(12) || ax(1) < -0.5; o.down = o.down || btn(13) || ax(1) > 0.5;
    o.left = o.left || btn(14) || ax(0) < -0.5; o.right = o.right || btn(15) || ax(0) > 0.5;
    if (p.mapping !== "standard") {
      // many non-standard pads report the D-pad as one "hat" axis (usually the last one): -1 up, then clockwise in steps of 2/7
      const h = p.axes.length > 9 ? p.axes[9] : p.axes.length > 6 ? p.axes[p.axes.length - 1] : 2;
      if (h >= -1.05 && h <= 1.05) {
        const step = Math.round((h + 1) * 3.5);   // 0 up, 1 up-right, 2 right, ... 7 up-left
        if (step === 7 || step <= 1) o.up = true;
        if (step >= 1 && step <= 3) o.right = true;
        if (step >= 3 && step <= 5) o.down = true;
        if (step >= 5 && step <= 7) o.left = true;
      }
    }
  }
  if (o.a || o.b || o.x || o.y || o.start) resumeAudio();
  return o;
}
let padPrev = {};
function mapPad(o) {
  const k = new Set();
  if (o.up) k.add("ArrowUp"); if (o.down) k.add("ArrowDown"); if (o.left) k.add("ArrowLeft"); if (o.right) k.add("ArrowRight");
  if (o.a) k.add("Space");
  if (o.l) k.add("KeyQ"); if (o.r) k.add("KeyE");
  if (GamePad.context === "world") {
    if (o.b) k.add("ShiftLeft");                  // hold B to run
    if (o.x || o.start) k.add("Escape");          // the menu
    if (o.y) k.add("KeyR");                       // bike
    if (o.select) k.add("KeyN");                  // region map
  } else if (GamePad.context === "dialog") {
    if (o.b) { k.add("KeyX"); if (!o.x) k.add("KeyZ"); }   // B: "no" on a question, otherwise moves the text on
    if (o.start) k.add("Escape");
  } else if (o.b || o.x || o.start) k.add("Escape");      // B backs out of menus and battle choices
  return k;
}
function latchInput() {
  if (typingInHiddenInput() && Time.frameCount - fieldFrame > 3) hiddenInput.blur();
  // a key counts as pressed only when a button was pressed this frame (not when the game's context changed under a held button)
  const o = padButtons(), fresh = {};
  for (const n in o) fresh[n] = o[n] && !padPrev[n];
  padPrev = o;
  const pk = mapPad(o), pf = mapPad(fresh);
  for (const code in byCode) {
    const b = byCode[code], on = pk.has(code);
    if (on && !b._pad && pf.has(code)) b._pressed = true;
    if (!on && b._pad && !b._down) b._released = true;
    b._pad = on;
  }
  for (const b of [...Object.values(keyboard), mouse.leftButton, mouse.rightButton]) {
    b.wasPressedThisFrame = b._pressed; b.wasReleasedThisFrame = b._released; b.isPressed = b._down || b._pressed || !!b._pad;
    b._pressed = false; b._released = false;
  }
}

// ---------------- coroutines (function* generators) ----------------
export class WaitForSeconds { constructor(s) { this.seconds = s; } }
const coroutines = [];
export class Coroutine { constructor(gen) { this.stack = [gen]; this.wait = 0; this.done = false; } }

export function StartCoroutine(gen) {
  const co = new Coroutine(gen);
  coroutines.push(co);
  stepCoroutine(co);   // like Unity: runs up to its first yield straight away
  return co;
}
export function StopCoroutine(co) { if (co) co.done = true; }
export function StopAllCoroutines() { for (const c of coroutines) c.done = true; }

function stepCoroutine(co) {
  while (!co.done && co.stack.length) {
    const top = co.stack[co.stack.length - 1];
    let r;
    try { r = top.next(); } catch (e) { console.error(e); co.done = true; return; }
    if (r.done) { co.stack.pop(); continue; }
    const v = r.value;
    if (v == null) return;                                         // next frame
    if (v instanceof WaitForSeconds) { co.wait = v.seconds; return; }
    if (v instanceof Coroutine) { co.waitFor = v; return; }
    if (typeof v.next === "function") { co.stack.push(v); continue; }   // nested IEnumerator
    return;
  }
  if (!co.stack.length) co.done = true;
}

function tickCoroutines(dt) {
  for (let i = 0; i < coroutines.length; i++) {
    const co = coroutines[i];
    if (co.done) continue;
    if (co.waitFor) { if (!co.waitFor.done) continue; co.waitFor = null; }
    if (co.wait > 0) { co.wait -= dt; if (co.wait > 0) continue; co.wait = 0; }
    stepCoroutine(co);
  }
  for (let i = coroutines.length - 1; i >= 0; i--) if (coroutines[i].done) coroutines.splice(i, 1);
}

// ---------------- saving and data ----------------
// Browser storage can be missing or blocked (private windows, some embedded viewers): fall back to memory.
const memPrefs = new Map();
function lsGet(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return memPrefs.has(k) ? memPrefs.get(k) : null; }
function lsSet(k, v) { memPrefs.set(k, v); try { localStorage.setItem(k, v); } catch (e) { console.warn("save kept for this visit only", e); } }
function lsDel(k) { memPrefs.delete(k); try { localStorage.removeItem(k); } catch (e) {} }
export const PlayerPrefs = {
  HasKey: (k) => lsGet("moncubs." + k) !== null,
  GetString: (k, d = "") => { const v = lsGet("moncubs." + k); return v === null ? d : v; },
  SetString: (k, v) => lsSet("moncubs." + k, v),
  DeleteKey: (k) => lsDel("moncubs." + k),
  Save: () => {},
};

const resourceText = {};
export const Resources = {
  // preloads data/<name>.json so Resources.Load can hand it out without waiting
  async preload(names, base = "data/") {
    await Promise.all(names.map(async (n) => { const r = await fetch(base + n + ".json", { cache: "no-cache" }); resourceText[n] = await r.text(); }));
  },
  set(name, text) { resourceText[name] = text; },
  Load(name) { const t = resourceText[name]; return t === undefined ? null : { text: t }; },
};

export const JsonUtility = {
  // fills a fresh object of `type` (keeping its default field values) from JSON
  FromJson(json, type) { const o = JSON.parse(json); return type ? Object.assign(new type(), o) : o; },
  ToJson(obj, pretty) { return JSON.stringify(obj, null, pretty ? 2 : 0); },
};

// ---------------- audio (Web Audio) ----------------
let actx = null;
function audioCtx() { if (!actx) { const C = window.AudioContext || window.webkitAudioContext; actx = C ? new C() : null; } return actx; }
// Phones only let a page start sound from a finished tap (touchend / click), not from the first touch, and iPhones
// mute web audio with the side switch unless the page asks for "playback" audio. So: ask for playback, resume the
// audio on every kind of tap, and play one silent sample (the old iOS unlock) the first time.
let silentPlayed = false;
function resumeAudio() {
  try { if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch (e) { /* older browsers */ }
  const c = audioCtx();
  if (!c) return;
  if (c.state !== "running") { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
  if (!silentPlayed) {
    try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); silentPlayed = true; } catch (e) { /* try again next tap */ }
  }
}
for (const t of ["touchend", "click", "pointerup", "keydown", "mousedown"]) window.addEventListener(t, resumeAudio, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden && audioUnlocked) resumeAudio(); });

export class AudioClip {
  constructor(name, len, ch, freq) { this.name = name; this.samples = len; this.channels = ch; this.frequency = freq; this.buffer = null; }
  static Create(name, len, ch, freq) { return new AudioClip(name, len, ch, freq); }
  SetData(data) { const c = audioCtx(); if (!c) return false; this.buffer = c.createBuffer(1, this.samples, this.frequency); this.buffer.copyToChannel(data instanceof Float32Array ? data : Float32Array.from(data), 0); return true; }
  get length() { return this.samples / this.frequency; }
}

export class AudioSource extends Component {
  constructor(go) { super(go); this.clip = null; this.loop = false; this.playOnAwake = false; this.spatialBlend = 0; this._vol = 1; this._node = null; this._gain = null; this._endsAt = 0; }
  get volume() { return this._vol; }
  set volume(v) { this._vol = v; if (this._gain) this._gain.gain.value = v; }
  _out() { const c = audioCtx(); if (!this._gain) { this._gain = c.createGain(); this._gain.gain.value = this._vol; this._gain.connect(c.destination); } return this._gain; }
  PlayScheduled(at) {
    const c = audioCtx(); if (!c || !this.clip || !this.clip.buffer) return;
    this.Stop();
    const n = c.createBufferSource(); n.buffer = this.clip.buffer; n.loop = this.loop; n.connect(this._out());
    const when = Math.max(c.currentTime, at || 0); n.start(when);
    this._node = n; this._endsAt = this.loop ? Infinity : when + this.clip.length;
  }
  Play() { const c = audioCtx(); this.PlayScheduled(c ? c.currentTime : 0); }
  Stop() { if (this._node) { try { this._node.stop(); } catch (e) {} this._node.disconnect(); this._node = null; } this._endsAt = 0; }
  PlayOneShot(clip) { const c = audioCtx(); if (!c || !clip || !clip.buffer) return; const n = c.createBufferSource(); n.buffer = clip.buffer; n.connect(this._out()); n.start(); }
  get isPlaying() { const c = audioCtx(); return !!this._node && !!c && c.currentTime < this._endsAt; }
}
// Whether sound can play yet: browsers keep it silent until the player clicks or presses a key.
let audioUnlocked = false;
export const AudioState = {
  get available() { return !!audioCtx(); },
  get unlocked() { const c = audioCtx(); if (c && c.state === "running") audioUnlocked = true; return audioUnlocked; },
  get time() { const c = audioCtx(); return c ? c.currentTime : 0; },
};
export const AudioSettings = { get dspTime() { const c = audioCtx(); return c ? c.currentTime : 0; } };

// =====================================================================
// IMGUI: GUI.Label / Button / DrawTexture / color / matrix / scroll views
// =====================================================================
export const TextAnchor = { UpperLeft: 0, UpperCenter: 1, UpperRight: 2, MiddleLeft: 3, MiddleCenter: 4, MiddleRight: 5, LowerLeft: 6, LowerCenter: 7, LowerRight: 8 };
export const FontStyle = { Normal: 0, Bold: 1, Italic: 2, BoldAndItalic: 3 };
export const EventType = { Repaint: "Repaint", Layout: "Layout", MouseMove: "MouseMove", MouseDown: "MouseDown", MouseUp: "MouseUp", KeyDown: "KeyDown" };
export const ScaleMode = { StretchToFill: 0, ScaleAndCrop: 1, ScaleToFit: 2 };
const FONT = 'Arial, "Liberation Sans", Helvetica, sans-serif';

class GUIStyleState { constructor() { this.textColor = new Color(0.9, 0.9, 0.9, 1); this.background = null; } }

export class GUIStyle {
  constructor(src) {
    this.fontSize = 14; this.fontStyle = FontStyle.Normal; this.alignment = TextAnchor.UpperLeft; this.wordWrap = false; this.richText = true; this.clipping = 1;
    this.normal = new GUIStyleState(); this.hover = new GUIStyleState(); this.active = new GUIStyleState();
    this.padding = new RectOffset(); this.kind = "label";
    if (src) {
      for (const k of ["fontSize", "fontStyle", "alignment", "wordWrap", "richText", "clipping", "kind"]) this[k] = src[k];
      for (const s of ["normal", "hover", "active"]) { this[s].textColor = src[s].textColor; this[s].background = src[s].background; }
      this.padding = new RectOffset(src.padding.left, src.padding.right, src.padding.top, src.padding.bottom);
    }
  }
  static from(src, props) { const s = new GUIStyle(src); if (props) for (const k in props) s[k] = props[k]; return s; }
  static get none() { const s = new GUIStyle(); s.kind = "none"; return s; }
}

function makeSkin() {
  const label = new GUIStyle(); label.padding = new RectOffset(2, 2, 1, 2); label.wordWrap = true;
  const button = new GUIStyle(); button.kind = "button"; button.alignment = TextAnchor.MiddleCenter; button.padding = new RectOffset(6, 6, 3, 3);
  const textField = new GUIStyle(); textField.kind = "textField"; textField.padding = new RectOffset(4, 4, 3, 3);
  const box = new GUIStyle(); box.kind = "box"; box.alignment = TextAnchor.UpperCenter;
  return { label, button, textField, box };
}

let ctx = null;              // the screen's 2D context
const gui = {
  color: Color.white, matrix: Matrix4x4.identity, enabled: true,
  clipStack: [], offsetStack: [],
  mouse: new Vector2(), mouseDownAt: null, clickUsed: false, released: false, pressed: false, wheel: 0,
  focus: null, nextName: null, hot: null,
};
export const Event = { current: { type: EventType.Repaint, mousePosition: new Vector2(), keyCode: null, character: "\0", Use() {} } };

// where the current click started, in the same space as the control being drawn (matrix, groups, scroll views)
function downLocal() {
  if (!gui.downScreen) return null;
  let p = gui.matrix.inverse.MultiplyPoint(gui.downScreen);
  for (const o of gui.offsetStack) p = new Vector2(p.x - o.x, p.y - o.y);
  return p;
}
function guiMouse() {
  // the mouse in GUI coordinates (undoes GUI.matrix and any groups/scroll views)
  let p = gui.matrix.inverse.MultiplyPoint(mouse.position);
  for (const o of gui.offsetStack) p = new Vector2(p.x - o.x, p.y - o.y);
  return p;
}
function insideClip(p) {
  // is the (screen) mouse inside every clipping region that's open?
  for (const c of gui.clipStack) if (!c.Contains(p)) return false;
  return true;
}
function applyMatrix() {
  const m = gui.matrix;
  let e = m.e, f = m.f;
  let ox = 0, oy = 0;
  for (const o of gui.offsetStack) { ox += o.x; oy += o.y; }
  ctx.setTransform(m.a, m.b, m.c, m.d, m.a * ox + m.c * oy + e, m.b * ox + m.d * oy + f);
}

export const GUI = {
  skin: makeSkin(),
  get color() { return gui.color; }, set color(c) { gui.color = toColor(c); },
  get matrix() { return gui.matrix; }, set matrix(m) { gui.matrix = m; applyMatrix(); },
  get enabled() { return gui.enabled; }, set enabled(v) { gui.enabled = v; },

  DrawTexture(r, tex, scaleMode) {
    if (!tex) return;
    const c = gui.color; if (c.a <= 0) return;
    const img = c.r === 1 && c.g === 1 && c.b === 1 ? tex.canvas : tex.tinted(c);
    ctx.globalAlpha = Mathf.Clamp01(c.a) * (gui.enabled ? 1 : 0.5);
    ctx.imageSmoothingEnabled = tex.filterMode !== FilterMode.Point ? true : false;
    if (tex.width === 1 && tex.height === 1) { ctx.fillStyle = toColor(tex.GetPixel(0, 0)).mul(c).css(); ctx.globalAlpha = 1; ctx.fillRect(r.x, r.y, r.width, r.height); return; }
    if (scaleMode === ScaleMode.ScaleToFit) {
      const s = Math.min(r.width / tex.width, r.height / tex.height), w = tex.width * s, h = tex.height * s;
      ctx.drawImage(img, r.x + (r.width - w) / 2, r.y + (r.height - h) / 2, w, h);
    } else if (r.width < 0 || r.height < 0) {   // a negative size mirrors the picture, as Unity's GUI.DrawTexture does
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(r.width < 0 ? -1 : 1, r.height < 0 ? -1 : 1);
      ctx.drawImage(img, 0, 0, Math.abs(r.width), Math.abs(r.height)); ctx.restore();
    } else ctx.drawImage(img, r.x, r.y, r.width, r.height);
    ctx.globalAlpha = 1;
  },

  Label(r, text, style) { style = style || GUI.skin.label; drawText(r, String(text ?? ""), style, null); },

  Box(r, text, style) { style = style || GUI.skin.box; ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(r.x, r.y, r.width, r.height); drawText(r, String(text ?? ""), style, null); },

  Button(r, text, style) {
    style = style || GUI.skin.button;
    const m = guiMouse(), over = gui.enabled && r.Contains(m) && insideClip(mouse.position);
    let state = "normal";
    const dl = downLocal();
    if (over) state = mouse.leftButton.isPressed && dl && r.Contains(dl) ? "active" : "hover";
    if (style.kind === "button") drawButtonBack(r, state);
    else if (style[state].background) GUI.DrawTexture(r, style[state].background);
    drawText(r, String(text ?? ""), style, state);
    if (over && gui.released && !gui.clickUsed && dl && r.Contains(dl)) { gui.clickUsed = true; return true; }
    return false;
  },

  SetNextControlName(n) { gui.nextName = n; },
  FocusControl(n) { gui.focus = n; },

  TextField(r, text, maxLen, style) {
    style = style || GUI.skin.textField;
    const name = gui.nextName || "__field"; gui.nextName = null;
    const m = guiMouse();
    if (mouse.leftButton.wasPressedThisFrame && r.Contains(m)) gui.focus = name;
    ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeStyle = gui.focus === name ? "#3a6fd8" : "#888"; ctx.lineWidth = 2; ctx.strokeRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2);
    // where the field is on the canvas, so a tap on it can open the phone keyboard
    { const m2 = gui.matrix; let ox = 0, oy = 0; for (const o of gui.offsetStack) { ox += o.x; oy += o.y; }
      const a = m2.MultiplyPoint(new Vector2(r.x + ox, r.y + oy)), b2 = m2.MultiplyPoint(new Vector2(r.x + r.width + ox, r.y + r.height + oy));
      fieldRect = { x: a.x, y: a.y, w: b2.x - a.x, h: b2.y - a.y }; fieldFrame = Time.frameCount; fieldText = text; }
    if (typingInHiddenInput()) {
      gui.focus = name;
      text = hiddenInput.value.slice(0, maxLen || 9999);
      if (hiddenInput.value !== text) hiddenInput.value = text;
    } else if (gui.focus === name || gui.focus === null) {
      gui.focus = name;
      for (const k of gui.typedNow) {
        if (k === "Backspace") text = text.slice(0, -1);
        else if (k.length === 1 && (!maxLen || text.length < maxLen)) text += k;
      }
    }
    const st = GUIStyle.from(style); st.normal.textColor = new Color(0.1, 0.1, 0.12, 1); st.richText = false;
    const caret = gui.focus === name && Math.floor(Time.time * 2) % 2 === 0 ? "|" : "";
    drawText(r, text + caret, st, null);
    return text;
  },

  BeginGroup(r) {
    pushClip(r);
    gui.offsetStack.push(new Vector2(r.x, r.y)); applyMatrix();
  },
  EndGroup() { gui.offsetStack.pop(); popClip(); applyMatrix(); },

  BeginScrollView(r, scroll, view) {
    const maxY = Math.max(0, view.height - r.height);
    const m = guiMouse();
    if (r.Contains(m) && gui.wheel) { scroll = new Vector2(scroll.x, Mathf.Clamp(scroll.y + gui.wheel * 0.6, 0, maxY)); gui.wheel = 0; }
    // scrollbar dragging
    if (maxY > 0) {
      const bar = new Rect(r.xMax - 14, r.y, 14, r.height);
      const dl = downLocal();
      if (mouse.leftButton.isPressed && dl && bar.Contains(dl)) scroll = new Vector2(scroll.x, Mathf.Clamp((m.y - r.y) / r.height * view.height - r.height / 2, 0, maxY));
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(bar.x, bar.y, bar.width, bar.height);
      const th = Math.max(24, r.height * r.height / view.height), ty = r.y + (r.height - th) * (scroll.y / maxY);
      ctx.fillStyle = "rgba(220,220,230,0.75)"; ctx.fillRect(bar.x + 3, ty, bar.width - 6, th);
    }
    scroll = new Vector2(scroll.x, Mathf.Clamp(scroll.y, 0, maxY));
    pushClip(new Rect(r.x, r.y, r.width - (maxY > 0 ? 14 : 0), r.height));
    gui.offsetStack.push(new Vector2(r.x - scroll.x, r.y - scroll.y)); applyMatrix();
    return scroll;
  },
  EndScrollView() { gui.offsetStack.pop(); popClip(); applyMatrix(); },
};

function pushClip(r) {
  // clip region in screen space
  ctx.save();
  applyMatrix();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.width, r.height); ctx.clip();
  const m = gui.matrix; let ox = 0, oy = 0; for (const o of gui.offsetStack) { ox += o.x; oy += o.y; }
  const p0 = m.MultiplyPoint(new Vector2(r.x + ox, r.y + oy)), p1 = m.MultiplyPoint(new Vector2(r.xMax + ox, r.yMax + oy));
  gui.clipStack.push(new Rect(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y)));
}
function popClip() { gui.clipStack.pop(); ctx.restore(); }

function drawButtonBack(r, state) {
  const base = state === "active" ? [70, 74, 86] : state === "hover" ? [96, 102, 120] : [78, 82, 96];
  const a = gui.enabled ? 1 : 0.45;
  const g = ctx.createLinearGradient(0, r.y, 0, r.yMax);
  g.addColorStop(0, `rgba(${base[0] + 18},${base[1] + 18},${base[2] + 18},${a})`); g.addColorStop(1, `rgba(${base[0] - 8},${base[1] - 8},${base[2] - 8},${a})`);
  ctx.fillStyle = g; roundRect(r.x, r.y, r.width, r.height, 4); ctx.fill();
  ctx.strokeStyle = `rgba(20,22,30,${a})`; ctx.lineWidth = 1.5; roundRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1, 4); ctx.stroke();
}
function roundRect(x, y, w, h, rad) { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); }

// ---- rich text: <b> <i> <color=#hex|name> <size=n> ----
const NAMED = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", grey: "#808080", gray: "#808080", lime: "#00ff00", cyan: "#00ffff", magenta: "#ff00ff", silver: "#c0c0c0" };
function parseRich(text, base) {
  // -> list of runs {t, bold, italic, color, size}; "\n" handled as its own run
  const runs = [], stack = [{ ...base }];
  const re = /<(\/?)(b|i|color|size)(?:=([^>]+))?>/g;
  let last = 0, m;
  const push = (s) => { if (!s) return; const st = stack[stack.length - 1]; for (const part of s.split(/(\n)/)) if (part) runs.push({ t: part, ...st }); };
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    const top = { ...stack[stack.length - 1] };
    if (m[2] === "b") top.bold = true;
    else if (m[2] === "i") top.italic = true;
    else if (m[2] === "color") { let v = m[3].replace(/["']/g, ""); v = NAMED[v.toLowerCase()] || v; top.color = hexToCss(v, top.alpha); }
    else if (m[2] === "size") top.size = parseFloat(m[3]);
    stack.push(top);
  }
  push(text.slice(last));
  return runs;
}
function hexToCss(h, alpha) {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return `rgba(${r},${g},${b},${a * (alpha ?? 1)})`;
}
function fontOf(run) { return `${run.italic ? "italic " : ""}${run.bold ? "bold " : ""}${run.size}px ${FONT}`; }

// wraps runs into lines of {pieces:[{t,run,w}], w, h}
function layoutRuns(runs, maxW, wrap) {
  const lines = [];
  let line = { pieces: [], w: 0, h: 0 };
  const newLine = () => { lines.push(line); line = { pieces: [], w: 0, h: 0 }; };
  for (const run of runs) {
    if (run.t === "\n") { if (!line.h) line.h = run.size * 1.15; newLine(); continue; }
    ctx.font = fontOf(run);
    const words = wrap ? run.t.split(/(\s+)/) : [run.t];
    for (const w of words) {
      if (!w) continue;
      const ww = ctx.measureText(w).width;
      if (wrap && line.w + ww > maxW && line.pieces.length && !/^\s+$/.test(w)) newLine();
      if (wrap && !line.pieces.length && /^\s+$/.test(w)) continue;   // no leading spaces after a wrap
      line.pieces.push({ t: w, run, w: ww });
      line.w += ww; line.h = Math.max(line.h, run.size * 1.15);
    }
  }
  if (line.pieces.length || !lines.length) lines.push(line);
  for (const l of lines) { // trim trailing spaces
    while (l.pieces.length && /^\s+$/.test(l.pieces[l.pieces.length - 1].t)) l.w -= l.pieces.pop().w;
    if (!l.h) l.h = 16;
  }
  return lines;
}

function drawText(r, text, style, state) {
  if (!text) return;
  const tc = toColor((state && style[state] && style[state].textColor) || style.normal.textColor);
  const gc = gui.color;
  const col = new Color(tc.r * gc.r, tc.g * gc.g, tc.b * gc.b, tc.a * gc.a * (gui.enabled ? 1 : 0.5));
  if (col.a <= 0) return;
  const base = { bold: style.fontStyle === FontStyle.Bold || style.fontStyle === FontStyle.BoldAndItalic, italic: style.fontStyle >= FontStyle.Italic, size: style.fontSize || 14, color: col.css(), alpha: col.a };
  const runs = style.richText ? parseRich(text, base) : [{ t: text, ...base }].flatMap((r) => r.t.split(/(\n)/).map((t) => ({ ...r, t })));
  const pad = style.padding, inner = new Rect(r.x + pad.left, r.y + pad.top, r.width - pad.left - pad.right, r.height - pad.top - pad.bottom);
  const lines = layoutRuns(runs, inner.width, style.wordWrap);
  const totalH = lines.reduce((s, l) => s + l.h, 0);
  const al = style.alignment, h = al % 3, v = Math.floor(al / 3);
  let y = v === 0 ? inner.y : v === 1 ? inner.y + (inner.height - totalH) / 2 : inner.yMax - totalH;
  ctx.textBaseline = "alphabetic";
  for (const l of lines) {
    let x = h === 0 ? inner.x : h === 1 ? inner.x + (inner.width - l.w) / 2 : inner.xMax - l.w;
    const baseline = y + l.h * 0.8;
    for (const p of l.pieces) {
      ctx.font = fontOf(p.run);
      ctx.fillStyle = p.run.color;
      ctx.fillText(p.t, x, baseline);
      x += p.w;
    }
    y += l.h;
  }
}

// =====================================================================
// The loop: Update -> coroutines -> draw sprites -> OnGUI
// =====================================================================
export const engine = {
  virtualKey, isTouch,
  canvas: null, camera: null, behaviours: [], running: false,
  pixelSnap: true,

  start(canvas, behaviour) {
    this.canvas = canvas;
    ctx = canvas.getContext("2d", { alpha: false });
    installInput(canvas);
    this.camera = new Camera();
    Camera.main = this.camera;
    this.behaviours.push(behaviour);
    const resize = () => {
      const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(320, Math.round(r.width * dpr)); canvas.height = Math.max(180, Math.round(r.height * dpr));
      Screen.width = canvas.width; Screen.height = canvas.height;
    };
    window.addEventListener("resize", resize); resize();
    if (behaviour.Start) behaviour.Start();
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
      Time.deltaTime = dt; Time.unscaledDeltaTime = dt; Time.smoothDeltaTime = Time.smoothDeltaTime * 0.8 + dt * 0.2;
      Time.time += dt; Time.realtimeSinceStartup = now / 1000; Time.frameCount++;
      latchInput();
      gui.typedNow = typed.splice(0);
      try {
        for (const b of this.behaviours) if (b.Update) b.Update();
        tickCoroutines(dt);
        for (const b of this.behaviours) if (b.LateUpdate) b.LateUpdate();
        this.render();
      } catch (e) { console.error(e); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },

  render() {
    const cam = this.camera;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = toColor(cam.backgroundColor).css();
    ctx.fillRect(0, 0, Screen.width, Screen.height);
    // world sprites
    const u = Screen.height / (cam.orthographicSize * 2);   // screen pixels per world unit
    const cx = cam.transform.position.x, cy = cam.transform.position.y;
    const list = scene.renderers.filter((r) => r.enabled && r.sprite && r.gameObject.activeInHierarchy);
    list.sort((a, b) => a.sortingOrder - b.sortingOrder || a._order - b._order);
    ctx.imageSmoothingEnabled = false;
    for (const r of list) {
      const s = r.sprite, t = r.transform, p = t.position, sx = t.lossyX, sy = t.lossyY;
      const wpx = s.texture.width / s.pixelsPerUnit, hpx = s.texture.height / s.pixelsPerUnit;   // size in world units
      const col = toColor(r.color);
      if (col.a <= 0) continue;
      const img = col.r === 1 && col.g === 1 && col.b === 1 ? s.texture.canvas : s.texture.tinted(col);
      const scrX = (p.x - cx) * u + Screen.width / 2, scrY = Screen.height / 2 - (p.y - cy) * u;
      ctx.save();
      ctx.translate(scrX, scrY);
      const rot = t.worldEulerZ; if (rot) ctx.rotate(-rot * Mathf.Deg2Rad);
      ctx.scale(sx * (r.flipX ? -1 : 1), sy * (r.flipY ? -1 : 1));
      ctx.globalAlpha = Mathf.Clamp01(col.a);
      const w = wpx * u, h = hpx * u;
      ctx.drawImage(img, -s.pivot.x * w, -(1 - s.pivot.y) * h, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // GUI
    gui.color = Color.white; gui.matrix = Matrix4x4.identity; gui.enabled = true; gui.clipStack = []; gui.offsetStack = [];
    if (mouse.leftButton.wasPressedThisFrame) gui.downScreen = new Vector2(mouse.position.x, mouse.position.y);
    gui.released = mouse.leftButton.wasReleasedThisFrame; gui.clickUsed = false;
    gui.wheel = mouse.scroll; mouse.scroll = 0;
    Event.current.type = EventType.Repaint;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const b of this.behaviours) if (b.OnGUI) b.OnGUI();
    if (gui.released) gui.downScreen = null;
  },
};

// GUI.matrix is usually set once at the top of OnGUI (scaling 960x540 to the screen): when it changes,
// keep Event.current.mousePosition and the spot where a click started in that same space.
const _setMatrix = Object.getOwnPropertyDescriptor(GUI, "matrix").set;
Object.defineProperty(GUI, "matrix", {
  get() { return gui.matrix; },
  set(m) {
    _setMatrix(m);
    Event.current.mousePosition = guiMouse();
  },
});
