// Port of SpriteFactory.Overworld.cs: HeartGold-style map tiles, buildings, interiors and people.
import { Mathf, Color, Color32, toColor32, toColor } from "./engine.js";
import { Dex, ElementTypeNames } from "./GameData.js";
import { SpriteFactory, Canvas, H, Mix } from "./SpriteFactory.js";
import { NetRandom } from "./NetRandom.js";

const T = (v) => Math.trunc(v);
const Ink = new Color32(40, 36, 44, 255);
const Tile = 16;
let th = null;

SpriteFactory.IsTallGrass = (c) => c === "," || c === ";" || c === ":" || c === '"';
SpriteFactory.PersonH = 22;

function makeTheme(name) {
  const t = { Ground: H("#8CCF6A"), TallBase: H("#58A84C"), Blade: H("#2F6E33"), Tip: H("#9EE07E"), Water: H("#5A9AF0"), Wave: H("#B8DCFF"), PathC: H("#E6D19C"), PathDot: H("#C9AE74"),
    Floor: H("#D8D2C4"), FloorLine: H("#BDB5A3"), WallC: H("#5D5A66"), Tree: "round", SandGround: false, Lava: false, Reeds: false, Paved: false, Wood: false };
  switch (name) {
    case "forest": Object.assign(t, { Ground: H("#73B85C"), TallBase: H("#3F7E3A"), Blade: H("#1F4E25"), Tip: H("#7CC466"), Tree: "pine" }); break;
    case "beach": Object.assign(t, { SandGround: true, TallBase: H("#B9C46E"), Blade: H("#6F8A34"), Tip: H("#E3EBA0"), Tree: "palm", Water: H("#3FAAE8"), Wave: H("#C2EEFF") }); break;
    case "marsh": Object.assign(t, { Ground: H("#78AE68"), Reeds: true, Water: H("#4E8A86"), Wave: H("#9CC8C0"), Tree: "round" }); break;
    case "volcanic": Object.assign(t, { Ground: H("#8A786C"), TallBase: H("#8A6E4C"), Blade: H("#4E3A26"), Tip: H("#D8AE6E"), Tree: "dead", Lava: true, Water: H("#E8561C"), Wave: H("#FFC23D"), PathC: H("#B4A292"), PathDot: H("#8E7E70") }); break;
    case "snow": Object.assign(t, { Ground: H("#EEF5FA"), TallBase: H("#C8DEE8"), Blade: H("#7FA6BA"), Tip: H("#FFFFFF"), Tree: "snowpine", Water: H("#8CC6EA"), Wave: H("#E2F4FF"), PathC: H("#D4DEE6"), PathDot: H("#B4C4D0") }); break;
    case "mountain": Object.assign(t, { Ground: H("#A4C467"), TallBase: H("#7E9A3E"), Blade: H("#4E6224"), Tip: H("#D2DE8A"), Tree: "pine" }); break;
    case "city": Object.assign(t, { Ground: H("#84C66A"), Paved: true, PathC: H("#C8C8C4"), PathDot: H("#A8A8A4") }); break;
    case "cave": Object.assign(t, { Cave: true, Ground: H("#7A6656"), Tree: "rock", PathC: H("#9A8470"), PathDot: H("#806C5A"), Water: H("#2E5E8E"), Wave: H("#7FA8D8"), TallBase: H("#5E4E42"), Blade: H("#3E322A"), Tip: H("#8E7A68") }); break;
  }
  if (name === "lab") Object.assign(t, { Floor: H("#E8F1F5"), FloorLine: H("#CFDDE5"), WallC: H("#5F6B78") });
  if (name === "mart") Object.assign(t, { Floor: H("#EEF3F8"), FloorLine: H("#D3DEEA"), WallC: H("#D6E4F4"), Mart: true });
  if (name === "center") Object.assign(t, { Floor: H("#F4EFE8"), FloorLine: H("#E4D6D0"), WallC: H("#F2D4D2") });
  if (name === "house") Object.assign(t, { Wood: true, Floor: H("#DDAA6C"), FloorLine: H("#B27E48"), WallC: H("#F3E3C0") });
  if (name === "hideout") Object.assign(t, { Floor: H("#4E4A5E"), FloorLine: H("#3C384A"), WallC: H("#2A2338") });
  if (name === "spire") Object.assign(t, { Floor: H("#2C2142"), FloorLine: H("#4A3570"), WallC: H("#150D26") });
  if (name.startsWith("gym_")) {
    const ty = name.substring(4), tn = ty[0].toUpperCase() + ty.substring(1);
    const c = Dex.TypeColor(Math.max(0, ElementTypeNames.indexOf(tn)));
    Object.assign(t, { Floor: Mix(c, Color.white, 0.6), FloorLine: Mix(c, Color.white, 0.35), WallC: Mix(c, Color.black, 0.55) });
  }
  return t;
}

const Dk = (c, k) => Mix(c, Color.black, k);
const Lt = (c, k) => Mix(c, Color.white, k);
const C32 = (r, g, b, a) => new Color32(r, g, b, a);

SpriteFactory.BuildMap = function (rows, frame, theme) {
  th = makeTheme(theme || "meadow");
  const h = rows.length, w = rows[0].length;
  const cv = new Canvas(w * Tile, h * Tile);
  for (let r = 0; r < h; r++)
    for (let col = 0; col < w; col++) {
      const rng = new NetRandom(col * 7919 + r * 104729 + 17);
      drawTile(cv, rows, col, r, col * Tile, (h - 1 - r) * Tile, rows[r][col], rng, frame);
    }
  return cv.ToTexture();
};

function At(rows, col, r) { if (r < 0 || r >= rows.length || col < 0 || col >= rows[0].length) return "T"; return rows[r][col]; }
const In = (c, set) => set.indexOf(c) >= 0;
const WallChars = "WDQHNmyGlJ", PathLike = "=BHmGJDE";

function Ground(cv, ox, oy, rng, col, r) { if (th.Cave) CaveFloor(cv, ox, oy, rng, false); else if (th.SandGround) Sand(cv, ox, oy, rng); else Grass(cv, ox, oy, th.Ground, col, r); }

