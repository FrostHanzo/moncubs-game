// Port of GameManager.Scene.cs: battle backdrops/platforms, trainers and orb send-outs, day and night, rain, cries.
import { Mathf, Time, Color, Rect, Vector2, GUI } from "./engine.js";
import { World } from "./WorldData.js";
import { SpriteFactory } from "./SpriteFactory.Battle.js";
import "./SpriteFactory.Overworld.js";
import { GameManager, Mode } from "./GameManager.js";

const sceneBackTex = new Map(), scenePlatTex = new Map();

Object.assign(GameManager.prototype, {
  BattleKind() {
    const em = this.encounterMethod || "";
    if (em === "surf" || em.startsWith("rod") || this.save.surfing) return "sea";
    const th = World.Cur.theme || "meadow";
    if (th.startsWith("gym_")) return "gym";
    switch (th) {
      case "house": case "lab": case "center": case "mart": return "indoor";
      case "hideout": case "spire": return "gym";
      case "meadow": case "forest": case "beach": case "marsh": case "volcanic": case "mountain": case "cave": case "snow": case "city": return th;
    }
    return World.Cur.kind === "indoor" ? "indoor" : "meadow";
  },

  Hour() { return this.hourOverride >= 0 ? this.hourOverride : new Date().getHours(); },
  Outdoors() { return !!World.Cur && World.Cur.kind === "outdoor" && World.Cur.theme !== "cave"; },
  DayTint() {
    const h = this.Hour();
    if (h >= 5 && h < 7) return new Color(1, 0.72, 0.45, 0.13);
    if (h >= 17 && h < 19) return new Color(1, 0.5, 0.25, 0.2);
    if (h >= 19 || h < 5) return new Color(0.06, 0.08, 0.28, 0.42);
    return new Color(0, 0, 0, 0);
  },
  TimeName() { const h = this.Hour(); return h >= 5 && h < 7 ? "Morning" : h >= 17 && h < 19 ? "Evening" : h >= 19 || h < 5 ? "Night" : "Day"; },
  CycleTimeForTesting() {
    const seq = [6, 12, 18, 22, -1], i = seq.indexOf(this.hourOverride ?? -1);
    this.hourOverride = seq[(i + 1) % seq.length];
    this.Toast(this.hourOverride < 0 ? "Time of day: real clock (" + this.TimeName() + ")" : "Testing: it's " + this.TimeName().toLowerCase() + " now.");
  },

  DrawWorldAtmosphere(vw) {
    if (!World.Cur || this.mode === Mode.Battle) return;
    if (World.Cur.theme === "marsh" && this.Outdoors()) {
      this.Fill(new Rect(0, 0, vw, 540), new Color(0.1, 0.15, 0.3, 0.14));
      const t = Time.time;
      for (let i = 0; i < 90; i++) {
        const x = ((i * 73.7 + t * 160) % (vw + 60)) - 30, y = ((i * 131.3 + t * 620) % 580) - 30;
        this.Fill(new Rect(x, y, 2, 12), new Color(0.8, 0.88, 1, 0.38));
        this.Fill(new Rect(x - 2, y + 12, 2, 5), new Color(0.8, 0.88, 1, 0.25));
      }
    }
    if (this.Outdoors()) { const c = this.DayTint(); if (c.a > 0) this.Fill(new Rect(0, 0, vw, 540), c); }
  },

  DrawBattleScene(vw, ox) {
    const kind = this.BattleKind();
    if (!sceneBackTex.has(kind)) sceneBackTex.set(kind, SpriteFactory.BattleBack(kind));
    if (!scenePlatTex.has(kind)) scenePlatTex.set(kind, SpriteFactory.BattlePlatform(kind));
    const pl = scenePlatTex.get(kind);
    GUI.DrawTexture(new Rect(0, 0, vw, 400), sceneBackTex.get(kind));
    if (this.Outdoors()) { const c = this.DayTint(); if (c.a > 0) this.Fill(new Rect(0, 0, vw, 400), new Color(c.r, c.g, c.b, c.a * 0.9)); }
    GUI.DrawTexture(new Rect(ox + 550, 203, 320, 88), pl);
    GUI.DrawTexture(new Rect(ox + 70, 352, 360, 99), pl);
    if (this.trainer && this.enemyIntro < 0 && this.trainer.Sprites) {
      const k = Mathf.Clamp01((this.enemyIntro + 0.35) / 0.35), h = 180, w = (h * 16) / SpriteFactory.PersonH;
      GUI.DrawTexture(new Rect(ox + 710 - w / 2 + k * 420, 250 - h, w, h), this.trainer.Sprites[0].texture);
    }
    if (this.playerIntro < 0) {
      const k = this.playerHeld ? 0 : Mathf.Clamp01((this.playerIntro + 0.35) / 0.35), h = 220, w = (h * 16) / SpriteFactory.PersonH;
      GUI.DrawTexture(new Rect(ox + 250 - w / 2 - k * 460, 402 - h, w, h), this.playerSprites[5].texture);
    }
  },

  SendOutScale(t) {
    if (t >= 1) return 1;
    if (t < 0.5) return 0;
    const k = Mathf.Clamp01((t - 0.5) / 0.4);
    return 1 - (1 - k) * (1 - k);
  },

  DrawSendOut(t, ground, size, player, ox) {
    if (t < 0 || t >= 1) return;
    if (!this.sendPopped) this.sendPopped = [false, false];
    const idx = player ? 1 : 0;
    if (t < 0.5) {
      const k = t / 0.5;
      const from = player ? new Vector2(ox + 120, 330) : new Vector2(ox + 940, 120), to = new Vector2(ground.x, ground.y - size * 0.35);
      const x = Mathf.Lerp(from.x, to.x, k), y = Mathf.Lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 90;
      const sq = 30 * (0.8 + 0.2 * Math.abs(Math.cos(k * Math.PI * 5)));
      GUI.DrawTexture(new Rect(x - sq / 2, y - 15, sq, 30), this.orbTex);
      if (k > 0.97 && !this.sendPopped[idx]) { this.sendPopped[idx] = true; this.Sfx("pop"); }
      if (k < 0.1) this.sendPopped[idx] = false;
      return;
    }
    const p = Mathf.Clamp01((t - 0.5) / 0.3);
    if (p < 1) { const r = 20 + p * size * 0.6; this.Fill(new Rect(ground.x - r, ground.y - size * 0.4 - r * 0.6, r * 2, r * 1.2), new Color(1, 1, 1, (1 - p) * 0.7)); }
  },

  Cry(c) { if (c) this.Sfx("cry:" + c.speciesId + ":" + Math.max(1, c.Species.Stage)); },
});
