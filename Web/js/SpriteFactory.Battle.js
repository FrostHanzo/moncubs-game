// Port of SpriteFactory.Battle.cs: Gen 4/5-style battle backdrops and platforms.
import { Color, Color32, Mathf } from "./engine.js";
import { SpriteFactory, Canvas, H, Mix } from "./SpriteFactory.js";

function BackPalette(k) {
  switch (k) {
    case "forest": return ["#7FB8C9", "#CFE8C8", "#3F7A4A", "#2E5E3A", "#6FA858", "#64994F"];
    case "beach": return ["#5DB2F0", "#CDEBFF", "#5A9BD8", "#3F7FC4", "#EED9A0", "#E3CB8C"];
    case "sea": return ["#5DB2F0", "#CDEBFF", "#4D8FD0", "#3A78BD", "#4A8ED6", "#3F80C8"];
    case "marsh": return ["#7C9A94", "#C2D2C2", "#56735A", "#3F5A45", "#7E9A63", "#728D58"];
    case "volcanic": return ["#5A1E18", "#E0783A", "#3A2622", "#2A1A18", "#7A5040", "#6C4436"];
    case "mountain": return ["#86BDE8", "#E2F0FA", "#8A8F9A", "#6E727C", "#B29A78", "#A48C6A"];
    case "cave": return ["#2A2026", "#4A3A3A", "#3A2E2E", "#2A2222", "#6E5A48", "#62503F"];
    case "snow": return ["#9CC6E8", "#EEF6FC", "#B8C8DA", "#94A8BE", "#F2F6FA", "#E2EAF2"];
    case "city": return ["#88C4F0", "#E4F2FC", "#9AA4B8", "#7A8498", "#B8B8B8", "#AAAAAA"];
    case "indoor": return ["#E8D6B0", "#E0CCA2", "#C9A878", "#B08C5E", "#B98C5A", "#A97E4E"];
    case "gym": return ["#3A3F5A", "#585E80", "#2C3048", "#22263A", "#8A8FA8", "#7C8198"];
    default: return ["#79C0F2", "#DDF1FF", "#7DBE63", "#5FA34C", "#9ED16E", "#92C463"];
  }
}
const toInt = (v) => (v < 0 ? Math.ceil(v) : Math.floor(v));   // C# (int) cast