function drawTile(cv, rows, col, r, ox, oy, ch, rng, f) {
  const up = At(rows, col, r - 1), dn = At(rows, col, r + 1), lf = At(rows, col - 1, r), rt = At(rows, col + 1, r);
  switch (ch) {
    case "~": Water(cv, rows, col, r, ox, oy, f); break;
    case "=": Path(cv, rows, col, r, ox, oy, rng); break;
    case "S": Sand(cv, ox, oy, rng); break;
    case "B": Water(cv, rows, col, r, ox, oy, f); Bridge(cv, ox, oy); break;
    case "C": case "X": BigRoof(cv, rows, col, r, ox, oy, "CX", H("#E2504A")); if (ch === "X") CenterCross(cv, ox, oy); break;
    case "Q": BuildingWall(cv, rows, col, r, ox, oy, "QH", H("#FAF5EC"), H("#E2504A")); WallWindow(cv, ox, oy, false); break;
    case "H": BuildingWall(cv, rows, col, r, ox, oy, "QH", H("#FAF5EC"), H("#E2504A")); CenterDoor(cv, ox, oy, f); break;
    case "M":
      BigRoof(cv, rows, col, r, ox, oy, "M", H("#3F7EDC"));
      if (At(rows, col - 2, r) === "M" && At(rows, col + 2, r) === "M" && At(rows, col - 3, r) !== "M" && At(rows, col + 3, r) !== "M" && dn !== "M") MartSign(cv, ox, oy);
      break;
    case "N": BuildingWall(cv, rows, col, r, ox, oy, "Nm", H("#EEF3FA"), H("#3F7EDC")); WallWindow(cv, ox, oy, false); break;
    case "m": BuildingWall(cv, rows, col, r, ox, oy, "Nm", H("#EEF3FA"), H("#3F7EDC")); MartDoor(cv, ox, oy, f); break;
    case "Y": BigRoof(cv, rows, col, r, ox, oy, "Y", H("#7A68A6")); GymEmblem(cv, rows, col, r, ox, oy); break;
    case "y": BuildingWall(cv, rows, col, r, ox, oy, "yG", H("#E2DCEE"), H("#7A68A6")); GymPanel(cv, ox, oy); break;
    case "G": BuildingWall(cv, rows, col, r, ox, oy, "yG", H("#E2DCEE"), H("#7A68A6")); GymDoor(cv, ox, oy); break;
    case "L":
      BigRoof(cv, rows, col, r, ox, oy, "L", H("#38A884"));
      if (At(rows, col - 2, r) === "L" && At(rows, col + 2, r) === "L" && At(rows, col - 3, r) !== "L" && At(rows, col + 3, r) !== "L" && dn !== "L") LabSign(cv, ox, oy);
      break;
    case "l": BuildingWall(cv, rows, col, r, ox, oy, "lJ", H("#F7F9FA"), H("#38A884")); WallWindow(cv, ox, oy, true); break;
    case "J": BuildingWall(cv, rows, col, r, ox, oy, "lJ", H("#F7F9FA"), H("#38A884")); MartDoor(cv, ox, oy, f); break;
    case "R": BigRoof(cv, rows, col, r, ox, oy, "R", HouseRoofColour(rows, col, r)); break;
    case "W": BuildingWall(cv, rows, col, r, ox, oy, "WD", H("#F6EDD6"), C32(0, 0, 0, 0)); TimberPosts(cv, rows, col, r, ox, oy); WallWindow(cv, ox, oy, false); break;
    case "D": BuildingWall(cv, rows, col, r, ox, oy, "WD", H("#F6EDD6"), C32(0, 0, 0, 0)); TimberPosts(cv, rows, col, r, ox, oy); HouseDoor(cv, ox, oy); break;
    // interiors
    case "w": InWall(cv, rows, col, r, ox, oy); break;
    case "O": InWall(cv, rows, col, r, ox, oy); InWindow(cv, ox, oy); break;
    case "b": InWall(cv, rows, col, r, ox, oy); Bookshelf(cv, ox, oy, col); break;
    case "K": InWall(cv, rows, col, r, ox, oy); Counter(cv, ox, oy, col, lf !== "K", rt !== "K"); break;
    case "z": InWall(cv, rows, col, r, ox, oy); Machine(cv, ox, oy, f, col); break;
    case "h": InWall(cv, rows, col, r, ox, oy); HealMachine(cv, ox, oy, f); break;
    case "v": Floor(cv, ox, oy, col, r); FrontDesk(cv, ox, oy, At(rows, col - 1, r) !== "v", At(rows, col + 1, r) !== "v"); break;
    case "Z": Floor(cv, ox, oy, col, r); Shelf(cv, ox, oy, col, r); break;
    case "p": Floor(cv, ox, oy, col, r); PCTerminal(cv, ox, oy, f); break;
    case "e": Floor(cv, ox, oy, col, r); Bench(cv, ox, oy, At(rows, col - 1, r) !== "e", At(rows, col + 1, r) !== "e"); break;
    case "q": Floor(cv, ox, oy, col, r); StarterTable(cv, ox, oy, lf !== "q" ? 0 : rt !== "q" ? 2 : 1); break;
    case "o": Floor(cv, ox, oy, col, r); break;
    case "u": Floor(cv, ox, oy, col, r); Rug(cv, ox, oy, up !== "u" && up !== "E", dn !== "u" && dn !== "E", lf !== "u" && lf !== "E", rt !== "u" && rt !== "E"); break;
    case "A": Floor(cv, ox, oy, col, r); Table(cv, ox, oy, lf !== "A", rt !== "A"); break;
    case "c": Floor(cv, ox, oy, col, r); Chair(cv, ox, oy, up === "A"); break;
    case "V": Floor(cv, ox, oy, col, r); TV(cv, ox, oy, f); break;
    case "U": Floor(cv, ox, oy, col, r); Plant(cv, ox, oy); break;
    case "I": Floor(cv, ox, oy, col, r); Bed(cv, ox, oy, true, col); break;
    case "i": Floor(cv, ox, oy, col, r); Bed(cv, ox, oy, false, At(rows, col, r - 1) === "I" ? col : col + 3); break;
    case "k": Floor(cv, ox, oy, col, r); Statue(cv, ox, oy); break;
    case "E": Floor(cv, ox, oy, col, r); Mat(cv, ox, oy); break;
    case "x": Floor(cv, ox, oy, col, r); Stairs(cv, ox, oy); break;
    case "g": Floor(cv, ox, oy, col, r); Crate(cv, ox, oy); break;
    case "n": InWall(cv, rows, col, r, ox, oy); Cage(cv, ox, oy, col, f); break;
    case "#": Cliff(cv, rows, col, r, ox, oy, rng); break;
    case "P": ForestFloor(cv, ox, oy, rng); Pine(cv, ox, oy, false); break;
    case ";": ForestFloor(cv, ox, oy, rng); TallGrass(cv, ox, oy, f, H("#2F6A30"), H("#4E9446"), H("#1A3E1E"), H("#7CC466")); break;
    case ":": Grass(cv, ox, oy, H("#A4C467"), col, r); TallGrass(cv, ox, oy, f, H("#6E8A34"), H("#8EAE4A"), H("#45581E"), H("#D2DE8A")); break;
    case '"': Reeds(cv, ox, oy, rng, f); break;
    case "%": CaveFloor(cv, ox, oy, rng, true); break;
    case "_": Ground(cv, ox, oy, rng, col, r); Ledge(cv, ox, oy, lf !== "_", rt !== "_"); break;
    case "^": CaveMouth(cv, ox, oy, rng); break;
    case ",":
      if (th.Reeds) Reeds(cv, ox, oy, rng, f);
      else { Ground(cv, ox, oy, rng, col, r); TallGrass(cv, ox, oy, f, th.TallBase, Lt(th.TallBase, 0.1), th.Blade, th.Tip); }
      break;
    default: {
      const sandy = up === "S" || dn === "S";
      if (ch === "r" && sandy) Sand(cv, ox, oy, rng); else Ground(cv, ox, oy, rng, col, r);
      if (In(up, WallChars)) ShadeTop(cv, ox, oy, 3, 70);
      if (ch === "T") ThemeTree(cv, ox, oy);
      else if (ch === "F") Flowers(cv, ox, oy, col, r, f);
      else if (ch === "r") Boulder(cv, ox, oy);
      else if (ch === "f") Fence(cv, ox, oy, lf === "f", rt === "f", up === "f", dn === "f");
      else if (ch === "s") Sign(cv, ox, oy);
      break;
    }
  }
}

function ShadeTop(cv, ox, oy, rowsDown, alpha) { for (let i = 0; i < rowsDown; i++) cv.Rect(ox, oy + 15 - i, ox + 15, oy + 15 - i, C32(20, 30, 20, T(alpha * (rowsDown - i) / rowsDown))); }

// ---------------- ground ----------------
function Grass(cv, ox, oy, baseC, col, r) {
  cv.Rect(ox, oy, ox + 15, oy + 15, baseC);
  const d = Dk(baseC, 0.2), l = Lt(baseC, 0.25), s = ((col + r) & 1) * 2;
  Tuft(cv, ox + 2 + s, oy + 3, d, l); Tuft(cv, ox + 9 - s, oy + 10, d, l);
  if ((col * 3 + r) % 5 === 0) cv.Set(ox + 12, oy + 5, l);
}
function Tuft(cv, x, y, d, l) { cv.Set(x, y + 1, d); cv.Set(x + 1, y, d); cv.Set(x + 2, y + 1, d); cv.Set(x + 3, y, d); cv.Set(x + 4, y + 1, d); cv.Set(x + 1, y + 1, l); cv.Set(x + 3, y + 1, l); }
function ForestFloor(cv, ox, oy, rng) { cv.Rect(ox, oy, ox + 15, oy + 15, H("#4E8A44")); for (let i = 0; i < 8; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 === 0 ? H("#3F7638") : H("#64A055")); }

const Sway = [0, 1, 0, -1];
const GrassRow = [".o...o...o...o..", "olo.olo.olo.olo.", "olmoolmoolmoolmo", "olmmolmmolmmolmm", "obmmbbmmbbmmbbmm", "bbbbbbbbbbbbbbbb", "bbbbbbbbbbbbbbbb", "oooooooooooooooo"];

function TallGrass(cv, ox, oy, f, baseC, mid, dark, tip) {
  const light = Lt(mid, 0.35), body = Dk(baseC, 0.05), gap = Dk(baseC, 0.35);
  for (let row = 0; row < 2; row++) {
    const shift = (row === 1 ? 2 : 0) + Sway[(f + row) % 4];
    for (let y = 0; y < 8; y++) {
      const line = GrassRow[y];
      for (let x = 0; x < 16; x++) {
        const sx = y <= 1 ? shift : row === 1 ? 2 : 0;
        const c = line[(((x - sx) % 16) + 16) % 16];
        let col = c === "o" ? dark : c === "l" ? light : c === "m" ? mid : c === "b" ? body : dark;
        if (c === ".") col = gap;
        cv.Set(ox + x, oy + row * 8 + (7 - y), col);
      }
    }
  }
  cv.Set(ox + 2, oy + 14, tip); cv.Set(ox + 10, oy + 14, tip); cv.Set(ox + 4, oy + 6, tip); cv.Set(ox + 12, oy + 6, tip);
}

// The front row of a tall-grass tile on its own (gaps see-through), drawn over the player's legs.
SpriteFactory.GrassOverlay = function (tile, theme) {
  th = makeTheme(theme || "meadow");
  let baseC = th.TallBase, mid = Lt(th.TallBase, 0.1), dark = th.Blade;
  if (tile === ";") { baseC = H("#2F6A30"); mid = H("#4E9446"); dark = H("#1A3E1E"); }
  else if (tile === ":") { baseC = H("#6E8A34"); mid = H("#8EAE4A"); dark = H("#45581E"); }
  else if (tile === '"' || th.Reeds) { baseC = H("#3E7E48"); mid = H("#5E9E68"); dark = H("#2C5A33"); }
  const light = Lt(mid, 0.35), body = Dk(baseC, 0.05);
  const cv = new Canvas(16, 8);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) { const c = GrassRow[y][x]; if (c === ".") continue; cv.Set(x, 7 - y, c === "o" ? dark : c === "l" ? light : c === "m" ? mid : body); }
  return cv.ToTexture();
};

function Reeds(cv, ox, oy, rng, f) {
  cv.Rect(ox, oy, ox + 15, oy + 15, H("#5E9E68"));
  for (let x = 1; x < 16; x += 3) {
    const hgt = 8 + rng.Next(6), s = Sway[(f + T(x / 3)) % 4];
    cv.Line(ox + x + 1, oy, ox + x + s + 1, oy + hgt, H("#2C5A33"));
    cv.Line(ox + x, oy, ox + x + s, oy + hgt, H("#3E7E48"));
    if (x % 2 === 1) { cv.Rect(ox + x + s, oy + hgt - 3, ox + x + s + 1, oy + hgt, H("#7A4E2A")); cv.Set(ox + x + s, oy + hgt, H("#9C6A3E")); }
  }
}
function Sand(cv, ox, oy, rng) { cv.Rect(ox, oy, ox + 15, oy + 15, H("#F0DFA8")); for (let i = 0; i < 7; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 === 0 ? H("#D9C384") : H("#FBF0CC")); }

