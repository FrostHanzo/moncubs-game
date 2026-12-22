// Port of GameManager.Opening.cs: the Gen 4-style opening and the "MonCubs Amethyst" title.
import { Mathf, Time, Color, Rect, GUI, GUIStyle, TextAnchor, FontStyle, Keyboard, Mouse, AudioState } from "./engine.js";
import { Dex } from "./GameData.js";
import { World } from "./WorldData.js";
import { SpriteFactory } from "./SpriteFactory.Overworld.js";
import { GameManager, Mode } from "./GameManager.js";

const TitleLegend = 310;   // Lumivale
const ShotMap = ["town1", "route2", "town6"], ShotFocus = [[0.5, 0.45], [0.5, 0.5], [0.5, 0.78]], ShotMon = [5, 0, 1];
const TPresents = 2.6, TShot = 3.8, TCutStart = TPresents + 3 * TShot, TCut = 1.2, TReveal = TCutStart + 3 * TCut, TEnd = TReveal + 2.0;
const AmethystDeep = new Color(0.2, 0.08, 0.36, 1), Amethyst = new Color(0.62, 0.4, 0.95, 1), AmethystLight = new Color(0.86, 0.74, 1, 1);
const Lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);
const lerpColor = (a, b, t) => new Color(Lerp(a.r, b.r, t), Lerp(a.g, b.g, t), Lerp(a.b, b.b, t), Lerp(a.a, b.a, t));
const Flash = (t, at, len) => Mathf.Clamp01(1 - Math.abs(t - at) / len);

function AnyPress(kb) {
  return Mouse.current.leftButton.wasPressedThisFrame ||
    (kb && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame));
}

