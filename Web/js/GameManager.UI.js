// Port of GameManager.UI.cs (title, name, starter, HUD, dialog, team, menu) and GameManager.Center.cs (Yes/No, Nurse Maple).
import {
  Mathf, Time, Screen, Vector2, Vector3, Vector2Int, Color, Rect, Matrix4x4, Quaternion, GUI, GUIStyle, TextAnchor, FontStyle,
  GameObject, SpriteRenderer, Destroy, Keyboard, StartCoroutine, WaitForSeconds, AudioState,
  GamePad,
} from "./engine.js";
import { BattleFormat } from "./GameManager.Multi.js";
import { Dex, ElementTypeNames } from "./GameData.js";
import { World } from "./WorldData.js";
import { SpriteFactory } from "./SpriteFactory.Overworld.js";
import { GameManager, Mode, OverlayOrder, AdvancePressed, ItemName } from "./GameManager.js";

const BoxColorNames = ["Midnight", "Charcoal", "Forest", "Plum", "Ocean"];
const BoxColors = [new Color(0.11, 0.13, 0.2, 0.96), new Color(0.16, 0.16, 0.17, 0.96), new Color(0.1, 0.22, 0.15, 0.96), new Color(0.22, 0.12, 0.24, 0.96), new Color(0.07, 0.2, 0.26, 0.96)];
const BorderNames = ["White", "Gold", "Silver Double", "Wood", "Thin"];
const TextStyleNames = ["Normal", "Bold", "Large"];
const BadgeColors = ["#43A047", "#1E88E5", "#E53935", "#FDD835", "#8D6E63", "#81D4FA", "#AB47BC", "#5E35B1"];
const MenuItems = ["MonDex", "MonCubs", "Satchel", "Map", "Trainer Card", "Save", "Options", "Close"];
const MenuView = { List: 0, Card: 1, SaveConfirm: 2, Options: 3 };
const VolumeNamesFallback = ["Full", "75%", "50%", "25%", "Off"];