function Path(cv, rows, col, r, ox, oy, rng) {
  cv.Rect(ox, oy, ox + 15, oy + 15, th.PathC);
  if (th.Paved) {
    const line = th.PathDot, a = (col + r) % 2 === 0;
    cv.Rect(ox, oy + 7, ox + 15, oy + 7, line); cv.Rect(ox, oy + 15, ox + 15, oy + 15, line);
    cv.Rect(ox + (a ? 7 : 15), oy + 8, ox + (a ? 7 : 15), oy + 14, line);
    cv.Rect(ox + (a ? 15 : 7), oy, ox + (a ? 15 : 7), oy + 6, line);
    cv.Set(ox + 3, oy + 11, Lt(th.PathC, 0.3));
    return;
  }
  for (let i = 0; i < 5; i++) cv.Set(ox + 1 + rng.Next(14), oy + 1 + rng.Next(14), th.PathDot);
  for (let i = 0; i < 3; i++) cv.Set(ox + 1 + rng.Next(14), oy + 1 + rng.Next(14), Lt(th.PathC, 0.35));
  if (th.SandGround) return;
  const rim = Dk(th.PathC, 0.2), g = th.Ground;
  const U = !IsPathy(At(rows, col, r - 1)), Dn = !IsPathy(At(rows, col, r + 1)), Lf = !IsPathy(At(rows, col - 1, r)), Rt = !IsPathy(At(rows, col + 1, r));
  if (U) { cv.Rect(ox, oy + 15, ox + 15, oy + 15, g); cv.Rect(ox, oy + 14, ox + 15, oy + 14, rim); }
  if (Dn) { cv.Rect(ox, oy, ox + 15, oy, g); cv.Rect(ox, oy + 1, ox + 15, oy + 1, rim); }
  if (Lf) { cv.Rect(ox, oy, ox, oy + 15, g); cv.Rect(ox + 1, oy, ox + 1, oy + 15, rim); }
  if (Rt) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, g); cv.Rect(ox + 14, oy, ox + 14, oy + 15, rim); }
  const k0 = (col * 5 + r * 3) % 8;
  for (let i = k0; i < 16; i += 8) {
    const e = Math.min(15, i + 2);
    if (U) { cv.Rect(ox + i, oy + 14, ox + e, oy + 14, g); cv.Rect(ox + i, oy + 13, ox + e, oy + 13, rim); }
    if (Dn) { cv.Rect(ox + i, oy + 1, ox + e, oy + 1, g); cv.Rect(ox + i, oy + 2, ox + e, oy + 2, rim); }
    if (Lf) { cv.Rect(ox + 1, oy + i, ox + 1, oy + e, g); cv.Rect(ox + 2, oy + i, ox + 2, oy + e, rim); }
    if (Rt) { cv.Rect(ox + 14, oy + i, ox + 14, oy + e, g); cv.Rect(ox + 13, oy + i, ox + 13, oy + e, rim); }
  }
}
function IsPathy(c) { return In(c, PathLike) || c === "S" || c === "~" || In(c, WallChars); }

function Water(cv, rows, col, r, ox, oy, f) {
  cv.Rect(ox, oy, ox + 15, oy + 15, th.Water);
  const deep = Dk(th.Water, 0.12);
  for (let y = 0; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, deep);
  for (let k = 0; k < 2; k++) {
    const x = ox + ((col * 5 + k * 8 + f * 2) % 13), y = oy + 3 + k * 7 + ((r + k) % 2);
    cv.Set(x, y, th.Wave); cv.Set(x + 1, y + 1, th.Wave); cv.Set(x + 2, y + 1, th.Wave); cv.Set(x + 3, y, th.Wave);
  }
  const foam = th.Lava ? H("#5A4436") : H("#EAF6FF"), rimC = th.Lava ? H("#8A3A12") : Dk(th.Water, 0.25);
  const up = At(rows, col, r - 1), dn = At(rows, col, r + 1), lf = At(rows, col - 1, r), rt = At(rows, col + 1, r);
  const U = up !== "~" && up !== "B", Dn = dn !== "~" && dn !== "B", L = lf !== "~" && lf !== "B", R = rt !== "~" && rt !== "B";
  const wob = f % 2;
  if (U) { cv.Rect(ox, oy + 15, ox + 15, oy + 15, foam); cv.Rect(ox, oy + 14, ox + 15, oy + 14, rimC); for (let i = wob; i < 16; i += 3) cv.Set(ox + i, oy + 13, Lt(th.Water, 0.4)); }
  if (Dn) { cv.Rect(ox, oy, ox + 15, oy, foam); cv.Rect(ox, oy + 1, ox + 15, oy + 1, Lt(th.Water, 0.3)); }
  if (L) { cv.Rect(ox, oy, ox, oy + 15, foam); cv.Rect(ox + 1, oy, ox + 1, oy + 15, rimC); }
  if (R) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, foam); cv.Rect(ox + 14, oy, ox + 14, oy + 15, rimC); }
}
function Bridge(cv, ox, oy) {
  cv.Rect(ox, oy + 1, ox + 15, oy + 14, H("#B88450"));
  for (let x = 3; x < 16; x += 4) cv.Rect(ox + x, oy + 2, ox + x, oy + 13, H("#8A5E34"));
  for (let x = 1; x < 16; x += 4) cv.Rect(ox + x, oy + 3, ox + x, oy + 12, H("#D2A06A"));
  cv.Rect(ox, oy + 13, ox + 15, oy + 14, H("#6B4423")); cv.Rect(ox, oy + 15, ox + 15, oy + 15, Ink);
  cv.Rect(ox, oy + 1, ox + 15, oy + 2, H("#6B4423")); cv.Rect(ox, oy, ox + 15, oy, Ink);
}
function Cliff(cv, rows, col, r, ox, oy, rng) {
  cv.Rect(ox, oy, ox + 15, oy + 15, H("#A88A68"));
  for (let y = 3; y < 16; y += 5) { cv.Rect(ox, oy + y, ox + 15, oy + y, H("#7E644A")); cv.Rect(ox, oy + y + 1, ox + 15, oy + y + 1, H("#C2A684")); }
  for (let i = 0; i < 4; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), H("#8E7356"));
  if (At(rows, col, r - 1) !== "#") { cv.Rect(ox, oy + 13, ox + 15, oy + 15, th.Ground); for (let x = 0; x < 16; x += 2) cv.Set(ox + x, oy + 12, th.Ground); cv.Rect(ox, oy + 11, ox + 15, oy + 11, H("#6A5038")); }
}

