// Port of GameManager.Intro.cs: the Pokemon-style opening with Dr. Hazel, boy/girl and your name.
import { Mathf, Time, Color, Rect, GUI, GUIStyle, TextAnchor, Keyboard, Mouse, StartCoroutine, WaitForSeconds } from "./engine.js";
import { Dex } from "./GameData.js";
import { SpriteFactory } from "./SpriteFactory.Overworld.js";
import { GameManager, Mode } from "./GameManager.js";

const IntroMon = 5;   // Puffbun
const Lerp = (a, b, t) => a + (b - a) * t;
const lerpColor = (a, b, t) => new Color(Lerp(a.r, b.r, t), Lerp(a.g, b.g, t), Lerp(a.b, b.b, t), 1);
const smooth = (t) => t * t * (3 - 2 * t);

Object.assign(GameManager.prototype, {
  IntroLine() {
    const n = this.save && this.save.playerName ? this.save.playerName : "";
    switch (this.introStep) {
      case 0: return "Hello there! Welcome to the world of MonCubs!";
      case 1: return "My name is Dr. Hazel. Everyone around here calls me the MonCub Professor.";
      case 2: return "This world is home to amazing creatures called MonCubs!";
      case 3: return "Some people keep MonCubs as friends. Others train them for battles. As for me... I study them, to learn all their secrets.";
      case 4: return "But that's enough about me. Tell me a little about yourself!";
      case 5: return "Now, are you a boy, or are you a girl?";
      case 6: return "And what's your name?";
      case 7: return "So your name is " + n + "? Is that right?";
      case 8: return n + "! Your very own MonCub story is about to begin!";
      case 9: return "A world of dreams and adventures with MonCubs is waiting for you! Let's go!";
    }
    return "";
  },

  StartIntro() {
    this.introStep = 0; this.introT = 0; this.introChars = 0; this.introStepT = 0;
    this.nameInput = ""; this.nameGender = 0;
    if (!this.hazelTex) {
      this.hazelTex = SpriteFactory.Person(0, 0, Color.white, Color.white, Dex.Hex("#8D6E63"), false, true);
      this.kidTex = [
        SpriteFactory.Person(0, 0, Dex.Hex("#D83A3A"), Dex.Hex("#3A6FD8"), Dex.Hex("#5A3A1A"), true),
        SpriteFactory.Person(0, 0, Dex.Hex("#F5F5F5"), Dex.Hex("#E53935"), Dex.Hex("#4E342E"), true, true),
      ];
      this.spotTex = SpriteFactory.Spotlight();
    }
    this.mode = Mode.Intro;
  },

  IntroNext(step) { this.introStep = step; this.introChars = 0; this.introStepT = 0; if (step === 3 || step === 8) this.Sfx("click"); },
  IntroTyped() { return this.introChars >= this.IntroLine().length; },

  IntroAdvance() {
    const st = this.introStep;
    if (st === 5 || st === 6 || st === 7 || st >= 10) return;
    if (!this.IntroTyped()) { this.introChars = 9999; return; }
    if (st === 2 && this.introStepT < 1.4) return;
    if (st === 9) { this.IntroNext(10); this.Sfx("throw"); return; }
    this.IntroNext(st + 1);
  },

  UpdateIntro(kb) {
    this.introT += Time.deltaTime; this.introStepT += Time.deltaTime;
    const ts = this.save ? this.save.textSpeed : 1;
    this.introChars += Time.deltaTime * (ts === 0 ? 30 : ts === 2 ? 120 : 55);
    if (this.introStep === 2 && this.introStepT > 0.55 && this.introStepT - Time.deltaTime <= 0.55) this.Sfx("pop");
    if (!kb) return;
    const go = kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame;
    const choiceReady = this.introStepT > 0.5;   // a short pause so mashing Space doesn't skip a choice
    if (this.introStep === 5) {
      if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame) this.IntroPickGender(0);
      if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame) this.IntroPickGender(1);
      if (go && choiceReady) { this.BuildPlayerSprites(this.nameGender); this.IntroNext(6); }
      return;
    }
    if (this.introStep === 6) return;
    if (this.introStep === 7) {
      if (go && choiceReady) this.IntroNext(8);
      if (kb.escapeKey.wasPressedThisFrame || kb.backspaceKey.wasPressedThisFrame) this.IntroNext(6);
      return;
    }
    if (this.introStep === 10) { if (this.introStepT > 2.2) this.IntroFinish(); return; }
    if (go || kb.zKey.wasPressedThisFrame || Mouse.current.leftButton.wasPressedThisFrame) this.IntroAdvance();
    if (kb.escapeKey.wasPressedThisFrame && this.introStep < 4) this.IntroNext(4);
  },

  IntroPickGender(g) { if (this.nameGender !== g) this.Sfx("click"); this.nameGender = g; },

  IntroConfirmName() {
    let n = (this.nameInput || "").trim();
    if (!n.length) n = this.nameGender === 1 ? "Mia" : "Alex";
    if (n.length > 12) n = n.substring(0, 12);
    this.save.playerName = n; this.save.playerGender = this.nameGender;
    this.IntroNext(7);
  },

  IntroFinish() {
    this.EnterWorld();
    this.fade = 1;
    const self = this;
    StartCoroutine((function* () { yield new WaitForSeconds(0.2); while (self.fade > 0) { self.fade = Mathf.MoveTowards(self.fade, 0, Time.deltaTime * 1.5); yield null; } })());
    this.ShowDialog("", ["Welcome to the world of MonCubs, " + this.save.playerName + "!",
      "Dr. Hazel is waiting for you at her MonCub Lab. It's the building with the green roof, just up the path.",
      "She'll let you choose your very first MonCub!"], null);
  },

  DrawIntro(vw) {
    for (let i = 0; i < 18; i++) this.Fill(new Rect(0, i * 30, vw, 31), lerpColor(new Color(0.05, 0.07, 0.16, 1), new Color(0.16, 0.27, 0.42, 1), i / 17));
    for (let i = 0; i < 26; i++) {
      const x = ((i * 137.5 + this.introT * (8 + (i % 5) * 3)) % (vw + 40)) - 20;
      const y = 30 + ((i * 71) % 300) + Math.sin(this.introT + i) * 6;
      this.Fill(new Rect(x, y, 3, 3), new Color(1, 1, 0.85, 0.25 + 0.25 * Math.sin(this.introT * 2 + i * 1.7)));
    }
    const cx = vw / 2, st = this.introStep, appear = Mathf.Clamp01(this.introT / 0.9), oldC = GUI.color;
    const hazel = st <= 4 || st === 8 || st === 9;
    const PH = SpriteFactory.PersonH;

    if (hazel) {
      const withMon = st >= 2 && st <= 4, hx = withMon ? cx - 130 : cx;
      GUI.color = new Color(1, 1, 1, appear);
      GUI.DrawTexture(new Rect(hx - 110, 318, 220, 50), this.spotTex);
      const h = 240, w = (h * 16) / PH, bob = !this.IntroTyped() && Math.floor(this.introT * 6) % 2 === 0 ? -3 : 0;
      GUI.DrawTexture(new Rect(hx - w / 2, 335 - h + bob, w, h), this.hazelTex);
      GUI.color = oldC;
      if (withMon) this.DrawIntroMon(cx + 150);
    } else if (st === 5) {
      for (let g = 0; g < 2; g++) {
        const kx = cx + (g === 0 ? -150 : 150), sel = this.nameGender === g;
        GUI.color = sel ? Color.white : new Color(1, 1, 1, 0.45);
        GUI.DrawTexture(new Rect(kx - 100, 318, 200, 46), this.spotTex);
        const h = sel ? 230 : 200, w = (h * 16) / PH;
        GUI.DrawTexture(new Rect(kx - w / 2, 335 - h + (sel ? Math.sin(this.introT * 5) * 3 : 0), w, h), this.kidTex[g]);
        GUI.color = oldC;
        if (GUI.Button(new Rect(kx - 60, 345, 120, 40), g === 0 ? "Boy" : "Girl", this.button)) {
          if (this.nameGender === g) { this.BuildPlayerSprites(g); this.IntroNext(6); return; }
          this.IntroPickGender(g);
        }
      }
    } else if (st === 6 || st === 7) {
      GUI.DrawTexture(new Rect(cx - 100, 300, 200, 46), this.spotTex);
      const h = 200, w = (h * 16) / PH;
      GUI.DrawTexture(new Rect(cx - w / 2, 318 - h, w, h), this.kidTex[this.nameGender]);
      if (st === 6) {
        GUI.SetNextControlName("IntroName");
        const field = GUIStyle.from(GUI.skin.textField, { fontSize: 24, alignment: TextAnchor.MiddleCenter });
        this.nameInput = GUI.TextField(new Rect(cx - 150, 336, 300, 44), this.nameInput || "", 12, field);
        GUI.FocusControl("IntroName");
        if (this.introStepT > 0.3 && Keyboard.current.enterKey.wasPressedThisFrame) { this.IntroConfirmName(); return; }
        if (GUI.Button(new Rect(cx + 160, 336, 110, 44), "That's me!", this.button)) { this.IntroConfirmName(); return; }
      } else {
        if (GUI.Button(new Rect(cx - 130, 338, 120, 42), "Yes", this.button)) { this.IntroNext(8); return; }
        if (GUI.Button(new Rect(cx + 10, 338, 120, 42), "No", this.button)) { this.IntroNext(6); return; }
      }
    } else if (st === 10) {
      const t = this.introStepT;
      const s = Lerp(240, 30, smooth(Mathf.Clamp01((t - 0.3) / 1.1))), w = (s * 16) / PH;
      GUI.DrawTexture(new Rect(cx - w / 2, 335 - s, w, s), this.playerSprites[0].texture);
      this.Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, Mathf.Clamp01((t - 1.5) / 0.6)));
      return;
    }

    const box = new Rect(cx - 420, 400, 840, 116);
    this.Panel(box);
    const line = this.IntroLine(), shown = Math.min(line.length, Math.floor(this.introChars));
    if (hazel) GUI.Label(new Rect(box.x + 18, box.y + 8, 300, 26), "<b>Dr. Hazel</b>", this.small);
    GUI.Label(new Rect(box.x + 18, box.y + (hazel ? 32 : 18), box.width - 36, box.height - 40), line.substring(0, shown), this.label);
    if (this.IntroTyped() && st !== 5 && st !== 6 && st !== 7 && Math.floor(this.introT * 2) % 2 === 0)
      GUI.Label(new Rect(box.xMax - 34, box.yMax - 32, 24, 24), "▼", this.label);
    if (st < 4) GUI.Label(new Rect(cx - 200, 518, 400, 20), "<size=12>Space / click: next     Esc: skip</size>", this.labelCenter);
  },

  DrawIntroMon(mx) {
    const t = this.introStep === 2 ? this.introStepT : 9;
    GUI.DrawTexture(new Rect(mx - 100, 318, 200, 46), this.spotTex);
    if (t < 0.55) {
      const k = t / 0.55, x = Lerp(mx - 200, mx, k), y = Lerp(250, 300, k) - Math.sin(k * Math.PI) * 110;
      const sq = 36 * (0.85 + 0.15 * Math.abs(Math.cos(k * Math.PI * 4)));   // a little spin
      GUI.DrawTexture(new Rect(x - sq / 2, y - 18, sq, 36), this.orbTex);
      return;
    }
    const p = Mathf.Clamp01((t - 0.55) / 0.5);
    if (p < 1) {
      const r = 30 + p * 90, old = GUI.color; GUI.color = new Color(1, 1, 1, 1 - p);
      GUI.DrawTexture(new Rect(mx - r, 280 - r, r * 2, r * 2), this.spotTex); GUI.color = old;
    }
    const size = 170 * Math.min(1, 0.3 + p * 0.9), bob = Math.sin(this.introT * 2.5) * 4;
    GUI.DrawTexture(new Rect(mx - size / 2, 340 - size + bob, size, size), this.Front(IntroMon));
  },
});