Object.assign(GameManager.prototype, {
  EnsureStyles() {
    const ts = this.save ? this.save.textStyle : 0;
    if (this.label && this.builtTextStyle === ts) return;
    this.builtTextStyle = ts;
    const bump = ts === 2 ? 3 : 0, fs = ts === 1 ? FontStyle.Bold : FontStyle.Normal;
    this.label = GUIStyle.from(GUI.skin.label, { fontSize: 20 + bump, wordWrap: true, richText: true, fontStyle: fs });
    this.label.normal.textColor = Color.white;
    this.labelCenter = GUIStyle.from(this.label, { alignment: TextAnchor.MiddleCenter });
    this.small = GUIStyle.from(this.label, { fontSize: 15 + bump });
    this.title = GUIStyle.from(this.labelCenter, { fontSize: 64, fontStyle: FontStyle.Bold });
    this.button = GUIStyle.from(GUI.skin.button, { fontSize: 20, richText: true, wordWrap: true });
  },

  OnGUI() {
    this.EnsureStyles();
    const s = Screen.height / 540;
    GUI.matrix = Matrix4x4.TRS(Vector3.zero, Quaternion.identity, new Vector3(s, s, 1));
    const vw = Screen.width / s;
    switch (this.mode) {
      case Mode.Title: this.DrawTitle(vw); break;
      case Mode.Name: this.DrawNameEntry(vw); break;
      case Mode.Intro: this.DrawIntro(vw); break;
      case Mode.Opening: this.DrawOpening(vw); break;
      case Mode.Nickname: this.DrawNickname(vw); break;
      case Mode.Summary: this.DrawSummary(vw); break;
      case Mode.PC: this.DrawPC(vw); break;
      case Mode.Ending: this.DrawEnding(vw); break;
      case Mode.Menu: this.DrawWorldHud(vw); this.DrawMenu(vw); break;
      case Mode.Starter: this.DrawStarter(vw); break;
      case Mode.World: case Mode.Cutscene: this.DrawWorldHud(vw); this.DrawMoveDebug(); break;
      case Mode.Dialog: this.DrawWorldHud(vw); this.DrawDialog(vw); break;
      case Mode.Party: this.DrawParty(vw); break;
      case Mode.Battle: if (!this.TransitionCovers) { if (this.format && this.format !== BattleFormat.Single) this.DrawMultiBattle(vw); else this.DrawBattle(vw); } this.DrawTransition(vw); break;
      case Mode.Dex: this.DrawDex(vw); break;
      case Mode.Shop: this.DrawShop(vw); break;
      case Mode.Map: this.DrawMap(vw); break;
      case Mode.Bag: this.DrawBag(vw, new Rect(vw / 2 - 450, 20, 900, 500)); break;
      default: if (this.DrawOther) this.DrawOther(vw); break;
    }
    if (this.fade > 0) this.Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, this.fade));
  },

  // ---------------- helpers ----------------
  Fill(r, c) { const old = GUI.color; GUI.color = c; GUI.DrawTexture(r, this.white); GUI.color = old; },
  Panel(r) {
    const bc = this.save ? Mathf.Clamp(this.save.boxColor, 0, BoxColors.length - 1) : 0, bd = this.save ? this.save.boxBorder : 0;
    this.DrawBorder(r, bd);
    this.Fill(r, BoxColors[bc]);
    if (bd === 2) this.Outline(new Rect(r.x + 3, r.y + 3, r.width - 6, r.height - 6), 1, new Color(0.78, 0.8, 0.85, 0.9));
    if (bd === 3) this.Outline(r, 1, new Color(0.85, 0.65, 0.4, 1));
  },
  DrawBorder(r, style) {
    const F = (k, c) => this.Fill(new Rect(r.x - k, r.y - k, r.width + 2 * k, r.height + 2 * k), c);
    switch (style) {
      case 1: F(4, new Color(0.3, 0.22, 0.05, 1)); F(3, new Color(0.95, 0.78, 0.3, 1)); break;
      case 2: F(2, new Color(0.78, 0.8, 0.85, 1)); break;
      case 3: F(5, new Color(0.35, 0.22, 0.12, 1)); F(4, new Color(0.55, 0.36, 0.2, 1)); break;
      case 4: F(1, new Color(0.75, 0.75, 0.8, 0.9)); break;
      default: F(3, new Color(0.95, 0.95, 0.95, 0.95)); break;
    }
  },
  Outline(r, t, c) { this.Fill(new Rect(r.x, r.y, r.width, t), c); this.Fill(new Rect(r.x, r.yMax - t, r.width, t), c); this.Fill(new Rect(r.x, r.y, t, r.height), c); this.Fill(new Rect(r.xMax - t, r.y, t, r.height), c); },
  HpBar(r, cur, max) {
    const pct = Mathf.Clamp01(cur / Math.max(1, max));
    this.Fill(r, new Color(0.15, 0.15, 0.15, 1));
    const c = pct > 0.5 ? new Color(0.3, 0.85, 0.4, 1) : pct > 0.2 ? new Color(0.95, 0.8, 0.2, 1) : new Color(0.9, 0.25, 0.2, 1);
    this.Fill(new Rect(r.x + 2, r.y + 2, (r.width - 4) * pct, r.height - 4), c);
  },
  TypeBadge(r, t) { this.Fill(r, Dex.TypeColor(t)); GUI.Label(r, "<b>" + ElementTypeNames[t].toUpperCase() + "</b>", GUIStyle.from(this.small, { alignment: TextAnchor.MiddleCenter, fontSize: 13 })); },
  TypeBadges(x, y, s, w = 92, h = 20) { this.TypeBadge(new Rect(x, y, w, h), s.Type); if (!s.HasType2) return w; this.TypeBadge(new Rect(x + w + 4, y, w, h), s.Type2); return w * 2 + 4; },
  BadgeRow(x, y, size) {
    for (let i = 0; i < 8; i++) {
      const r = new Rect(x + i * (size + 6), y, size, size), has = this.save.badges.includes(i);
      this.Fill(r, has ? Dex.Hex(BadgeColors[i]) : new Color(0.25, 0.27, 0.35, 1));
      if (has) GUI.Label(r, "<b>" + (i + 1) + "</b>", GUIStyle.from(this.small, { alignment: TextAnchor.MiddleCenter }));
    }
  },

  // ---------------- title, name, starter ----------------
  DrawTitle(vw) {
    // Gen 4 style: the legendary's glowing outline behind the logo, then PRESS START
    this.EnsureTitleArt();
    this.DrawAmethystSky(vw, 1);
    this.DrawLegend(vw, 1, 1);
    this.DrawLogo(vw, 28);
    if (!this.titlePressed) {
      if (Math.floor(Time.time * 1.6) % 2 === 0) GUI.Label(new Rect(0, 430, vw, 40), "<size=28><b>PRESS START</b></size>", this.labelCenter);
      GUI.Label(new Rect(0, 500, vw, 24), "<size=13><color=#D8C8FFAA>© 2026 FrostHanzo · MonCubs Amethyst</color></size>", this.labelCenter);
      return;
    }
    const bx = vw / 2 - 130;
    if (this.confirmNew) {
      GUI.Label(new Rect(0, 350, vw, 30), "Start over? This replaces your saved game.", this.labelCenter);
      if (GUI.Button(new Rect(bx - 70, 395, 180, 50), "Yes, start over", this.button)) { this.confirmNew = false; this.NewGame(); }
      if (GUI.Button(new Rect(bx + 150, 395, 180, 50), "Cancel", this.button)) this.confirmNew = false;
      return;
    }
    let y = 360;
    if (this.hasSave) {
      if (GUI.Button(new Rect(bx, y, 260, 50), "Continue", this.button)) this.Continue();
      if (this.continueInfo) GUI.Label(new Rect(0, y + 50, vw, 22), "<size=13>" + this.continueInfo + "</size>", this.labelCenter);
      y += 74;
    }
    if (GUI.Button(new Rect(bx, y, 260, 50), "New Game", this.button)) { if (this.hasSave) this.confirmNew = true; else this.NewGame(); }
    GUI.Label(new Rect(0, 516, vw, 22), "<size=12>" + (AudioState.unlocked ? "Web version (early preview)" : "Click anywhere or press a key to turn on the music") + "</size>", this.labelCenter);
  },

  DrawNameEntry(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.92));
    GUI.DrawTexture(new Rect(vw / 2 - 35, 70, (96 * 16) / SpriteFactory.PersonH, 96), this.playerSprites[0].texture);
    for (let g = 0; g < 2; g++) {   // boy or girl?
      const b = new Rect(vw / 2 - 230 + g * 360, 90, 100, 40);
      if ((this.nameGender | 0) === g) this.Fill(new Rect(b.x - 3, b.y - 3, b.width + 6, b.height + 6), new Color(0.95, 0.8, 0.3, 1));
      if (GUI.Button(b, g === 0 ? "Boy" : "Girl", this.button) && (this.nameGender | 0) !== g) { this.nameGender = g; this.BuildPlayerSprites(g); }
    }
    GUI.Label(new Rect(0, 180, vw, 40), "<size=28><b>What's your name?</b></size>", this.labelCenter);
    GUI.SetNextControlName("NameField");
    const field = GUIStyle.from(GUI.skin.textField, { fontSize: 26, alignment: TextAnchor.MiddleCenter });
    this.nameInput = GUI.TextField(new Rect(vw / 2 - 160, 235, 320, 50), this.nameInput || "", 12, field);
    GUI.FocusControl("NameField");
    GUI.Label(new Rect(0, 292, vw, 24), "<size=14>Type a name (up to 12 letters), then press Enter.</size>", this.labelCenter);
    if (Keyboard.current.enterKey.wasPressedThisFrame) { this.ConfirmName(); return; }
    if (GUI.Button(new Rect(vw / 2 - 90, 330, 180, 48), "That's me!", this.button)) this.ConfirmName();
  },

  DrawStarter(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.9));
    GUI.Label(new Rect(0, 14, vw, 40), "<size=30><b>Choose your first MonCub</b></size>", this.labelCenter);
    GUI.Label(new Rect(0, 50, vw, 26), "<size=15>Dr. Hazel raised these three. Which one will be your partner?</size>", this.labelCenter);
    const cardW = 270, gap = 24, x0 = vw / 2 - (cardW * 3 + gap * 2) / 2;
    for (let i = 0; i < 3; i++) {
      const s = Dex.Species[i], r = new Rect(x0 + i * (cardW + gap), 85, cardW, 400);
      this.Panel(r);
      GUI.DrawTexture(new Rect(r.x + 55, r.y + 10 + Math.sin(Time.time * 2.5 + i) * 4, 160, 160), this.Front(i));
      GUI.Label(new Rect(r.x, r.y + 175, cardW, 34), "<size=26><b>" + s.Name + "</b></size>", this.labelCenter);
      this.TypeBadge(new Rect(r.x + 85, r.y + 212, 100, 24), s.Type);
      GUI.Label(new Rect(r.x + 16, r.y + 245, cardW - 32, 100), s.Blurb, this.small);
      if (GUI.Button(new Rect(r.x + 30, r.y + 342, cardW - 60, 46), "Choose " + s.Name, this.button)) { this.ChooseStarter(i); return; }
    }
    if (GUI.Button(new Rect(vw / 2 - 70, 492, 140, 38), "Not yet", this.button)) this.mode = Mode.World;
  },

  // ---------------- world ----------------
  DrawWorldHud(vw) {
    if (!this.save) return;
    this.DrawWorldAtmosphere(vw);   // day/night colour and rain (GameManager.Scene.js)
    // just the coins, faint in the corner (team, MonDex and badges live in the menu, like Gen 3-5)
    const oldC = GUI.color;
    GUI.color = new Color(1, 1, 1, 0.45);
    GUI.Label(new Rect(14, 8, 240, 24), "<size=14>Coins  " + this.save.coins.toLocaleString("en-US") + "</size>", this.small);
    if (this.save.repelSteps > 0) GUI.Label(new Rect(14, 28, 240, 22), "<size=12>Repel: " + this.save.repelSteps + "</size>", this.small);
    GUI.color = oldC;
    if (this.mode === Mode.World && GamePad.connected) GUI.Label(new Rect(14, 512, vw - 28, 26), "<size=13>Stick move   B run   A talk   X/Start menu   Y bike   Select map</size>", this.small);
    else if (this.mode === Mode.World && !document.body.classList.contains("touch")) GUI.Label(new Rect(14, 512, vw - 28, 26), "<size=13>WASD move   Shift run   Space talk   F fish   Esc menu   B Satchel   P team   M MonDex   N map   R bike</size>", this.small);
    if (this.banner && Time.time < this.bannerUntil) { const b = new Rect(vw / 2 - 170, 14, 340, 40); this.Panel(b); GUI.Label(b, "<b>" + this.banner + "</b>", this.labelCenter); }
    if (this.mode === Mode.World && this.toast && Time.time < this.toastUntil) {
      const t = new Rect(vw / 2 - 330, 420, 660, 70);
      this.Panel(t);
      GUI.Label(new Rect(t.x + 16, t.y + 8, t.width - 32, t.height - 16), this.toast, this.label);
    }
  },
  DrawDialog(vw) {
    const t = new Rect(vw / 2 - 420, 395, 840, 120);
    this.Panel(t);
    let y = t.y + 10;
    if (this.dialogSpeaker) { GUI.Label(new Rect(t.x + 16, y, t.width - 32, 28), "<b><color=#FFD54F>" + this.dialogSpeaker + "</color></b>", this.label); y += 28; }
    GUI.Label(new Rect(t.x + 16, y, t.width - 32, t.yMax - y - 8), this.dialogLine, this.label);
    if (this.YesNoShowing) this.DrawYesNo(t);
    else if (!this.cutscene && Mathf.Repeat(Time.time, 1) < 0.6) GUI.Label(new Rect(t.xMax - 34, t.yMax - 30, 24, 24), ">>", this.small);
  },
  DrawMoveDebug() {
    if (!this.showMoveDebug) return;
    const r = new Rect(8, 440, 420, 92);
    this.Fill(r, new Color(0, 0, 0, 0.7));
    const held = this.heldOrder.map((d) => (d.y > 0 ? "Up" : d.y < 0 ? "Down" : d.x < 0 ? "Left" : "Right")).join(" ");
    GUI.Label(new Rect(r.x + 8, r.y + 4, r.width - 16, r.height - 8), "<size=13>Held (oldest to newest): " + (held || "none") + "\nMoving: " + this.moving + "   facing " + this.facing +
      "   at " + this.pos.x + "," + this.pos.y + "\nFPS " + Mathf.RoundToInt(1 / Math.max(0.0001, Time.smoothDeltaTime)) + "\nF3 to hide</size>", this.small);
  },

  // ---------------- team ----------------
  DrawParty(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.9));
    GUI.Label(new Rect(0, 8, vw, 40), "<size=30><b>Your Team</b></size>", this.labelCenter);
    this.BadgeRow(vw / 2 - 105, 48, 20);
    const x0 = vw / 2 - 440;
    for (let i = 0; i < this.save.party.length; i++) {
      const c = this.save.party[i], r = new Rect(x0 + (i % 2) * 450, 78 + Math.trunc(i / 2) * 136, 430, 125);
      this.Panel(r);
      GUI.DrawTexture(new Rect(r.x + 6, r.y + 6, 112, 112), this.Front(c));
      GUI.Label(new Rect(r.x + 125, r.y + 6, 200, 28), "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level + (c.shiny ? "  <color=#FFD54F>★</color>" : ""), this.label);
      this.TypeBadges(r.x + 125, r.y + 34, c.Species, 76, 18);
      this.HpBar(new Rect(r.x + 125, r.y + 58, 290, 14), c.hp, c.MaxHp);
      GUI.Label(new Rect(r.x + 125, r.y + 72, 200, 22), c.hp + " / " + c.MaxHp + " HP" + (c.Fainted ? "  (fainted)" : ""), this.small);
      GUI.Label(new Rect(r.x + 125, r.y + 94, 200, 30), "<size=12>" + c.KnownMoves().join(" · ") + "</size>", this.small);
      if (c.held) {
        GUI.Label(new Rect(r.x + 6, r.y + 100, 112, 22), "<size=11>Holds: " + ItemName(c.held) + "</size>", this.small);
        if (GUI.Button(new Rect(r.x + 68, r.y + 78, 50, 20), "<size=11>Take</size>", this.button)) { this.save.AddItem(c.held, 1); c.held = ""; this.Save(); }
      } else if (c.Species.EvolvesTo >= 0) GUI.Label(new Rect(r.x + 300, r.y + 72, 125, 22), "<size=12>Evolves at Lv " + c.Species.EvolveLevel + "</size>", this.small);
      const fb = new Rect(r.x + 330, r.y + 6, 94, 26);
      if (c.following) this.Fill(new Rect(fb.x - 2, fb.y - 2, fb.width + 4, fb.height + 4), new Color(0.95, 0.8, 0.3, 1));
      if (GUI.Button(fb, c.following ? "<size=13><b>Following</b></size>" : "<size=13>Follow</size>", this.button)) { this.SetFollower(c); this.Save(); }
      { const si = i; if (GUI.Button(new Rect(r.x + 330, r.y + 36, 94, 24), "<size=13>Summary</size>", this.button)) { this.OpenSummary(this.save.party, si, Mode.Party); return; } }
      if (i === 0) GUI.Label(new Rect(r.x + 340, r.y + 96, 85, 26), "<b>Leader</b>", this.small);
      else if (GUI.Button(new Rect(r.x + 322, r.y + 92, 100, 28), "<size=14>Make leader</size>", this.button)) {
        [this.save.party[0], this.save.party[i]] = [this.save.party[i], this.save.party[0]]; this.Save();
      }
    }
    this.DrawEggs(vw);
    GUI.Label(new Rect(0, 505, vw, 30), "Storage Box: " + this.save.box.length + " MonCubs (use a Rest Center PC)     P or Esc to close", this.labelCenter);
    if (GUI.Button(new Rect(vw - 130, 8, 110, 36), "Close", this.button)) this.CloseSub();
  },

  // ---------------- menu ----------------
  OpenMenu() { this.mode = Mode.Menu; this.menuView = MenuView.List; this.menuMsg = ""; if (this.menuSel == null) this.menuSel = 0; },
  CloseSub() { if (this.fromMenu) { this.mode = Mode.Menu; this.menuView = MenuView.List; } else this.mode = Mode.World; this.fromMenu = false; },
  UpdateMenu(kb) {
    if (this.menuView !== MenuView.List) {
      if (kb.escapeKey.wasPressedThisFrame) this.menuView = MenuView.List;
      if (this.menuView === MenuView.SaveConfirm && (kb.yKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame)) this.DoSave();
      if (this.menuView === MenuView.SaveConfirm && kb.nKey.wasPressedThisFrame) this.menuView = MenuView.List;
      return;
    }
    if (kb.escapeKey.wasPressedThisFrame || kb.tabKey.wasPressedThisFrame) { this.mode = Mode.World; return; }
    if (kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) this.menuSel = (this.menuSel + 1) % MenuItems.length;
    if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) this.menuSel = (this.menuSel + MenuItems.length - 1) % MenuItems.length;
    if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) this.MenuSelect(this.menuSel);
  },
  MenuSelect(i) {
    this.menuSel = i;
    switch (MenuItems[i]) {
      case "MonDex": this.fromMenu = true; this.OpenDex(); break;
      case "MonCubs":
        if (this.save.party.length === 0) { this.MenuMessage("You don't have any MonCubs yet. Visit Dr. Hazel's Lab!"); break; }
        this.fromMenu = true; this.mode = Mode.Party; break;
      case "Satchel": this.fromMenu = true; this.OpenBag(false); break;
      case "Map": this.OpenMap(true); break;
      case "Trainer Card": this.menuView = MenuView.Card; break;
      case "Save":
        if (this.save.party.length === 0) { this.MenuMessage("Get your first MonCub from Dr. Hazel before saving."); break; }
        this.menuView = MenuView.SaveConfirm; break;
      case "Options": this.menuView = MenuView.Options; break;
      default: this.mode = Mode.World; break;
    }
  },
  MenuMessage(m) { this.menuMsg = m; this.menuMsgUntil = Time.time + 3; },
  DoSave() { this.Save(); this.ReadContinueInfo(); this.menuView = MenuView.List; this.MenuMessage(this.save.playerName + " saved the game!"); },
  DrawMenu(vw) {
    const r = new Rect(vw - 250, 20, 230, MenuItems.length * 46 + 16);
    this.Panel(r);
    const itemStyle = GUIStyle.from(this.label, { fontSize: 20, alignment: TextAnchor.MiddleLeft });
    for (let i = 0; i < MenuItems.length; i++) {
      const b = new Rect(r.x + 8, r.y + 8 + i * 46, r.width - 16, 42);
      if (i === this.menuSel) this.Fill(b, new Color(0.35, 0.45, 0.8, 1));
      if (GUI.Button(b, (i === this.menuSel ? "> " : "   ") + MenuItems[i], itemStyle)) this.MenuSelect(i);
    }
    GUI.Label(new Rect(r.x, r.yMax + 6, r.width, 22), "<size=12>Arrows + Space, or click. Esc closes.</size>", this.small);
    if (this.menuMsg && Time.time < this.menuMsgUntil) {
      const t = new Rect(vw / 2 - 330, 420, 660, 60);
      this.Panel(t);
      GUI.Label(new Rect(t.x + 16, t.y + 8, t.width - 32, t.height - 16), this.menuMsg, this.label);
    }
    const c = new Rect(vw / 2 - 360, 40, 460, 420);
    if (vw < 960) c.x = 20;
    if (this.menuView === MenuView.Card) this.DrawTrainerCard(c);
    else if (this.menuView === MenuView.SaveConfirm) this.DrawSaveConfirm(c);
    else if (this.menuView === MenuView.Options) this.DrawOptions(c);
  },
  DrawTrainerCard(c) {
    this.Panel(c);
    this.Fill(new Rect(c.x, c.y, c.width, 44), new Color(0.85, 0.25, 0.25, 1));
    GUI.Label(new Rect(c.x + 14, c.y + 6, c.width - 28, 32), "<size=24><b>TRAINER CARD</b></size>", this.label);
    GUI.Label(new Rect(c.xMax - 150, c.y + 10, 140, 26), "ID No. " + this.save.trainerId, this.small);
    GUI.DrawTexture(new Rect(c.xMax - 100, c.y + 56, (96 * 16) / SpriteFactory.PersonH, 96), this.playerSprites[0].texture);
    let y = c.y + 60;
    const L = (t, w = 320) => { GUI.Label(new Rect(c.x + 18, y, w, 30), t, this.label); y += 34; };
    L("Name:  <b>" + this.save.playerName + "</b>"); L("Coins:  " + this.save.coins);
    L("MonDex:  " + this.save.caughtIds.length + " caught / " + this.save.seenIds.length + " seen"); L("Play time:  " + this.save.PlayTimeText());
    GUI.Label(new Rect(c.x + 18, y, 400, 30), this.save.champion ? "<color=#FFD54F><b>MonCub League Champion!</b></color>" : "Badges:", this.label); y += 32;
    this.BadgeRow(c.x + 18, y, 36); y += 50;
    for (let i = 0; i < this.save.party.length; i++) GUI.DrawTexture(new Rect(c.x + 18 + i * 70, y, 64, 64), this.Front(this.save.party[i]));
    if (GUI.Button(new Rect(c.xMax - 110, c.yMax - 46, 96, 36), "Back", this.button)) this.menuView = MenuView.List;
  },
  DrawSaveConfirm(c) {
    c = new Rect(c.x, c.y, c.width, 280);
    this.Panel(c);
    GUI.Label(new Rect(c.x + 18, c.y + 12, c.width - 36, 34), "<size=24><b>Save your game?</b></size>", this.label);
    let y = c.y + 58;
    const L = (t) => { GUI.Label(new Rect(c.x + 18, y, c.width - 36, 28), t, this.label); y += 30; };
    L("Player:  " + this.save.playerName); L("Location:  " + World.Cur.name); L("Badges:  " + this.save.badges.length + "     MonDex:  " + this.save.caughtIds.length); L("Play time:  " + this.save.PlayTimeText());
    if (GUI.Button(new Rect(c.x + 18, c.yMax - 56, 180, 44), "<b>Yes, save</b> (Y)", this.button)) this.DoSave();
    if (GUI.Button(new Rect(c.xMax - 198, c.yMax - 56, 180, 44), "No (N)", this.button)) this.menuView = MenuView.List;
  },
  DrawOptions(c) {
    c = new Rect(c.x, 12, 560, 516);
    this.Panel(c);
    GUI.Label(new Rect(c.x + 18, c.y + 10, c.width - 36, 34), "<size=24><b>Options</b></size>", this.label);
    let y = c.y + 52;
    const s = this.save;
    y = this.OptionRow(c, y, "Battle text speed", ["Slow", "Normal", "Fast"], s.textSpeed, (v) => (s.textSpeed = v));
    y = this.OptionRow(c, y, "Battle animations", ["On", "Off"], s.battleAnims, (v) => (s.battleAnims = v));
    y = this.OptionRow(c, y, "Music & sound volume", this.VolumeNames || VolumeNamesFallback, s.volumeDown, (v) => (s.volumeDown = v));
    y = this.OptionRow(c, y, "Text style", TextStyleNames, s.textStyle, (v) => (s.textStyle = v));
    y = this.OptionRow(c, y, "Box color", BoxColorNames, s.boxColor, (v) => (s.boxColor = v));
    y = this.OptionRow(c, y, "Border", BorderNames, s.boxBorder, (v) => (s.boxBorder = v));
    const pv = new Rect(c.x + 24, y + 2, c.width - 48, 40);
    this.Panel(pv);
    GUI.Label(new Rect(pv.x + 14, pv.y + 6, pv.width - 28, 30), "<b><color=#FFD54F>Dr. Hazel:</color></b> This is how your text boxes look!", this.label);
    if (GUI.Button(new Rect(c.xMax - 110, c.y + 10, 96, 34), "Back", this.button)) this.menuView = MenuView.List;
  },
  OptionRow(c, y, title, names, current, set) {
    GUI.Label(new Rect(c.x + 18, y, c.width - 36, 26), "<size=16>" + title + "</size>", this.label);
    y += 24;
    const w = (c.width - 36 - (names.length - 1) * 6) / names.length;
    for (let i = 0; i < names.length; i++) {
      const b = new Rect(c.x + 18 + i * (w + 6), y, w, 32);
      if (current === i) this.Fill(new Rect(b.x - 3, b.y - 3, b.width + 6, b.height + 6), new Color(0.95, 0.8, 0.3, 1));
      if (GUI.Button(b, "<size=14>" + names[i] + "</size>", this.button)) set(i);
    }
    return y + 42;
  },

  // ---------------- choice box (Yes / No, the Mart's Buy / Sell / See ya!) and Nurse Maple (GameManager.Center.cs) ----------------
  ShowChoice(speaker, lines, options, pick) { this.ShowDialog(speaker, lines, null); this.askYesNo = true; this.yesNoSel = 0; this.choiceOpts = options; this.onChoice = pick; },
  ShowYesNo(speaker, lines, yes, no) { this.ShowChoice(speaker, lines, ["Yes", "No"], (i) => { const a = i === 0 ? yes : no; if (a) a(); }); },
  UpdateDialog(kb) {
    if (this.cutscene) return;
    if (this.YesNoShowing) {
      const n = this.choiceOpts.length;
      if (kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) this.yesNoSel = (this.yesNoSel + 1) % n;
      if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) this.yesNoSel = (this.yesNoSel + n - 1) % n;
      if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) this.PickYesNo(this.yesNoSel);
      else if (kb.escapeKey.wasPressedThisFrame || kb.xKey.wasPressedThisFrame) this.PickYesNo(n - 1);
      return;
    }
    if (AdvancePressed()) this.NextDialog();
  },
  PickYesNo(choice) {
    this.askYesNo = false; this.mode = Mode.World;
    const a = this.onChoice;
    this.onChoice = null;
    if (a) a(choice);
  },
  DrawYesNo(box) {
    const n = this.choiceOpts.length, w = Math.max(...this.choiceOpts.map((o) => o.length));
    const r = new Rect(box.xMax - 40 - w * 12, box.y - 12 - n * 38, 30 + w * 12, 16 + n * 38);
    this.Panel(r);
    for (let i = 0; i < n; i++) {
      const b = new Rect(r.x + 10, r.y + 8 + i * 38, r.width - 20, 34);
      if (GUI.Button(b, (this.yesNoSel === i ? "▶ " : "   ") + this.choiceOpts[i], this.yesNoSel === i ? this.button : this.label)) { this.yesNoSel = i; this.PickYesNo(i); }
    }
  },
  TalkToClerk(n) {
    const d = n.D, counter = d.item || "main";   // main, special, or dept:<goods>
    this.ShowChoice(d.name, d.lines, ["Buy", "Sell", "See ya!"], (i) => {
      if (i === 0) this.OpenShop(counter, false);
      else if (i === 1) this.OpenShop(counter, true);
      else this.ShowDialog(d.name, ["Please come again!"], null);
    });
  },
  TalkToNurse(n) {
    const d = n.D;
    this.ShowYesNo(d.name, d.lines, () => StartCoroutine(this.NurseHeal(n)), () => this.ShowDialog(d.name, ["We hope to see you again!"], null));
  },
  *NurseHeal(n) {
    const who = n.D.name;
    this.cutscene = true;
    this.ShowDialog(who, ["Okay, I'll take your MonCubs for a few seconds."], null);
    yield new WaitForSeconds(0.7);
    let mach = n.Pos.add(Vector2Int.left).add(Vector2Int.up);
    const rows = World.Cur.rows;
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) if (rows[r][c] === "h") mach = new Vector2Int(c, rows.length - 1 - r);
    const toward = mach.sub(n.Pos);
    n.Facing = toward.x < 0 ? 3 : toward.x > 0 ? 2 : 1;
    this.SetNpcSprite(n, 0);
    yield new WaitForSeconds(0.25);
    const orbs = [], orbSprite = SpriteFactory.ToSprite(this.OrbTex("catch_orb"), new Vector2(0.5, 0.5)), count = Math.min(6, this.save.party.length);
    for (let i = 0; i < count; i++) {
      const go = new GameObject("HealOrb"), sr = go.AddComponent(SpriteRenderer);
      sr.sprite = orbSprite; sr.sortingOrder = OverlayOrder - 1;
      go.transform.localScale = new Vector3(0.22, 0.22, 1);
      go.transform.position = new Vector3(mach.x + (4.5 + (i % 3) * 3.5) / 16, mach.y + (7.4 - Math.trunc(i / 3) * 2.2) / 16, 0);
      orbs.push(sr);
      if (this.Sfx) this.Sfx("place");
      yield new WaitForSeconds(0.28);
    }
    this.musDuck = 0;
    if (this.Sfx) this.Sfx("heal");
    let t = 0;
    while (t < 2.1) { t += Time.deltaTime; const on = Mathf.Repeat(t * 6, 1) < 0.5; for (const sr of orbs) sr.color = on ? new Color(1, 1, 0.75, 1) : Color.white; yield null; }
    for (const sr of orbs) Destroy(sr.gameObject);
    this.musDuck = 1;
    for (const p of this.save.party) p.Heal();
    this.save.healMap = World.Cur.id; this.save.healX = this.pos.x; this.save.healY = this.pos.y;
    this.Save();
    n.Facing = 0; this.SetNpcSprite(n, 0);
    yield new WaitForSeconds(0.3);
    this.cutscene = false;
    this.ShowDialog(who, ["Thank you for waiting.", "We've restored your MonCubs to full health.", "We hope to see you again!"], null);
  },
});

Object.defineProperty(GameManager.prototype, "YesNoShowing", { get() { return this.askYesNo && this.dialog.length === 0; } });

export { GameManager };