// ---------------- nature ----------------
function ThemeTree(cv, ox, oy) { switch (th.Tree) { case "pine": Pine(cv, ox, oy, false); break; case "snowpine": Pine(cv, ox, oy, true); break; case "palm": Palm(cv, ox, oy); break; case "dead": DeadTree(cv, ox, oy); break; case "rock": RockWall(cv, ox, oy); break; default: Tree(cv, ox, oy); } }
function Tree(cv, ox, oy) {
  const o = H("#1C3A20"), d = H("#2F6B34"), m = H("#45934A"), l = H("#6DBA5C"), hl = H("#A2DE84");
  cv.Ellipse(ox + 8, oy + 1.5, 6.5, 1.8, C32(20, 40, 20, 90));
  cv.Rect(ox + 6, oy + 1, ox + 9, oy + 6, H("#7A4E2C")); cv.Rect(ox + 6, oy + 1, ox + 6, oy + 6, H("#5A3820"));
  cv.Rect(ox + 5, oy + 1, ox + 5, oy + 5, o); cv.Rect(ox + 10, oy + 1, ox + 10, oy + 5, o);
  cv.Ellipse(ox + 8, oy + 12, 8.4, 8, o); cv.Ellipse(ox + 8, oy + 12, 7.4, 7, d); cv.Ellipse(ox + 8, oy + 13.5, 6.6, 5.6, m);
  cv.Ellipse(ox + 5.5, oy + 15, 3.4, 2.8, l); cv.Ellipse(ox + 10.5, oy + 16.5, 3, 2.4, l); cv.Ellipse(ox + 8, oy + 11, 3, 2, l);
  cv.Ellipse(ox + 5, oy + 16, 1.4, 1.1, hl); cv.Ellipse(ox + 10, oy + 17.5, 1.2, 0.9, hl); cv.Set(ox + 8, oy + 12, hl);
  cv.Line(ox + 3, oy + 9, ox + 6, oy + 7, d); cv.Line(ox + 10, oy + 7, ox + 13, oy + 9, d);
}
function Pine(cv, ox, oy, snowy) {
  const o = H("#123018"), d = H("#1F5228"), m = H("#2E7436"), l = H("#4C9C4A"), R = Mathf.RoundToInt;
  cv.Ellipse(ox + 8, oy + 1.5, 6, 1.6, C32(20, 40, 20, 90));
  cv.Rect(ox + 7, oy + 1, ox + 8, oy + 4, H("#5D3A1A"));
  for (let tier = 0; tier < 3; tier++) {
    const y = oy + 3 + tier * 5, half = 8 - tier * 1.8;
    cv.Tri(ox + 8 - half - 0.8, y - 0.8, ox + 8 + half + 0.8, y - 0.8, ox + 8, y + 8.5, o);
    cv.Tri(ox + 8 - half, y, ox + 8 + half, y, ox + 8, y + 7.5, d);
    cv.Tri(ox + 8 - half + 1.5, y + 0.5, ox + 8, y + 0.5, ox + 8, y + 6.5, m);
    cv.Line(ox + R(8 - half + 2), R(y + 1), ox + 7, R(y + 5), l);
    if (snowy) { cv.Line(ox + R(8 - half + 1), R(y + 1), ox + 8, R(y + 7), H("#F5FAFF")); cv.Rect(ox + R(8 - half), R(y), ox + R(8 + half), R(y), H("#E6F0F8")); }
  }
  if (snowy) cv.Tri(ox + 6, oy + 16, ox + 10, oy + 16, ox + 8, oy + 18, H("#FFFFFF"));
}
function Palm(cv, ox, oy) {
  cv.Ellipse(ox + 8, oy + 1.5, 5, 1.4, C32(60, 50, 20, 80));
  for (let y = 0; y < 12; y++) { const x = ox + 7 + T(y / 6); cv.Rect(x, oy + y, x + 1, oy + y, y % 3 === 0 ? H("#6E5030") : H("#9C7448")); cv.Set(x - 1, oy + y, Ink); cv.Set(x + 2, oy + y, Ink); }
  const o = H("#1E4A22"), g = H("#3FA34D"), l = H("#7CCF64");
  cv.Ellipse(ox + 4, oy + 13, 4.6, 2.2, o); cv.Ellipse(ox + 12, oy + 13, 4.6, 2.2, o); cv.Ellipse(ox + 8, oy + 15.5, 3.6, 2.6, o);
  cv.Ellipse(ox + 4, oy + 13, 3.8, 1.5, g); cv.Ellipse(ox + 12, oy + 13, 3.8, 1.5, g); cv.Ellipse(ox + 8, oy + 15.5, 2.8, 1.9, g);
  cv.Line(ox + 2, oy + 13, ox + 6, oy + 14, l); cv.Line(ox + 10, oy + 14, ox + 14, oy + 13, l);
  cv.Ellipse(ox + 8, oy + 12, 1.5, 1.5, H("#6D4C2F"));
}
function DeadTree(cv, ox, oy) {
  const b = H("#5E4636"), o = Ink;
  cv.Ellipse(ox + 8, oy + 1.5, 5, 1.4, C32(30, 20, 20, 80));
  cv.Rect(ox + 6, oy, ox + 9, oy + 11, o); cv.Rect(ox + 7, oy, ox + 8, oy + 11, b);
  cv.Line(ox + 8, oy + 7, ox + 12, oy + 12, b); cv.Line(ox + 7, oy + 5, ox + 3, oy + 10, b);
  cv.Line(ox + 8, oy + 10, ox + 10, oy + 15, b); cv.Line(ox + 12, oy + 12, ox + 13, oy + 14, b);
}
function Flowers(cv, ox, oy, col, r, f) {
  Grass(cv, ox, oy, th.SandGround ? H("#F0DFA8") : th.Ground, col, r);
  const pk = (col + r) % 3, petal = pk === 0 ? H("#F05050") : pk === 1 ? H("#FFFFFF") : H("#FFD84A"), s = f % 2;
  for (let i = 0; i < 2; i++) {
    const x = ox + 4 + i * 8, y = oy + 4 + (i === 0 ? 6 : 0) + (i === 0 ? s : 1 - s);
    cv.Set(x, y - 2, H("#2E7D32")); cv.Set(x, y - 3, H("#2E7D32"));
    cv.Rect(x - 1, y, x + 1, y, petal); cv.Rect(x, y - 1, x, y + 1, petal);
    cv.Set(x - 1, y - 1, Dk(petal, 0.25)); cv.Set(x + 1, y - 1, Dk(petal, 0.25));
    cv.Set(x, y, H("#FFB300")); cv.Set(x - 2, y, Ink); cv.Set(x + 2, y, Ink); cv.Set(x, y + 2, Ink);
  }
}
// ---- caves and ledges ----
function CaveFloor(cv, ox, oy, rng, rough) {
  cv.Rect(ox, oy, ox + 15, oy + 15, rough ? H("#6A5848") : H("#7A6656"));
  for (let i = 0; i < (rough ? 12 : 6); i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 3 === 0 ? H("#958070") : H("#54443A"));
  if (rough) { cv.Rect(ox + 3, oy + 4, ox + 5, oy + 4, H("#54443A")); cv.Rect(ox + 10, oy + 11, ox + 12, oy + 11, H("#54443A")); }
}
function RockWall(cv, ox, oy) {
  cv.Rect(ox, oy, ox + 15, oy + 15, H("#4A3C32"));
  cv.Ellipse(ox + 5, oy + 10, 5.5, 4.5, H("#6E5A4A")); cv.Ellipse(ox + 11, oy + 5, 5, 4.5, H("#655244"));
  cv.Ellipse(ox + 4.5, oy + 11.5, 2.5, 1.5, H("#8A7462")); cv.Ellipse(ox + 10.5, oy + 6.5, 2.2, 1.3, H("#7E6A58"));
  cv.Rect(ox, oy, ox + 15, oy, H("#2E241E"));
}
function Ledge(cv, ox, oy, leftEnd, rightEnd) {
  const face = Dk(th.Ground, 0.3);
  cv.Rect(ox, oy, ox + 15, oy + 4, face); cv.Rect(ox, oy + 5, ox + 15, oy + 5, Ink); cv.Rect(ox, oy + 6, ox + 15, oy + 6, Lt(th.Ground, 0.35));
  for (let x = 1; x < 16; x += 4) cv.Set(ox + x, oy + 2, Dk(th.Ground, 0.45));
  if (leftEnd) cv.Rect(ox, oy, ox + 1, oy + 6, Dk(th.Ground, 0.15));
  if (rightEnd) cv.Rect(ox + 14, oy, ox + 15, oy + 6, Dk(th.Ground, 0.15));
}
function CaveMouth(cv, ox, oy, rng) {
  cv.Rect(ox, oy, ox + 15, oy + 15, H("#8D7B68"));
  for (let y = 3; y < 16; y += 5) { cv.Rect(ox, oy + y, ox + 15, oy + y, H("#6E5C4A")); cv.Rect(ox, oy + y + 1, ox + 15, oy + y + 1, H("#A8947E")); }
  cv.Ellipse(ox + 8, oy + 4, 6.5, 8.5, Ink); cv.Ellipse(ox + 8, oy + 4, 5.5, 7.5, H("#1A1410"));
  cv.Rect(ox + 2, oy, ox + 13, oy + 1, H("#1A1410"));
}
function Boulder(cv, ox, oy) {
  cv.Ellipse(ox + 8, oy + 2, 7, 1.8, C32(20, 30, 20, 90)); cv.Ellipse(ox + 8, oy + 7, 7.4, 6.4, Ink); cv.Ellipse(ox + 8, oy + 7, 6.5, 5.5, H("#8E8A86"));
  cv.Ellipse(ox + 8, oy + 5.5, 6, 3.5, H("#76726E")); cv.Ellipse(ox + 6, oy + 9.5, 3, 2, H("#B8B4AE")); cv.Set(ox + 5, oy + 10, H("#E2DED8")); cv.Line(ox + 10, oy + 4, ox + 12, oy + 7, H("#5E5A56"));
}
function Fence(cv, ox, oy, left, right, up, down) {
  const wood = H("#E8D2A8"), shade = H("#B89868"), horiz = left || right || !(up || down);
  if (horiz) { cv.Rect(ox, oy + 9, ox + 15, oy + 11, Ink); cv.Rect(ox, oy + 10, ox + 15, oy + 10, wood); cv.Rect(ox, oy + 5, ox + 15, oy + 7, Ink); cv.Rect(ox, oy + 6, ox + 15, oy + 6, shade); }
  if (up || down) { cv.Rect(ox + 6, oy, ox + 9, oy + 15, Ink); cv.Rect(ox + 7, oy, ox + 8, oy + 15, wood); }
  for (const px of horiz ? [2, 10] : [6]) { cv.Rect(ox + px, oy + 2, ox + px + 3, oy + 13, Ink); cv.Rect(ox + px + 1, oy + 3, ox + px + 2, oy + 12, wood); cv.Set(ox + px + 2, oy + 3, shade); cv.Set(ox + px + 2, oy + 4, shade); }
  cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, C32(20, 40, 20, 60));
}
function Sign(cv, ox, oy) {
  cv.Ellipse(ox + 8, oy + 1.5, 5, 1.3, C32(20, 40, 20, 90));
  cv.Rect(ox + 6, oy + 1, ox + 9, oy + 7, Ink); cv.Rect(ox + 7, oy + 1, ox + 8, oy + 7, H("#7A4E2C"));
  cv.Rect(ox + 1, oy + 6, ox + 14, oy + 14, Ink); cv.Rect(ox + 2, oy + 7, ox + 13, oy + 13, H("#D6A86A")); cv.Rect(ox + 2, oy + 7, ox + 13, oy + 7, H("#A87A44")); cv.Rect(ox + 2, oy + 13, ox + 13, oy + 13, H("#ECC690"));
  cv.Rect(ox + 4, oy + 11, ox + 11, oy + 11, H("#7A4E2C")); cv.Rect(ox + 4, oy + 9, ox + 9, oy + 9, H("#7A4E2C"));
}

