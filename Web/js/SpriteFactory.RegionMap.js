// Port of SpriteFactory.RegionMap.cs: the Town Map, a pixel-art picture of the whole region drawn by code.
import { Mathf, Vector2 } from "./engine.js";
import { SpriteFactory, Canvas, H } from "./SpriteFactory.js";
import { World } from "./WorldData.js";

const RegionW = 300, RegionH = 150;
const V = (x, y) => new Vector2(x, y);

// The journey in order, from maps.json (Tools/gen_overworld.py). Coordinates are map pixels from the top-left.
let spots = [], LeaguePos = V(150, 10), RegionLandmarks = {};
const waterSpots = new Set();
function BuildSpots() {
  const reg = World.Region;
  spots = []; RegionLandmarks = {};
  if (!reg || !reg.spots) return;
  for (const d of reg.spots) {
    const p = [];
    for (let i = 0; i + 1 < d.path.length; i += 2) p.push(V(d.path[i], d.path[i + 1]));
    if (d.water) waterSpots.add(d.id);
    if (p.length === 1) { spots.push({ Id: d.id, IsTown: !!d.town, Path: p, Label: p[0] }); continue; }
    // the cursor sits halfway along the road
    let total = 0;
    for (let i = 1; i < p.length; i++) total += Vector2.Distance(p[i - 1], p[i]);
    let half = total / 2, mid = p[0];
    for (let i = 1; i < p.length; i++) {
      const dd = Vector2.Distance(p[i - 1], p[i]);
      if (half <= dd) { mid = Vector2.Lerp(p[i - 1], p[i], half / dd); break; }
      half -= dd;
    }
    spots.push({ Id: d.id, IsTown: false, Path: p, Label: mid });
  }
  if (reg.league && reg.league.length === 2) LeaguePos = V(reg.league[0], reg.league[1]);
  for (const l of reg.landmarks || []) RegionLandmarks[l.id] = V(l.x, l.y);
}
function Spots() { if (!spots.length) BuildSpots(); return spots; }

function Hash2(x, y) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >> 13), 1274126177); return ((h ^ (h >> 16)) & 0xffff) / 65535; }
function Noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = Hash2(xi, yi), b = Hash2(xi + 1, yi), c = Hash2(xi, yi + 1), d = Hash2(xi + 1, yi + 1);
  return Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
}
function LandColours(theme) {
  switch (theme) {
    case "forest": return [H("#3E8E44"), H("#2E6E34")];
    case "beach": return [H("#E8D9A0"), H("#D8C688")];
    case "marsh": return [H("#5E9A7A"), H("#4A8066")];
    case "volcanic": return [H("#9A7A62"), H("#7E5E4A")];
    case "mountain": return [H("#93A86A"), H("#7A8E58")];
    case "snow": return [H("#E8F2F8"), H("#C8DCEA")];
    case "city": return [H("#9CC88A"), H("#B8C4BC")];
    default: return [H("#7CC466"), H("#64AE52")];
  }
}