Object.assign(GameManager.prototype, {
  StartOpening() {
    this.openT = 0; this.titlePressed = false;
    this.EnsureTitleArt();
    this.shotTex = [null, null, null];
    this.openSound = AudioState.unlocked;
    this.mode = Mode.Opening;
  },

  EnsureTitleArt() {
    if (!this.spotTex) this.spotTex = SpriteFactory.Spotlight();
    if (!this.legendSil) this.legendSil = SpriteFactory.Silhouette(this.Front(TitleLegend), new Color(0.06, 0.03, 0.12, 1), AmethystLight);
    if (!this.gemTex) this.gemTex = SpriteFactory.Gem();
  },

  UpdateOpening(kb) {
    this.openT += Time.deltaTime;
    for (let i = 0; i < this.shotTex.length; i++)
      if (!this.shotTex[i] && World.Maps.has(ShotMap[i])) { const m = World.Maps.get(ShotMap[i]); this.shotTex[i] = SpriteFactory.BuildMap(m.rows, 0, m.theme); break; }
    if (this.openT > 0.2 && AnyPress(kb)) {
      // in a browser the first click only turns the sound on, so start the opening again with music
      if (!this.openSound) { this.openSound = true; this.openT = 0; this.curTrack = ""; return; }   // and the music starts again from the top
      this.EndOpening(); return;
    }
    if (AudioState.unlocked) this.openSound = true;
    if (this.openT >= TEnd) this.EndOpening();
  },

  EndOpening() { this.mode = Mode.Title; this.titlePressed = false; this.shotTex = null; },

  UpdateTitle(kb) { if (!this.titlePressed && AnyPress(kb)) { this.titlePressed = true; this.Sfx("click"); } },

  DrawOpening(vw) {
    const t = this.openT;
    this.Fill(new Rect(0, 0, vw, 540), Color.black);
    if (t < TPresents) {
      const a = Mathf.Clamp01(t / 0.6) * Mathf.Clamp01((TPresents - 0.3 - t) / 0.6), old = GUI.color;
      GUI.color = new Color(1, 1, 1, a);
      GUI.Label(new Rect(0, 230, vw, 40), "<size=26><b>FrostHanzo</b></size>", this.labelCenter);
      GUI.Label(new Rect(0, 270, vw, 30), "<size=16><color=#D0C4FF>presents</color></size>", this.labelCenter);
      GUI.color = old;
    } else if (t < TCutStart) this.DrawShot(vw, Math.min(2, Math.floor((t - TPresents) / TShot)), (t - TPresents) % TShot);
    else if (t < TReveal) this.DrawCutIn(vw, Math.min(2, Math.floor((t - TCutStart) / TCut)), (t - TCutStart) % TCut);
    else this.DrawReveal(vw, t - TReveal);
    let f = 0;
    for (let i = 1; i <= 3; i++) f = Math.max(f, Flash(t, TPresents + i * TShot, 0.18), Flash(t, TCutStart + i * TCut, 0.12));
    if (f > 0) this.Fill(new Rect(0, 0, vw, 540), new Color(1, 1, 1, f));
    const hint = this.openSound ? "Press any key to skip" : "Click for sound";
    GUI.Label(new Rect(0, 518, vw - 12, 20), "<size=12><color=#FFFFFF88>" + hint + "</color></size>", GUIStyle.from(this.small, { alignment: TextAnchor.MiddleRight }));
  },

  DrawShot(vw, i, u) {
    const tex = this.shotTex ? this.shotTex[i] : null;
    if (tex) {
      const S = 3, k = u / TShot;
      let fx = ShotFocus[i][0] * tex.width + Lerp(-90, 90, k) * (i === 1 ? -1 : 1);
      let fy = ShotFocus[i][1] * tex.height + Lerp(12, -12, k);
      fx = Mathf.Clamp(fx, vw / 2 / S, tex.width - vw / 2 / S); fy = Mathf.Clamp(fy, 270 / S, tex.height - 270 / S);
      GUI.DrawTexture(new Rect(vw / 2 - fx * S, 270 - fy * S, tex.width * S, tex.height * S), tex);
    }
    const mx = Lerp(vw + 80, -80, Mathf.Clamp01((u - 0.4) / 3.0)), hop = Math.abs(Math.sin(u * 9)) * 26;
    GUI.DrawTexture(new Rect(mx - 60, 330 - hop - 60, 120, 120), this.Front(ShotMon[i]));
    this.Fill(new Rect(0, 0, vw, 62), Color.black); this.Fill(new Rect(0, 478, vw, 62), Color.black);
    const fadeIn = 1 - Mathf.Clamp01(u / 0.4);
    if (i === 0 && fadeIn > 0) this.Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, fadeIn));
  },

  DrawCutIn(vw, i, u) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.03, 0.08, 1));
    const col = Dex.TypeColor(Dex.Species[i].Type);
    const bandH = 220 * smooth(Mathf.Clamp01(u / 0.12)), band = new Rect(0, 270 - bandH / 2, vw, bandH);
    this.Fill(band, lerpColor(col, Color.black, 0.35));
    const edge = lerpColor(col, Color.white, 0.5);
    this.Fill(new Rect(0, band.y, vw, 4), edge); this.Fill(new Rect(0, band.yMax - 4, vw, 4), edge);
    for (let s = 0; s < 16; s++) {
      const sy = band.y + 10 + ((s * 53) % Math.max(1, Math.floor(bandH) - 20)), len = 80 + ((s * 37) % 160);
      const sx = vw - ((u * 2200 + s * 311) % (vw + len + 100));
      this.Fill(new Rect(sx, sy, len, 3), new Color(1, 1, 1, 0.55));
    }
    const k = Mathf.Clamp01(u / 0.25), x = Lerp(vw + 200, vw / 2 + 60, 1 - (1 - k) * (1 - k)) - (u - 0.25) * 30;
    GUI.DrawTexture(new Rect(x - 125, 130, 250, 250), this.Front(i));
    GUI.Label(new Rect(60, band.yMax - 58, 400, 50), "<size=34><b><i>" + Dex.Species[i].Name.toUpperCase() + "</i></b></size>", this.label);
  },

  DrawReveal(vw, u) {
    this.DrawAmethystSky(vw, Mathf.Clamp01(u / 1.2));
    this.DrawLegend(vw, Mathf.Clamp01(u / 1.0), Lerp(1.12, 1, smooth(Mathf.Clamp01(u / 1.4))));
    if (u > 1.5) this.Fill(new Rect(0, 0, vw, 540), new Color(1, 1, 1, Mathf.Clamp01((u - 1.5) / 0.5)));
  },

  DrawAmethystSky(vw, a) {
    const top = new Color(0.02, 0.01, 0.06, a), bot = new Color(AmethystDeep.r, AmethystDeep.g, AmethystDeep.b, a);
    for (let i = 0; i < 18; i++) this.Fill(new Rect(0, i * 30, vw, 31), lerpColor(top, bot, i / 17));
    for (let i = 0; i < 34; i++) {
      const x = (i * 97.3) % vw, y = 540 - ((Time.time * (12 + (i % 7) * 4) + i * 61) % 560), tw = 0.3 + 0.3 * Math.sin(Time.time * 3 + i);
      this.Fill(new Rect(x, y, 3, 3), new Color(AmethystLight.r, AmethystLight.g, AmethystLight.b, tw * a));
    }
  },

  DrawLegend(vw, a, scale) {
    const pulse = 0.75 + 0.25 * Math.sin(Time.time * 2), old = GUI.color;
    GUI.color = new Color(Amethyst.r, Amethyst.g, Amethyst.b, 0.55 * a * pulse);
    GUI.DrawTexture(new Rect(vw / 2 - 330, 170, 660, 240), this.spotTex);
    GUI.color = new Color(1, 1, 1, a);
    const s = 330 * scale;
    GUI.DrawTexture(new Rect(vw / 2 - s / 2, 290 - s / 2, s, s), this.legendSil);
    GUI.color = old;
  },

  DrawLogo(vw, y) {
    const word = "MONCUBS";
    for (let dx = -3; dx <= 3; dx += 3) for (let dy = -3; dy <= 3; dy += 3)
      if (dx || dy) GUI.Label(new Rect(dx, y + dy, vw, 80), "<color=#1B0A33>" + word + "</color>", this.title);
    GUI.Label(new Rect(4, y + 6, vw, 80), "<color=#3A1666>" + word + "</color>", this.title);
    GUI.Label(new Rect(0, y, vw, 80), "<color=#FFFFFF>" + word + "</color>", this.title);
    const sub = GUIStyle.from(this.labelCenter, { fontSize: 30, fontStyle: FontStyle.Bold }), ver = "AMETHYST VERSION";
    for (let dx = -2; dx <= 2; dx += 2) for (let dy = -2; dy <= 2; dy += 2)
      if (dx || dy) GUI.Label(new Rect(dx, y + 72 + dy, vw, 40), "<color=#1B0A33>" + ver + "</color>", sub);
    GUI.Label(new Rect(0, y + 72, vw, 40), "<color=#C9A6FF>" + ver + "</color>", sub);
    const gx = vw / 2 + 158, gy = y + 74;
    GUI.DrawTexture(new Rect(gx, gy, 30, 36), this.gemTex); GUI.DrawTexture(new Rect(vw - gx - 30, gy, 30, 36), this.gemTex);
    const tw = (Time.time * 0.7) % 1;
    if (tw < 0.2) { const sx = vw / 2 - 200 + (tw / 0.2) * 400; this.Fill(new Rect(sx - 1, y + 10, 3, 14), Color.white); this.Fill(new Rect(sx - 6, y + 16, 13, 3), Color.white); }
  },
});