// ---------------- buildings ----------------
const RoofPalette = ["#4CA45A", "#A8683C", "#E08A3A", "#8E5CC0", "#5A8AA8", "#B8506E"];
function HouseRoofColour(rows, col, r) { let c0 = col, r0 = r; while (At(rows, c0 - 1, r) === "R") c0--; while (At(rows, col, r0 - 1) === "R") r0--; return H(RoofPalette[(c0 * 7 + r0 * 13) % RoofPalette.length]); }
function BigRoof(cv, rows, col, r, ox, oy, set, main) {
  const top = !In(At(rows, col, r - 1), set), bottom = !In(At(rows, col, r + 1), set), left = !In(At(rows, col - 1, r), set), right = !In(At(rows, col + 1, r), set);
  const dark = Dk(main, 0.3), light = Lt(main, 0.25), shine = Lt(main, 0.5);
  cv.Rect(ox, oy, ox + 15, oy + 15, main);
  for (let band = 0; band < 4; band++) { const y = oy + band * 4; cv.Rect(ox, y, ox + 15, y, dark); cv.Rect(ox, y + 3, ox + 15, y + 3, light); const off = ((band + r) % 2) * 2; for (let x = off; x < 16; x += 4) cv.Set(ox + x, y + 1, dark); }
  if (top) { cv.Rect(ox, oy + 12, ox + 15, oy + 14, shine); cv.Rect(ox, oy + 13, ox + 15, oy + 13, Lt(main, 0.65)); cv.Rect(ox, oy + 15, ox + 15, oy + 15, Ink); }
  if (bottom) { cv.Rect(ox, oy, ox + 15, oy + 2, dark); cv.Rect(ox, oy, ox + 15, oy, Ink); cv.Rect(ox, oy + 3, ox + 15, oy + 3, main); }
  if (left) { cv.Rect(ox, oy, ox, oy + 15, Ink); cv.Rect(ox + 1, oy + 1, ox + 1, oy + 14, light); }
  if (right) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 14, oy + 1, ox + 14, oy + 14, dark); }
}
function BuildingWall(cv, rows, col, r, ox, oy, set, plaster, trim) {
  const left = !In(At(rows, col - 1, r), set), right = !In(At(rows, col + 1, r), set);
  cv.Rect(ox, oy, ox + 15, oy + 15, plaster); cv.Rect(ox, oy + 13, ox + 15, oy + 15, Dk(plaster, 0.18));
  if (toColor32(trim).a > 0) cv.Rect(ox, oy + 11, ox + 15, oy + 12, trim);
  cv.Rect(ox, oy, ox + 15, oy + 2, H("#A89A86")); cv.Rect(ox, oy + 2, ox + 15, oy + 2, H("#C8BCA8"));
  for (let x = (col % 2) * 3; x < 16; x += 6) cv.Set(ox + x, oy + 1, H("#7E7262"));
  cv.Rect(ox, oy, ox + 15, oy, Ink);
  if (left) cv.Rect(ox, oy, ox, oy + 15, Ink);
  if (right) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 14, oy + 3, ox + 14, oy + 12, Dk(plaster, 0.1)); }
}
function TimberPosts(cv, rows, col, r, ox, oy) {
  const beam = H("#8A5E3A"), left = !In(At(rows, col - 1, r), "WD"), right = !In(At(rows, col + 1, r), "WD");
  if (left) cv.Rect(ox + 1, oy + 3, ox + 2, oy + 12, beam);
  if (right) cv.Rect(ox + 13, oy + 3, ox + 14, oy + 12, beam);
  cv.Rect(ox, oy + 12, ox + 15, oy + 12, beam);
}
function WallWindow(cv, ox, oy, wide) {
  const x0 = wide ? 2 : 4, x1 = wide ? 13 : 11, mid = T((x0 + x1) / 2);
  cv.Rect(ox + x0 - 1, oy + 4, ox + x1 + 1, oy + 11, Ink); cv.Rect(ox + x0, oy + 5, ox + x1, oy + 10, H("#7EC0F2")); cv.Rect(ox + x0, oy + 5, ox + x1, oy + 6, H("#5A9AD8"));
  cv.Line(ox + x0 + 1, oy + 8, ox + x0 + 3, oy + 10, H("#E8F6FF")); cv.Set(ox + x0 + 1, oy + 9, H("#FFFFFF"));
  cv.Rect(ox + mid, oy + 5, ox + mid, oy + 10, H("#F2F2F2")); cv.Rect(ox + x0 - 1, oy + 3, ox + x1 + 1, oy + 3, H("#B8AC96"));
}
function HouseDoor(cv, ox, oy) {
  cv.Rect(ox + 3, oy, ox + 12, oy + 12, Ink); cv.Rect(ox + 4, oy + 1, ox + 11, oy + 11, H("#9A6234")); cv.Rect(ox + 5, oy + 6, ox + 10, oy + 10, H("#B27844"));
  cv.Rect(ox + 5, oy + 2, ox + 10, oy + 4, H("#B27844")); cv.Rect(ox + 4, oy + 11, ox + 11, oy + 11, H("#6E4222")); cv.Set(ox + 10, oy + 6, H("#FFD54F")); cv.Rect(ox + 3, oy, ox + 12, oy, H("#8A8A8A"));
}
function CenterCross(cv, ox, oy) { cv.Ellipse(ox + 8, oy + 8, 6.6, 6.6, Ink); cv.Ellipse(ox + 8, oy + 8, 5.8, 5.8, H("#FFFFFF")); cv.Rect(ox + 7, oy + 4, ox + 9, oy + 12, H("#E2504A")); cv.Rect(ox + 4, oy + 7, ox + 12, oy + 9, H("#E2504A")); }
function GlassDoor(cv, ox, oy, f) {
  cv.Rect(ox + 2, oy, ox + 13, oy + 11, Ink);
  const open = f === 1 || f === 2 ? 1 : 0;
  cv.Rect(ox + 3, oy + 1, ox + 7 - open, oy + 10, H("#BFE6FF")); cv.Rect(ox + 8 + open, oy + 1, ox + 12, oy + 10, H("#BFE6FF"));
  cv.Line(ox + 4, oy + 7, ox + 5, oy + 9, H("#FFFFFF")); cv.Rect(ox + 2, oy, ox + 13, oy, H("#8A8A8A"));
}
const CenterDoor = GlassDoor, MartDoor = GlassDoor;
function MartSign(cv, ox, oy) {
  cv.Rect(ox + 1, oy + 3, ox + 14, oy + 12, Ink); cv.Rect(ox + 2, oy + 4, ox + 13, oy + 11, H("#FFFFFF"));
  cv.Tri(ox + 8, oy + 5, ox + 4, oy + 8, ox + 12, oy + 8, H("#3F7EDC")); cv.Tri(ox + 4, oy + 8, ox + 12, oy + 8, ox + 8, oy + 11, H("#7AB0F5")); cv.Set(ox + 7, oy + 8, H("#FFFFFF"));
}
function LabSign(cv, ox, oy) {
  cv.Rect(ox + 1, oy + 3, ox + 14, oy + 12, Ink); cv.Rect(ox + 2, oy + 4, ox + 13, oy + 11, H("#FFFFFF")); cv.Rect(ox + 7, oy + 8, ox + 9, oy + 10, H("#90A4AE"));
  cv.Tri(ox + 4, oy + 4, ox + 12, oy + 4, ox + 8, oy + 9, H("#90A4AE")); cv.Tri(ox + 5, oy + 5, ox + 11, oy + 5, ox + 8, oy + 7.5, H("#66BB6A"));
  cv.Set(ox + 10, oy + 10, H("#66BB6A")); cv.Set(ox + 11, oy + 11, H("#A5D6A7"));
}
function GymEmblem(cv, rows, col, r, ox, oy) {
  if (!(At(rows, col - 3, r) === "Y" && At(rows, col + 3, r) === "Y" && At(rows, col - 4, r) !== "Y" && At(rows, col + 4, r) !== "Y" && At(rows, col, r - 1) === "Y" && At(rows, col, r - 2) !== "Y")) return;
  cv.Ellipse(ox + 8, oy + 8, 7.4, 7.4, Ink); cv.Ellipse(ox + 8, oy + 8, 6.5, 6.5, H("#FFD54F")); cv.Ellipse(ox + 8, oy + 8, 4.6, 4.6, H("#E53935")); cv.Tri(ox + 8, oy + 13, ox + 4, oy + 5, ox + 12, oy + 5, H("#FFD54F"));
}
function GymPanel(cv, ox, oy) { cv.Rect(ox + 5, oy + 4, ox + 10, oy + 10, Ink); cv.Rect(ox + 6, oy + 5, ox + 9, oy + 9, H("#7A68A6")); cv.Set(ox + 6, oy + 9, H("#B4A6DA")); }
function GymDoor(cv, ox, oy) { cv.Rect(ox + 2, oy, ox + 13, oy + 11, Ink); cv.Rect(ox + 3, oy + 1, ox + 12, oy + 10, H("#8E80B8")); cv.Rect(ox + 7, oy + 1, ox + 8, oy + 10, H("#4E4270")); cv.Rect(ox + 2, oy, ox + 13, oy, H("#8A8A8A")); }