// themes: Map of map id -> landscape
function RegionMap(themes) {
  const RegionSpots = Spots();
  const cv = new Canvas(RegionW, RegionH), pts = [];
  for (const s of RegionSpots) {
    const th = themes.get(s.Id) || "meadow";
    if (waterSpots.has(s.Id)) continue;    // sea routes cross open water
    if (s.IsTown) {
      pts.push([s.Path[0].x, s.Path[0].y, th]);
      for (let k = 0; k < 8; k++) pts.push([s.Path[0].x + Math.cos(k * 0.785) * 7, s.Path[0].y + Math.sin(k * 0.785) * 7, th]);
      continue;
    }
    for (let i = 1; i < s.Path.length; i++)
      for (let t = 0; t <= 1.0001; t += 0.1) { const p = Vector2.Lerp(s.Path[i - 1], s.Path[i], Math.min(t, 1)); pts.push([p.x, p.y, th]); }
  }
  pts.push([LeaguePos.x, LeaguePos.y, "mountain"]);
  const sea = H("#3F86C8"), seaDeep = H("#336FB0"), wave = H("#7FB8E8"), coast = H("#F2E6B0"), ink = H("#2A3440");
  const land = new Uint8Array(RegionW * RegionH);
  for (let y = 0; y < RegionH; y++)
    for (let x = 0; x < RegionW; x++) {
      let best = 1e9, th = "meadow";
      for (const p of pts) { const dx = p[0] - x, dy = p[1] - y, d = dx * dx + dy * dy; if (d < best) { best = d; th = p[2]; } }
      const dist = Math.sqrt(best), edge = 17 + (Noise(x * 0.09, y * 0.09) - 0.5) * 14 + (Noise(x * 0.3, y * 0.3) - 0.5) * 4, cy = RegionH - 1 - y;
      if (dist < edge) {
        land[y * RegionW + x] = 1;
        const [a, b] = LandColours(th);
        let c = Noise(x * 0.25 + 40, y * 0.25) > 0.62 ? b : a;
        if (th === "forest" && Hash2(x, y) > 0.86) c = H("#235A2A");
        if (th === "mountain" && Noise(x * 0.5, y * 0.5) > 0.72) c = H("#A8A49A");
        if (th === "volcanic" && Hash2(x * 3, y) > 0.97) c = H("#E8613A");
        if (th === "snow" && Hash2(x, y * 5) > 0.93) c = H("#FFFFFF");
        if (dist > edge - 1.6) c = coast;
        cv.Set(x, cy, c);
      } else {
        const deep = dist - edge;
        let c = deep > 14 ? seaDeep : sea;
        if (Hash2(x, y) > 0.992 || (Noise(x * 0.4, y * 1.6) > 0.86 && deep > 5)) c = wave;
        cv.Set(x, cy, c);
      }
    }
  const L = (x, y) => land[y * RegionW + x] === 1;
  for (let y = 1; y < RegionH - 1; y++)
    for (let x = 1; x < RegionW - 1; x++)
      if (!L(x, y) && (L(x - 1, y) || L(x + 1, y) || L(x, y - 1) || L(x, y + 1))) cv.Set(x, RegionH - 1 - y, H("#2C5E8E"));
  const road = H("#F4E2B0"), roadEdge = H("#9A7A4A"), R = Mathf.RoundToInt;
  for (const s of RegionSpots) {
    if (s.IsTown || !waterSpots.has(s.Id)) continue;
    // a sea lane: white dots over the water; the Skyline Bridge: a grey span
    const bridge = s.Id === "route18";
    for (let i = 1; i < s.Path.length; i++) {
      const a = s.Path[i - 1], b = s.Path[i], steps = Math.ceil(Vector2.Distance(a, b) * 2);
      for (let k = 0; k <= steps; k++) {
        const p = Vector2.Lerp(a, b, k / steps), px = R(p.x), py = RegionH - 1 - R(p.y);
        if (bridge) { cv.Rect(px - 1, py - 1, px + 1, py + 1, H("#5E6670")); cv.Set(px, py, H("#C8CED6")); }
        else if (k % 4 < 2) cv.Rect(px, py, px + 1, py + 1, H("#E8F4FF"));
      }
    }
  }
  for (const s of RegionSpots) {
    if (s.IsTown || waterSpots.has(s.Id)) continue;
    for (let pass = 0; pass < 2; pass++)
      for (let i = 1; i < s.Path.length; i++) {
        const a = s.Path[i - 1], b = s.Path[i], steps = Math.ceil(Vector2.Distance(a, b) * 2);
        for (let k = 0; k <= steps; k++) {
          const p = Vector2.Lerp(a, b, k / steps), px = R(p.x), py = R(p.y), r = pass === 0 ? 2 : 1;
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) cv.Set(px + dx, RegionH - 1 - (py + dy), pass === 0 ? roadEdge : road);
        }
      }
  }
  for (let k = 0; k <= 40; k++) {
    const summit = RegionSpots.find((z) => z.Id === "town11");
    const p = Vector2.Lerp(summit ? summit.Path[0] : LeaguePos, LeaguePos, k / 40);
    cv.Rect(R(p.x) - 1, RegionH - 1 - R(p.y) - 1, R(p.x) + 1, RegionH - 1 - R(p.y) + 1, road);
  }
  for (const s of RegionSpots) {
    if (!s.IsTown) continue;
    const x = R(s.Path[0].x), y = RegionH - 1 - R(s.Path[0].y);
    cv.Rect(x - 4, y - 4, x + 4, y + 4, ink); cv.Rect(x - 3, y - 3, x + 3, y + 3, H("#F7F2E6"));
    cv.Rect(x - 3, y + 1, x + 3, y + 3, H("#E2504A")); cv.Rect(x - 1, y - 3, x, y - 1, H("#8A5E3E"));
  }
  {
    const x = R(LeaguePos.x), y = RegionH - 1 - R(LeaguePos.y);
    cv.Rect(x - 5, y - 5, x + 5, y + 6, ink); cv.Rect(x - 4, y - 4, x + 4, y + 5, H("#ECEFF1"));
    cv.Rect(x - 4, y + 2, x + 4, y + 5, H("#FDD835")); cv.Rect(x - 1, y - 4, x + 1, y - 1, H("#5C6BC0"));
  }
  for (const s of RegionSpots) {
    if (!s.Id.startsWith("cave_") && !s.Id.startsWith("lake_")) continue;
    const x = R(s.Label.x), y = RegionH - 1 - R(s.Label.y);
    if (s.Id.startsWith("lake_")) { cv.Ellipse(x, y, 7, 4.5, H("#2C5E8E")); cv.Ellipse(x, y, 6, 3.6, H("#5AA0E0")); }
    else { cv.Rect(x - 3, y - 3, x + 3, y + 2, ink); cv.Rect(x - 2, y - 2, x + 2, y + 1, H("#8D7B68")); cv.Rect(x - 1, y - 2, x + 1, y, H("#1A1410")); }
  }
  for (const k in RegionLandmarks) {
    const v = RegionLandmarks[k], x = R(v.x), y = RegionH - 1 - R(v.y);
    cv.Rect(x - 2, y - 2, x + 2, y + 3, ink); cv.Rect(x - 1, y - 1, x + 1, y + 2, H("#7E57C2"));
  }
  return cv.ToTexture();
}

Object.assign(SpriteFactory, { RegionW, RegionH, RegionMap });
Object.defineProperty(SpriteFactory, "RegionSpots", { get: Spots });
Object.defineProperty(SpriteFactory, "LeaguePos", { get() { Spots(); return LeaguePos; } });
Object.defineProperty(SpriteFactory, "RegionLandmarks", { get() { Spots(); return RegionLandmarks; } });
export { SpriteFactory };