SpriteFactory.BackW = 240; SpriteFactory.BackH = 100;
SpriteFactory.BattleBack = function (kind) {
  const p = BackPalette(kind);
  const skyT = H(p[0]), skyB = H(p[1]), far = H(p[2]), near = H(p[3]), gr = H(p[4]), grS = H(p[5]);
  const W = 240, Hh = 100, hz = 52, white = H("#FFFFFF");
  const cv = new Canvas(W, Hh);
  const row = (y, x0, x1, c) => { if (y >= 0 && y < Hh) cv.Rect(Math.max(0, x0), Hh - 1 - y, Math.min(W - 1, x1), Hh - 1 - y, c); };
  const inside = kind === "indoor" || kind === "gym" || kind === "cave";
  for (let y = 0; y < hz; y++) row(y, 0, W - 1, Mix(skyT, skyB, y / hz));
  if (kind === "indoor" || kind === "gym") {
    for (let x = 0; x < W; x += 12) for (let y = 0; y < hz - 6; y++) row(y, x, x + 1, Mix(skyT, Color.black, 0.06));
    row(hz - 6, 0, W - 1, near); row(hz - 5, 0, W - 1, near); row(hz - 4, 0, W - 1, far);
    if (kind === "gym") for (let x = 20; x < W; x += 50) cv.Rect(x, Hh - hz + 8, x + 2, Hh - 8, Mix(far, Color.white, 0.25));
  } else if (kind === "cave") {
    for (let x = 0; x < W; x += 9) { const len = 6 + ((x * 7) % 13); for (let y = 0; y < len; y++) row(y, x + toInt(y / 3), x + 6 - toInt(y / 3), near); }
    for (let x = 0; x < W; x++) { const h = 10 + toInt(6 * Math.sin(x * 0.07) + 4 * Math.sin(x * 0.19 + 2)); for (let y = hz - h; y < hz; y++) row(y, x, x, far); }
  } else {
    if (kind !== "volcanic")
      for (let i = 0; i < 6; i++) {
        const cx = 18 + i * 41 + (i % 2) * 9, cy = Hh - 1 - (8 + ((i * 7) % 18));
        cv.Ellipse(cx, cy, 11, 3.2, new Color32(255, 255, 255, 200)); cv.Ellipse(cx + 6, cy + 2, 7, 3, new Color32(255, 255, 255, 220));
      }
    for (let x = 0; x < W; x++) {
      let h;
      switch (kind) {
        case "forest": h = 16 + toInt(5 * Math.abs(Math.sin(x * 0.21)) + 3 * Math.sin(x * 0.05)); break;
        case "mountain": case "snow": case "volcanic": h = 12 + toInt(14 * Math.abs(Math.sin(x * 0.035 + 0.6)) + 4 * Math.sin(x * 0.11)); break;
        case "city": h = 10 + ((toInt(x / 14) * 37) % 17); break;
        case "sea": case "beach": h = 2; break;
        case "marsh": h = 7 + toInt(3 * Math.sin(x * 0.09)); break;
        default: h = 7 + toInt(4 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.13 + 1)); break;
      }
      for (let y = hz - h; y < hz; y++) row(y, x, x, far);
      if ((kind === "snow" || kind === "mountain") && h > 20) for (let y = hz - h; y < hz - h + 3; y++) row(y, x, x, white);
      if (kind === "volcanic" && h > 22) row(hz - h, x, x, H("#FF8A3D"));
      if (kind === "city" && x % 14 > 3 && x % 14 < 11 && x % 3 === 0) for (let y = hz - h + 3; y < hz - 2; y += 4) row(y, x, x, H("#F5E9A8"));
      const nh = kind === "forest" ? 8 + toInt(3 * Math.abs(Math.sin(x * 0.3 + 1))) : kind === "city" || kind === "sea" || kind === "beach" ? 0 : 3 + toInt(2 * Math.sin(x * 0.08 + 3));
      for (let y = hz - nh; y < hz; y++) row(y, x, x, near);
    }
  }
  for (let y = hz; y < Hh; y++) row(y, 0, W - 1, toInt((y - hz) / 5) % 2 === 1 ? grS : gr);
  if (kind === "sea" || kind === "beach") {
    const top = hz, seaTo = kind === "beach" ? hz + 14 : Hh;
    for (let y = top; y < seaTo; y++) row(y, 0, W - 1, toInt((y - top) / 4) % 2 === 0 ? near : far);
    for (let i = 0; i < 40; i++) { const y = top + 2 + ((i * 7) % Math.max(1, seaTo - top - 3)), x = (i * 53) % W; row(y, x, x + 5, Mix(far, Color.white, 0.55)); }
  }
  if (kind === "marsh") for (let x = 3; x < W; x += 11) for (let y = hz - 6; y < hz + 2; y++) row(y, x, x, H("#5E7A3E"));
  if (inside && kind !== "cave") for (let x = 0; x < W; x += 20) for (let y = hz; y < Hh; y++) row(y, x, x, Mix(gr, Color.black, 0.12));
  return cv.ToTexture();
};

SpriteFactory.BattlePlatform = function (kind) {
  const cv = new Canvas(80, 22);
  const pal = { sea: ["#6FAEEA", "#3A78BD"], beach: ["#F6E4B0", "#C9A86A"], snow: ["#FFFFFF", "#A9BDD2"], volcanic: ["#9A6A50", "#4A2A20"],
    mountain: ["#A89074", "#5E4C3A"], cave: ["#A89074", "#5E4C3A"], city: ["#CFCFCF", "#7E7E7E"], indoor: ["#D4AA74", "#8A6236"],
    gym: ["#B4B9D2", "#5A5F7E"], marsh: ["#93AE70", "#4E6A3C"], forest: ["#86C062", "#3F7A3A"] }[kind] || ["#B6E07E", "#5E9A44"];
  const top = H(pal[0]), rim = H(pal[1]);
  cv.Ellipse(40, 10, 39, 10, rim);
  cv.Ellipse(40, 11.5, 37, 8.5, top);
  cv.Ellipse(34, 13.5, 22, 4.5, Mix(top, Color.white, 0.25));
  if (kind === "sea") { cv.Ellipse(40, 11.5, 28, 6, rim); cv.Ellipse(40, 12, 26, 5, top); }
  return cv.ToTexture();
};

export { SpriteFactory };