// ---------------- interiors ----------------
function Floor(cv, ox, oy, col, r) {
  if (th.Wood) {
    cv.Rect(ox, oy, ox + 15, oy + 15, th.Floor);
    for (let p = 0; p < 4; p++) { const y = oy + p * 4; cv.Rect(ox, y, ox + 15, y, th.FloorLine); cv.Rect(ox, y + 3, ox + 15, y + 3, Lt(th.Floor, 0.12)); const j = ((col * 3 + p * 5 + r * 2) % 4) * 4 + 1; cv.Rect(ox + j, y, ox + j, y + 3, th.FloorLine); }
    return;
  }
  cv.Rect(ox, oy, ox + 15, oy + 15, th.Floor); cv.Rect(ox, oy, ox + 15, oy, th.FloorLine); cv.Rect(ox, oy, ox, oy + 15, th.FloorLine);
  if ((col + r) % 2 === 0) cv.Rect(ox + 6, oy + 6, ox + 9, oy + 9, th.FloorLine);
}
function InWall(cv, rows, col, r, ox, oy) {
  const face = r + 1 < rows.length && !In(At(rows, col, r + 1), "wObKzh");
  if (th.Wood) {
    if (!face) { cv.Rect(ox, oy, ox + 15, oy + 15, H("#6E4A30")); cv.Rect(ox, oy + 1, ox + 15, oy + 14, H("#8A5E3E")); for (let y = 3; y < 16; y += 5) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#7A5236")); return; }
    cv.Rect(ox, oy, ox + 15, oy + 15, th.WallC);
    for (let x = (col % 2) * 2; x < 16; x += 4) cv.Rect(ox + x, oy + 3, ox + x, oy + 13, Dk(th.WallC, 0.07));
    cv.Rect(ox, oy + 14, ox + 15, oy + 15, H("#8A5E3E")); cv.Rect(ox, oy, ox + 15, oy + 2, H("#A06E46")); cv.Rect(ox, oy + 2, ox + 15, oy + 2, H("#C89060"));
    return;
  }
  cv.Rect(ox, oy, ox + 15, oy + 15, th.WallC);
  cv.Rect(ox, oy + 14, ox + 15, oy + 15, Mix(th.WallC, Color.white, 0.25));
  if (face) cv.Rect(ox, oy, ox + 15, oy + 1, Dk(th.WallC, 0.25));
  if (face && th.Mart) { cv.Rect(ox, oy + 2, ox + 15, oy + 8, H("#F4F8FC")); cv.Rect(ox, oy + 8, ox + 15, oy + 9, H("#3F7EDC")); }
  if (face && th.WallC.eq(H("#F2D4D2"))) { cv.Rect(ox, oy + 2, ox + 15, oy + 8, H("#FBF4EE")); cv.Rect(ox, oy + 8, ox + 15, oy + 9, H("#E2504A")); }
  if (face && (th.WallC.eq(H("#150D26")) || th.WallC.eq(H("#2A2338"))) && col % 4 === 1) {
    cv.Rect(ox + 3, oy + 2, ox + 12, oy + 13, Ink); cv.Rect(ox + 4, oy + 3, ox + 11, oy + 13, H("#3D2E6B"));
    cv.Tri(ox + 4, oy + 3, ox + 7.5, oy + 3, ox + 4, oy + 1, H("#3D2E6B")); cv.Tri(ox + 11, oy + 3, ox + 7.5, oy + 3, ox + 11, oy + 1, H("#3D2E6B"));
    cv.Ellipse(ox + 7.5, oy + 8.5, 3.4, 3.4, H("#E6DDF5")); cv.Ellipse(ox + 9, oy + 9.4, 3, 3, H("#3D2E6B")); cv.Rect(ox + 3, oy + 13, ox + 12, oy + 13, H("#B39DDB"));
  }
}
function InWindow(cv, ox, oy) {
  cv.Rect(ox + 2, oy + 4, ox + 13, oy + 13, Ink); cv.Rect(ox + 3, oy + 5, ox + 12, oy + 12, H("#9AD4FA")); cv.Rect(ox + 3, oy + 5, ox + 12, oy + 7, H("#B8E6A0"));
  cv.Line(ox + 4, oy + 9, ox + 6, oy + 11, H("#FFFFFF")); cv.Rect(ox + 2, oy + 10, ox + 4, oy + 13, H("#E88A9A")); cv.Rect(ox + 11, oy + 10, ox + 13, oy + 13, H("#E88A9A")); cv.Rect(ox + 1, oy + 3, ox + 14, oy + 3, H("#A06E46"));
}
function Bookshelf(cv, ox, oy, col) {
  cv.Rect(ox, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 1, oy + 1, ox + 14, oy + 15, H("#8A5A34"));
  const books = [H("#E53935"), H("#1E88E5"), H("#43A047"), H("#FDD835"), H("#8E24AA"), H("#FB8C00")];
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = oy + 2 + shelf * 5;
    cv.Rect(ox + 2, y - 1, ox + 13, y - 1, H("#5E3C22"));
    for (let x = 0; x < 6; x++) { const bc = books[(x + col + shelf) % books.length], top = y + 3 - ((x + col + shelf) % 2); cv.Rect(ox + 2 + x * 2, y, ox + 3 + x * 2, top, bc); cv.Set(ox + 2 + x * 2, top, Lt(bc, 0.35)); }
  }
}
function Counter(cv, ox, oy, col, leftEnd, rightEnd) {
  cv.Rect(ox, oy, ox + 15, oy + 9, Ink); cv.Rect(ox, oy + 1, ox + 15, oy + 6, H("#F4F2EC")); cv.Rect(ox + 7, oy + 1, ox + 8, oy + 6, H("#C8C4BA"));
  cv.Set(ox + 6, oy + 4, H("#8A8A8A")); cv.Set(ox + 9, oy + 4, H("#8A8A8A")); cv.Rect(ox, oy + 7, ox + 15, oy + 9, H("#B8B4AC")); cv.Rect(ox, oy + 9, ox + 15, oy + 9, H("#D8D4CC"));
  if (col % 3 === 0) { cv.Ellipse(ox + 5, oy + 8, 2, 1, Ink); cv.Ellipse(ox + 11, oy + 8, 2, 1, Ink); }
  else if (col % 3 === 1) { cv.Rect(ox + 4, oy + 8, ox + 11, oy + 9, H("#7AA8C8")); cv.Rect(ox + 9, oy + 9, ox + 10, oy + 12, H("#A0A0A0")); }
  if (leftEnd) cv.Rect(ox, oy, ox, oy + 9, Ink);
  if (rightEnd) cv.Rect(ox + 15, oy, ox + 15, oy + 9, Ink);
}
function Machine(cv, ox, oy, f, col) {
  cv.Rect(ox, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 1, oy + 1, ox + 14, oy + 14, H("#B0BEC5")); cv.Rect(ox + 3, oy + 7, ox + 12, oy + 12, H("#263238"));
  cv.Rect(ox + 4, oy + 8, ox + 11, oy + 11, (f + col) % 2 === 0 ? H("#4DD0E1") : H("#80DEEA"));
  cv.Set(ox + 4, oy + 3, H("#E53935")); cv.Set(ox + 7, oy + 3, f % 2 === 0 ? H("#66BB6A") : H("#1B5E20")); cv.Set(ox + 10, oy + 3, H("#FDD835"));
}
function StarterTable(cv, ox, oy, part) {
  cv.Rect(ox, oy + 3, ox + 15, oy + 13, Ink); cv.Rect(ox, oy + 4, ox + 15, oy + 12, H("#B07A44")); cv.Rect(ox, oy + 4, ox + 15, oy + 5, H("#7A5128"));
  if (part === 0) { cv.Rect(ox + 1, oy, ox + 3, oy + 4, Ink); cv.Rect(ox + 2, oy, ox + 2, oy + 3, H("#6B4423")); }
  if (part === 2) { cv.Rect(ox + 12, oy, ox + 14, oy + 4, Ink); cv.Rect(ox + 13, oy, ox + 13, oy + 3, H("#6B4423")); }
  const c = part === 0 ? H("#F07A2A") : part === 1 ? H("#3D8BFF") : H("#4CAF50");
  cv.Ellipse(ox + 8, oy + 9, 4.2, 4.2, Ink); cv.Ellipse(ox + 8, oy + 9, 3.5, 3.5, c); cv.Ellipse(ox + 7, oy + 10, 1.2, 1, H("#FFFFFF")); cv.Rect(ox + 5, oy + 8, ox + 11, oy + 8, H("#D9DEE6"));
}
function Table(cv, ox, oy, leftEnd, rightEnd) {
  cv.Rect(ox, oy + 1, ox + 15, oy + 2, C32(30, 20, 10, 60)); cv.Rect(ox, oy + 4, ox + 15, oy + 14, Ink); cv.Rect(ox, oy + 6, ox + 15, oy + 13, H("#C28A50"));
  cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#DAA468")); cv.Rect(ox, oy + 5, ox + 15, oy + 5, H("#8A5A30"));
  if (leftEnd) { cv.Rect(ox, oy + 4, ox, oy + 14, Ink); cv.Rect(ox + 1, oy, ox + 3, oy + 4, Ink); cv.Rect(ox + 2, oy, ox + 2, oy + 3, H("#8A5A30")); }
  if (rightEnd) { cv.Rect(ox + 15, oy + 4, ox + 15, oy + 14, Ink); cv.Rect(ox + 12, oy, ox + 14, oy + 4, Ink); cv.Rect(ox + 13, oy, ox + 13, oy + 3, H("#8A5A30")); }
  if (leftEnd && !rightEnd) { cv.Ellipse(ox + 10, oy + 10, 2.5, 1.6, H("#FFFFFF")); cv.Ellipse(ox + 10, oy + 10, 1.5, 0.9, H("#E8C8A0")); }
}
function Chair(cv, ox, oy, facingTable) {
  cv.Rect(ox + 4, oy + 1, ox + 11, oy + 1, C32(30, 20, 10, 60)); cv.Rect(ox + 4, oy + 2, ox + 11, oy + 9, Ink); cv.Rect(ox + 5, oy + 5, ox + 10, oy + 8, H("#B07A44"));
  cv.Rect(ox + 5, oy + 3, ox + 5, oy + 4, H("#7A5128")); cv.Rect(ox + 10, oy + 3, ox + 10, oy + 4, H("#7A5128"));
  if (!facingTable) { cv.Rect(ox + 4, oy + 8, ox + 11, oy + 13, Ink); cv.Rect(ox + 5, oy + 9, ox + 10, oy + 12, H("#C28A50")); }
}
function TV(cv, ox, oy, f) {
  cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, C32(30, 20, 10, 60)); cv.Rect(ox + 1, oy + 2, ox + 14, oy + 5, Ink); cv.Rect(ox + 2, oy + 3, ox + 13, oy + 4, H("#8A5A30"));
  cv.Rect(ox + 2, oy + 5, ox + 13, oy + 14, Ink); cv.Rect(ox + 3, oy + 6, ox + 12, oy + 13, H("#505058")); cv.Rect(ox + 4, oy + 7, ox + 11, oy + 12, f % 2 === 0 ? H("#78C0F0") : H("#90D0F8")); cv.Line(ox + 5, oy + 10, ox + 6, oy + 11, H("#FFFFFF"));
}
function HealMachine(cv, ox, oy, f) {
  cv.Rect(ox + 1, oy + 1, ox + 14, oy + 14, Ink); cv.Rect(ox + 2, oy + 2, ox + 13, oy + 13, H("#ECEFF1")); cv.Rect(ox + 2, oy + 2, ox + 13, oy + 3, H("#B0BEC5"));
  cv.Rect(ox + 4, oy + 10, ox + 11, oy + 12, H("#263238")); cv.Rect(ox + 5, oy + 11, ox + 10, oy + 11, f % 2 === 0 ? H("#69F0AE") : H("#B9F6CA"));
  cv.Rect(ox + 3, oy + 4, ox + 12, oy + 8, H("#90A4AE"));
  for (let i = 0; i < 6; i++) cv.Ellipse(ox + 4.5 + (i % 3) * 3.5, oy + 5.2 + T(i / 3) * 2.2, 1.2, 0.9, H("#546E7A"));
  cv.Set(ox + 12, oy + 12, H("#E53935"));
}
function FrontDesk(cv, ox, oy, leftEnd, rightEnd) {
  cv.Rect(ox, oy + 1, ox + 15, oy + 15, Ink); cv.Rect(ox, oy + 2, ox + 15, oy + 9, th.Mart ? H("#3F7EDC") : H("#E2504A")); cv.Rect(ox, oy + 5, ox + 15, oy + 6, H("#FFFFFF")); cv.Rect(ox, oy + 2, ox + 15, oy + 2, th.Mart ? H("#2C5AA8") : H("#B23A35"));
  cv.Rect(ox, oy + 10, ox + 15, oy + 14, H("#FBF7F2")); cv.Rect(ox, oy + 10, ox + 15, oy + 10, H("#D9CFC6")); cv.Ellipse(ox + 8, oy + 12, 3, 1, C32(0, 0, 0, 20));
  if (leftEnd) cv.Rect(ox, oy + 1, ox, oy + 15, Ink);
  if (rightEnd) cv.Rect(ox + 15, oy + 1, ox + 15, oy + 15, Ink);
}
// a standing Mart shelf, stocked with little boxes and bottles
const ShelfGoods = ["#E53935", "#1E88E5", "#43A047", "#FDD835", "#8E24AA", "#FB8C00", "#00ACC1", "#F06292"];
function Shelf(cv, ox, oy, col, r) {
  cv.Rect(ox + 1, oy, ox + 14, oy + 1, C32(0, 0, 0, 60)); cv.Rect(ox, oy + 1, ox + 15, oy + 15, Ink); cv.Rect(ox + 1, oy + 2, ox + 14, oy + 14, H("#B0BEC5"));
  for (let shelf = 0; shelf < 2; shelf++) {
    const y = oy + 3 + shelf * 6;
    cv.Rect(ox + 1, y, ox + 14, y, H("#78909C"));
    for (let k = 0; k < 4; k++) {
      const c = H(ShelfGoods[(col * 3 + r * 5 + shelf * 2 + k) % ShelfGoods.length]), x = ox + 2 + k * 3, top = y + 4 - ((col + k + shelf) % 2);
      cv.Rect(x, y + 1, x + 1, top, c); cv.Set(x, top, Mix(c, Color.white, 0.4));
    }
  }
  cv.Rect(ox + 1, oy + 14, ox + 14, oy + 14, H("#CFD8DC"));
}
function PCTerminal(cv, ox, oy, f) {
  cv.Ellipse(ox + 8, oy + 1.5, 5.5, 1.3, C32(30, 20, 10, 60)); cv.Rect(ox + 2, oy + 1, ox + 13, oy + 14, Ink); cv.Rect(ox + 3, oy + 2, ox + 12, oy + 13, H("#CFD8DC"));
  cv.Rect(ox + 4, oy + 7, ox + 11, oy + 12, H("#1A237E")); cv.Rect(ox + 5, oy + 8, ox + 10, oy + 11, f % 2 === 0 ? H("#42A5F5") : H("#64B5F6")); cv.Rect(ox + 5, oy + 10, ox + 8, oy + 10, H("#E3F2FD"));
  cv.Rect(ox + 4, oy + 3, ox + 11, oy + 5, H("#90A4AE")); for (let x = 5; x < 11; x += 2) cv.Set(ox + x, oy + 4, H("#ECEFF1"));
}
function Bench(cv, ox, oy, leftEnd, rightEnd) {
  cv.Ellipse(ox + 8, oy + 2, 8, 1.4, C32(30, 20, 10, 50)); cv.Rect(ox, oy + 3, ox + 15, oy + 11, Ink); cv.Rect(ox, oy + 7, ox + 15, oy + 10, H("#E57373")); cv.Rect(ox, oy + 10, ox + 15, oy + 10, H("#EF9A9A")); cv.Rect(ox, oy + 4, ox + 15, oy + 6, H("#A1663E"));
  if (leftEnd) { cv.Rect(ox, oy + 3, ox + 1, oy + 12, Ink); cv.Rect(ox + 2, oy + 1, ox + 3, oy + 3, Ink); }
  if (rightEnd) { cv.Rect(ox + 14, oy + 3, ox + 15, oy + 12, Ink); cv.Rect(ox + 12, oy + 1, ox + 13, oy + 3, Ink); }
}
function Plant(cv, ox, oy) {
  cv.Ellipse(ox + 8, oy + 1.5, 4.5, 1.2, C32(30, 20, 10, 70)); cv.Rect(ox + 4, oy + 1, ox + 11, oy + 6, Ink); cv.Rect(ox + 5, oy + 2, ox + 10, oy + 5, H("#C8643A")); cv.Rect(ox + 5, oy + 5, ox + 10, oy + 5, H("#E08A5A"));
  cv.Ellipse(ox + 8, oy + 10, 6, 5, Ink); cv.Ellipse(ox + 8, oy + 10, 5, 4.2, H("#3E8E44")); cv.Ellipse(ox + 6, oy + 11.5, 2.4, 2, H("#62B456")); cv.Ellipse(ox + 10.5, oy + 10, 2, 1.6, H("#62B456")); cv.Set(ox + 6, oy + 12, H("#A2DE84"));
}
function Bed(cv, ox, oy, head, col) {
  const bk = ((col % 3) + 3) % 3, blanket = bk === 0 ? H("#E06A7A") : bk === 1 ? H("#6A9AE0") : H("#7AC46A");
  if (head) {
    cv.Rect(ox + 1, oy, ox + 14, oy + 15, Ink); cv.Rect(ox + 2, oy + 12, ox + 13, oy + 14, H("#9A6234")); cv.Rect(ox + 2, oy, ox + 13, oy + 11, H("#FFFFFF"));
    cv.Rect(ox + 4, oy + 6, ox + 11, oy + 10, H("#F4F0E8")); cv.Rect(ox + 4, oy + 6, ox + 11, oy + 6, H("#D8D0C4")); cv.Rect(ox + 2, oy, ox + 13, oy + 3, blanket); cv.Rect(ox + 2, oy + 3, ox + 13, oy + 3, Lt(blanket, 0.4));
  } else {
    cv.Rect(ox + 1, oy + 1, ox + 14, oy + 15, Ink); cv.Rect(ox + 2, oy + 2, ox + 13, oy + 15, blanket); cv.Rect(ox + 2, oy + 2, ox + 13, oy + 3, Dk(blanket, 0.25));
    cv.Line(ox + 4, oy + 12, ox + 7, oy + 9, Dk(blanket, 0.15)); cv.Rect(ox + 1, oy, ox + 14, oy, C32(30, 20, 10, 60));
  }
}
function Rug(cv, ox, oy, up, down, left, right) {
  const body = H("#C85050"), border = H("#F0C860"), dark = H("#A03C3C");
  cv.Rect(ox, oy, ox + 15, oy + 15, body);
  for (let y = 2; y < 16; y += 4) for (let x = (T(y / 4) % 2) * 2; x < 16; x += 4) cv.Set(ox + x, oy + y, dark);
  if (up) { cv.Rect(ox, oy + 13, ox + 15, oy + 14, border); cv.Rect(ox, oy + 15, ox + 15, oy + 15, dark); }
  if (down) { cv.Rect(ox, oy + 1, ox + 15, oy + 2, border); cv.Rect(ox, oy, ox + 15, oy, dark); }
  if (left) { cv.Rect(ox + 1, oy, ox + 2, oy + 15, border); cv.Rect(ox, oy, ox, oy + 15, dark); }
  if (right) { cv.Rect(ox + 13, oy, ox + 14, oy + 15, border); cv.Rect(ox + 15, oy, ox + 15, oy + 15, dark); }
}
function Statue(cv, ox, oy) {
  cv.Rect(ox + 2, oy, ox + 13, oy + 5, Ink); cv.Rect(ox + 3, oy + 1, ox + 12, oy + 4, H("#8A8A8A")); cv.Ellipse(ox + 8, oy + 9, 4.8, 5.6, Ink); cv.Ellipse(ox + 8, oy + 9, 4, 4.8, H("#B8B8B8"));
  cv.Ellipse(ox + 8, oy + 14, 3.4, 2.4, Ink); cv.Ellipse(ox + 8, oy + 14, 2.6, 1.8, H("#C8C8C8")); cv.Set(ox + 7, oy + 10, H("#555555")); cv.Set(ox + 9, oy + 10, H("#555555")); cv.Set(ox + 6, oy + 11, H("#E8E8E8"));
}
function Stairs(cv, ox, oy) {
  cv.Rect(ox + 1, oy, ox + 14, oy + 15, Ink);
  for (let st = 0; st < 5; st++) { const y = oy + 1 + st * 3; cv.Rect(ox + 2, y, ox + 13, y + 1, Lt(th.Floor, 0.08 * (4 - st))); cv.Rect(ox + 2, y + 2, ox + 13, y + 2, Dk(th.Floor, 0.3)); }
  cv.Rect(ox + 1, oy, ox + 1, oy + 15, H("#8A8A9A")); cv.Rect(ox + 14, oy, ox + 14, oy + 15, H("#8A8A9A"));
}
function Crate(cv, ox, oy) {
  cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, C32(0, 0, 0, 70)); cv.Rect(ox + 1, oy + 2, ox + 14, oy + 14, Ink); cv.Rect(ox + 2, oy + 3, ox + 13, oy + 13, H("#A87A48"));
  cv.Rect(ox + 2, oy + 3, ox + 13, oy + 4, H("#8A5E34")); cv.Rect(ox + 2, oy + 12, ox + 13, oy + 13, H("#C49460"));
  cv.Line(ox + 3, oy + 4, ox + 12, oy + 12, H("#7A5028")); cv.Line(ox + 3, oy + 12, ox + 12, oy + 4, H("#7A5028")); cv.Rect(ox + 6, oy + 7, ox + 9, oy + 9, H("#5E35B1")); cv.Set(ox + 7, oy + 8, H("#D1C4E9"));
}
function Cage(cv, ox, oy, col, f) {
  cv.Rect(ox + 1, oy, ox + 14, oy + 13, Ink); cv.Rect(ox + 2, oy + 1, ox + 13, oy + 12, H("#1E1A2A"));
  const blink = (f + col) % 4 === 0 ? 0 : 1;
  cv.Ellipse(ox + 8, oy + 5, 3.5, 3, H("#3949AB"));
  if (blink === 1) { cv.Set(ox + 7, oy + 6, H("#FFFFFF")); cv.Set(ox + 9, oy + 6, H("#FFFFFF")); }
  for (let x = 3; x < 14; x += 3) cv.Rect(ox + x, oy + 1, ox + x, oy + 12, H("#9E9EAE"));
  cv.Rect(ox + 2, oy + 12, ox + 13, oy + 12, H("#9E9EAE")); cv.Rect(ox + 2, oy + 1, ox + 13, oy + 1, H("#9E9EAE"));
}
function Mat(cv, ox, oy) { cv.Rect(ox + 1, oy + 1, ox + 14, oy + 11, Ink); cv.Rect(ox + 2, oy + 2, ox + 13, oy + 10, H("#B23434")); cv.Rect(ox + 4, oy + 4, ox + 11, oy + 8, H("#D64545")); for (let x = 3; x < 13; x += 2) cv.Set(ox + x, oy + 3, H("#E87070")); }

// ---------------- people (16 x 22, big head) ----------------
// facing: 0 down, 1 up, 2 side (flip for left). frame: 0 stand, 1 & 2 walking steps.
SpriteFactory.Person = function (facing, frame, cap, shirt, hair, hasCap, longHair = false) {
  const PersonH = 22;
  let cv = new Canvas(16, PersonH);
  const skin = H("#F6CCA0"), skinD = H("#E0A878"), pants = H("#3A4A7A"), pantsD = H("#2A3458"), shoe = H("#4A3428");
  const capC = toColor32(cap), capD = Mix(cap, Color.black, 0.3), capL = Mix(cap, Color.white, 0.3);
  const shirtC = toColor32(shirt), shirtD = Mix(shirt, Color.black, 0.25), shirtL = Mix(shirt, Color.white, 0.25);
  const hairC = toColor32(hair), hairD = Mix(hair, Color.black, 0.3);
  const side = facing === 2;
  if (side) {
    if (frame === 0) { cv.Rect(6, 1, 9, 4, pants); cv.Rect(7, 1, 7, 4, pantsD); cv.Rect(6, 0, 10, 1, shoe); }
    else {
      const nearC = frame === 1 ? pants : pantsD, farC = frame === 1 ? pantsD : pants;
      cv.Rect(4, 1, 5, 2, farC); cv.Rect(5, 3, 6, 4, farC); cv.Rect(3, 0, 5, 1, shoe);
      cv.Rect(10, 1, 11, 2, nearC); cv.Rect(9, 3, 10, 4, nearC); cv.Rect(10, 0, 12, 1, shoe);
      cv.Rect(7, 4, 8, 4, pantsD);
    }
  } else {
    if (frame === 0) { cv.Rect(5, 1, 7, 4, pants); cv.Rect(5, 0, 7, 1, shoe); cv.Rect(9, 1, 11, 4, pants); cv.Rect(9, 0, 11, 1, shoe); }
    else {
      const leftLifted = frame === 1, lx = leftLifted ? 5 : 9, px = leftLifted ? 9 : 5;
      cv.Rect(px, 1, px + 2, 4, pants); cv.Rect(px + (leftLifted ? 0 : -1), 0, px + (leftLifted ? 3 : 2), 1, shoe);
      cv.Rect(lx + (leftLifted ? 1 : 0), 3, lx + (leftLifted ? 2 : 1), 4, pantsD); cv.Rect(lx + (leftLifted ? 1 : 0), 2, lx + (leftLifted ? 2 : 1), 2, shoe);
    }
    cv.Rect(7, 3, 9, 4, pantsD);
  }
  const leg = cv;
  cv = new Canvas(16, PersonH);
  cv.Rect(4, 5, 11, 10, shirtC); cv.Rect(4, 5, 11, 5, shirtD); cv.Rect(5, 9, 10, 10, shirtL);
  if (!side) { const aA = frame === 1 ? 2 : frame === 2 ? -2 : 0; cv.Rect(3, 6 + aA, 3, 9 + aA, shirtD); cv.Set(3, 5 + aA, skin); cv.Rect(12, 6 - aA, 12, 9 - aA, shirtD); cv.Set(12, 5 - aA, skin); }
  else { const aA = frame === 1 ? -1 : frame === 2 ? 1 : 0; cv.Rect(8 + aA, 6, 9 + aA, 9, shirtD); cv.Set(8 + aA, 5, skin); }
  if (side) { cv.Ellipse(7.8, 15.3, 6.1, 5.7, skin); cv.Ellipse(11.6, 13.6, 2.6, 2.2, skin); } else cv.Ellipse(8, 15.5, 6.4, 5.6, skin);
  if (!side) cv.EllipseIf(8, 11.2, 4.6, 1.3, skinD, skin); else cv.EllipseIf(9.6, 10.9, 2.6, 0.9, skinD, skin);
  if (facing === 1) {
    cv.Ellipse(8, 15.5, 6.4, 5.6, hairC); cv.Ellipse(8, 13, 5, 2.2, hairD);
    if (hasCap) { cv.Ellipse(8, 17.5, 6.4, 3.6, capC); cv.Rect(3, 16, 12, 16, capD); cv.Ellipse(8, 19, 2.4, 1.2, capL); }
  } else if (!side) {
    if (hasCap) { cv.Ellipse(8, 18, 6.6, 3.8, capC); cv.Rect(2, 15, 13, 16, capD); cv.Rect(3, 16, 12, 16, capC); cv.Ellipse(8, 19.5, 2.2, 1.1, capL); cv.Rect(2, 13, 3, 15, hairC); cv.Rect(12, 13, 13, 15, hairC); }
    else { cv.Ellipse(8, 18, 6.6, 3.8, hairC); cv.Rect(2, 12, 3, 17, hairC); cv.Rect(12, 12, 13, 17, hairC); cv.Rect(4, 15, 6, 16, hairC); cv.Rect(9, 15, 11, 16, hairC); cv.Ellipse(6, 19.5, 2, 0.9, Mix(hair, Color.white, 0.35)); }
    cv.Rect(5, 12, 5, 14, Ink); cv.Rect(10, 12, 10, 14, Ink); cv.Set(5, 14, H("#FFFFFF")); cv.Set(10, 14, H("#FFFFFF")); cv.Set(4, 12, H("#F2A0A0")); cv.Set(11, 12, H("#F2A0A0"));
  } else {
    cv.EllipseIf(4.6, 16.2, 4.4, 5.2, hairC, skin); cv.EllipseIf(3.6, 14.2, 2.6, 2.6, hairD, hairC);
    cv.Set(7, 13, skinD); cv.Set(7, 14, skinD); cv.Set(8, 14, skin);
    if (hasCap) { cv.Ellipse(7.4, 18.6, 6.2, 3.4, capC); cv.Ellipse(6.6, 20, 2, 0.8, capL); cv.Ellipse(12.6, 16.3, 2.4, 0.95, capD); cv.Rect(3, 16, 9, 16, capD); }
    else { cv.Ellipse(7.4, 18, 6.2, 3.8, hairC); cv.Ellipse(11.3, 16.2, 2, 1.2, hairC); cv.Ellipse(6.4, 19.5, 2, 0.9, Mix(hair, Color.white, 0.35)); }
    cv.Rect(11, 13, 11, 14, Ink); cv.Set(11, 15, Ink); cv.Set(11, 14, H("#FFFFFF")); cv.Set(12, 12, H("#F2A0A0")); cv.Set(13, 12, H("#F2A0A0"));
  }
  if (longHair) {   // hair down to the shoulders
    if (facing === 1) cv.Rect(3, 8, 12, 11, hairC);
    else if (!side) { cv.Rect(2, 8, 3, 14, hairC); cv.Rect(12, 8, 13, 14, hairC); }
    else cv.Rect(2, 8, 5, 14, hairC);
  }
  const bob = frame === 0 ? 0 : -1;
  for (let y = 0; y < PersonH; y++) for (let x = 0; x < 16; x++) { const c = cv.Get(x, y); if (c.a > 0 && y + bob >= 0) leg.Set(x, y + bob, c); }
  cv = leg;
  cv.Outline(Ink);
  for (let x = 3; x <= 12; x++) if (cv.Get(x, 0).a === 0) cv.Set(x, 0, C32(0, 0, 0, 70));
  return cv.ToTexture();
};

export { SpriteFactory };
