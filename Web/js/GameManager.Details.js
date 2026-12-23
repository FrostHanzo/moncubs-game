// Port of GameManager.Details.cs: the rival's partner, legendaries by day or night, roaming Abyssora, nicknames,
// the MonDex entry, the low-HP beep, the level-up stat box, B to stop evolving, "Use another Repel?",
// Dr. Hazel's MonDex rating, and the Hall of Fame and credits.
import { Mathf, Time, Random, Color, Rect, GUI, GUIStyle, TextAnchor, Keyboard, Vector2Int, StartCoroutine } from "./engine.js";
import { CatchPhase } from "./GameManager.Fx.js";
import { Dex, Creature } from "./GameData.js";
import { World } from "./WorldData.js";
import { Items } from "./Items.js";
import { GameManager, Mode } from "./GameManager.js";

const StarterLines = [[0, 8, 9], [1, 10, 11], [2, 12, 13]];
const RoamerId = 305;
const Credits = [
  "<size=34><b>MonCubs Amethyst</b></size>", "", "", "<b>Created by</b>", "FrostHanzo", "", "<b>Game design</b>", "FrostHanzo", "",
  "<b>Programming, art and music</b>", "made with Claude", "", "<b>MonCubs</b>", "312 original MonCubs, drawn in code", "",
  "<b>Inspired by</b>", "the Pokémon games, Gen 1 to 5", "", "<b>Special thanks</b>", "Dr. Hazel, Ranger Cass, Rival Rook", "Nurse Maple and every Rest Center",
  "and you, for playing!", "", "", "", "<size=40><b>THE END</b></size>",
];
const lerpColor = (a, b, t) => new Color(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, 1);

Object.assign(GameManager.prototype, {
  // ---------------- rival ----------------
  PlayerStarter() {
    const s0 = this.save.starter;
    if (s0 >= 0 && s0 <= 2) return s0;
    for (const list of [this.save.party, this.save.box]) for (const c of list) for (let s = 0; s < 3; s++) if (StarterLines[s].includes(c.speciesId)) { this.save.starter = s; return s; }
    return 0;
  },
  RivalSpecies(id) {
    if (id < 9000 || id > 9002) return id;
    return StarterLines[(this.PlayerStarter() + 1) % 3][id - 9000];   // Fire -> Water, Water -> Grass, Grass -> Fire
  },
  IsRival(d) { return !!d && !!d.name && d.name.startsWith("Rival"); },

  // ---------------- time of day ----------------
  TimeOk(d) {
    if (!d.time) return true;
    const h = this.Hour(), day = h >= 6 && h < 19;
    return d.time === "day" ? day : !day;
  },

  // ---------------- roaming Abyssora ----------------
  TryRoamer() {
    if (!this.save.HasFlag("champion") || this.save.HasFlag("abyssora_done") || Random.value > 1 / 12) return false;
    this.InitBattle();
    const r = Creature.Create(RoamerId, 50);
    if (this.save.roamHp > 0) r.hp = Math.min(this.save.roamHp, r.MaxHp);
    this.enemyTeam = [r]; this.enemyIdx = 0; this.trainer = null;
    this.legendFight = { name: r.Name, setFlag: "abyssora_done" };
    this.BeginBattle();
    this.roaming = true; this.encounterMethod = "surf";
    StartCoroutine(this.Intro("The sea surges... Abyssora appeared!"));
    return true;
  },
  RoamerFlees() { return !!this.roaming && this.turnCount >= 2 && this.Enemy && !this.Enemy.Fainted; },
  *RoamerRun() {
    this.save.roamHp = this.Enemy.hp;
    yield this.Say(this.Enemy.Name + " fled!");
    yield this.Say("It's still out there somewhere in the sea...");
    this.EndBattle();
  },

  // ---------------- nickname after a catch ----------------
  AfterBattleChecks() {
    if (this.pendingNick) {
      const c = this.pendingNick; this.pendingNick = null;
      this.ShowYesNo("", ["Give a nickname to the caught " + c.Species.Name + "?"], () => this.StartNickname(c), null);
    }
  },
  StartNickname(c) { this.nickTarget = c; this.nameInput = ""; this.mode = Mode.Nickname; },
  ConfirmNickname() {
    let n = (this.nameInput || "").trim();
    if (n.length > 12) n = n.substring(0, 12);
    const c = this.nickTarget;
    c.nickname = n.length > 0 && n !== c.Species.Name ? n : null;
    this.mode = Mode.World; this.Save();
    if (c.nickname) this.ShowDialog("", [c.Species.Name + " is now called " + c.nickname + "!"], null);
    this.nickTarget = null;
  },
  DrawNickname(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.92));
    const c = this.nickTarget;
    if (!c) { this.mode = Mode.World; return; }
    GUI.DrawTexture(new Rect(vw / 2 - 70, 40, 140, 140), this.Front(c));
    GUI.Label(new Rect(0, 186, vw, 40), "<size=26><b>" + c.Species.Name + "'s nickname?</b></size>", this.labelCenter);
    GUI.SetNextControlName("NickField");
    const field = GUIStyle.from(GUI.skin.textField, { fontSize: 26, alignment: TextAnchor.MiddleCenter });
    this.nameInput = GUI.TextField(new Rect(vw / 2 - 160, 235, 320, 50), this.nameInput || "", 12, field);
    GUI.FocusControl("NickField");
    GUI.Label(new Rect(0, 292, vw, 24), "<size=14>Up to 12 letters. Leave it empty to keep its name.</size>", this.labelCenter);
    if (Keyboard.current.enterKey.wasPressedThisFrame) { this.ConfirmNickname(); return; }
    if (GUI.Button(new Rect(vw / 2 - 90, 330, 180, 48), "OK", this.button)) this.ConfirmNickname();
  },

  // ---------------- low HP beep ----------------
  UpdateLowHp() {
    const a = this.Active;
    if (this.busy || !a || a.Fainted || a.hp * 4 > a.MaxHp || this.catchPhase !== CatchPhase.None) { this.lowHpT = 0.6; return; }
    this.lowHpT = (this.lowHpT || 0) + Time.deltaTime;
    if (this.lowHpT >= 0.75) { this.lowHpT = 0; this.Sfx("lowhp"); }
  },

  // ---------------- level-up stat box ----------------
  StatsOf(c) { return [c.MaxHp, c.Atk, c.Def, c.SAtk, c.SDef, c.Spd]; },
  *ShowStatBox(before, c) {
    this.statOld = before; this.statNew = this.StatsOf(c); this.statBoxT = 0;
    const kb = Keyboard.current;
    while (this.statBoxT < 3.2) {
      this.statBoxT += Time.deltaTime;
      if (this.statBoxT > 0.4 && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame)) break;
      yield null;
    }
    this.statBoxT = -1;
  },
  DrawStatBox(ox) {
    if (!(this.statBoxT >= 0) || !this.statOld) return;
    const r = new Rect(ox + 600, 100, 300, 212);
    this.Panel(r);
    const names = ["Max HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];
    for (let i = 0; i < 6; i++) {
      GUI.Label(new Rect(r.x + 16, r.y + 12 + i * 32, 140, 30), names[i], this.label);
      const v = this.statBoxT < 1.4 ? "<color=#FFD54F>+" + (this.statNew[i] - this.statOld[i]) + "</color>" : String(this.statNew[i]);
      GUI.Label(new Rect(r.x + 180, r.y + 12 + i * 32, 100, 30), v, this.label);
    }
  },

  // ---------------- B stops evolving ----------------
  CancelPressed() { const kb = Keyboard.current; return kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame || kb.backspaceKey.wasPressedThisFrame; },

  // ---------------- "Use another Repel Spray?" ----------------
  RepelWoreOff() {
    for (const id of ["repel", "super_repel", "max_repel"]) {
      if (this.save.Count(id) <= 0) continue;
      const it = Items.Get(id);
      this.ShowYesNo("", ["The Repel Spray wore off.", "Use another " + it.Name + "?"], () => {
        this.save.TakeItem(id); this.save.repelSteps = it.Steps; this.Save();
        this.ShowDialog("", ["You used the " + it.Name + "."], null);
      }, null);
      return;
    }
    this.Toast("The Repel Spray wore off.");
  },

  // ---------------- Dr. Hazel rates your MonDex ----------------
  DexRating() {
    const caught = this.save.caughtIds.length, seen = this.save.seenIds.length;
    const total = Dex.Species.filter((s) => !s.Legendary).length;
    const verdict =
      caught < 10 ? "You're just getting started! Walk through tall grass and you'll meet all kinds of MonCubs." :
      caught < 25 ? "Good progress! Try fishing and surfing too. Some MonCubs only live in the water." :
      caught < 50 ? "Impressive! You're becoming a real researcher. Different routes have different MonCubs." :
      caught < 100 ? "Wonderful! Don't forget that evolving MonCubs fills in the MonDex as well." :
      caught < total ? "Remarkable! There are only a few left. Check every route, rod and cave!" :
      "You've caught every MonCub in the region! I can hardly believe it. Here, this certificate is yours. Congratulations!";
    return ["Let's see your MonDex...", "You've seen " + seen + " MonCubs and caught " + caught + ".", verdict];
  },

  // ---------------- Hall of Fame and credits ----------------
  StartEnding() {
    const d = new Date(), pad = (n) => String(n).padStart(2, "0");
    let entry = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "|";
    for (const c of this.save.party) entry += c.Name + " Lv" + c.level + ";";
    if (!this.save.hallOfFame) this.save.hallOfFame = [];
    this.save.hallOfFame.push(entry);
    this.Save();
    this.endT = 0; this.endPhase = 0; this.musicOverride = "victory"; this.mode = Mode.Ending;
  },
  UpdateEnding(kb) {
    const held = kb.spaceKey.isPressed || kb.enterKey.isPressed;
    this.endT += Time.deltaTime * (this.endPhase === 1 && held ? 4 : 1);
    const press = kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame;
    const hofLen = 1.8 * this.save.party.length + 2.5;
    if (this.endPhase === 0 && this.endT > hofLen && press) { this.endPhase = 1; this.endT = 0; this.musicOverride = "credits"; }
    else if (this.endPhase === 1 && this.endT > Credits.length * 1.1 + 9 && press) this.FinishEnding();
  },
  FinishEnding() {
    this.musicOverride = ""; this.mode = Mode.World;
    this.LoadMap(World.StartMap, new Vector2Int(World.StartX, World.StartY), 0);
    this.save.healMap = World.StartMap; this.save.healX = World.StartX; this.save.healY = World.StartY;
    this.Save();
    this.ShowDialog("Mom", ["Welcome home, Champion! I watched the whole thing on TV. I'm so proud of you!", "Your MonCubs look tired. Rest up, then go see the world again. There's still so much out there!"], null);
  },
  DrawEnding(vw) {
    const t = this.endT, party = this.save.party, n = party.length;
    if (this.endPhase === 0) {
      for (let i = 0; i < 18; i++) this.Fill(new Rect(0, i * 30, vw, 31), lerpColor(new Color(0.18, 0.12, 0.02, 1), new Color(0.05, 0.03, 0.01, 1), i / 17));
      GUI.Label(new Rect(0, 30, vw, 50), "<size=34><b><color=#FFD54F>HALL OF FAME</color></b></size>", this.labelCenter);
      const shown = Math.min(n, Math.floor(t / 1.8) + 1), mid = GUIStyle.from(this.small, { alignment: TextAnchor.MiddleCenter });
      for (let i = 0; i < shown; i++) {
        const c = party[i], x = vw / 2 - n * 75 + i * 150 + 75, y = 140 + (i % 2) * 40;
        const s = 120 * Mathf.Clamp01((t - i * 1.8) / 0.4);
        GUI.DrawTexture(new Rect(x - s / 2, y + 60 - s / 2, s, s), this.Front(c));
        GUI.Label(new Rect(x - 75, y + 128, 150, 26), "<b>" + c.Name + "</b>" + c.GenderTag + (c.shiny ? " <color=#FFD54F>★</color>" : ""), mid);
        GUI.Label(new Rect(x - 75, y + 150, 150, 24), "Lv " + c.level, mid);
      }
      if (t > 1.8 * n + 0.6) {
        GUI.Label(new Rect(0, 400, vw, 30), "Congratulations, " + this.save.playerName + "! Welcome to the Hall of Fame!", this.labelCenter);
        GUI.Label(new Rect(0, 432, vw, 26), "<size=14>Hall of Fame entry #" + this.save.hallOfFame.length + "</size>", this.labelCenter);
        if (Math.floor(Time.time * 2) % 2 === 0) GUI.Label(new Rect(0, 480, vw, 26), "<size=14>Press A / Space to go on</size>", this.labelCenter);
      }
      return;
    }
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.03, 0.03, 0.08, 1));
    for (let i = 0; i < 6; i++) {
      const id = (i * 53 + 7) % Dex.Species.length, x = ((t * 40 + i * 260) % (vw + 200)) - 100, y = 60 + (i % 3) * 150, old = GUI.color;
      GUI.color = new Color(1, 1, 1, 0.25); GUI.DrawTexture(new Rect(x, y, 90, 90), this.Front(id)); GUI.color = old;
    }
    const y0 = 560 - t * 38;
    for (let i = 0; i < Credits.length; i++) {
      let y = y0 + i * 42;
      if (i === Credits.length - 1) y = Math.max(y, 240);
      if (y > -40 && y < 560) GUI.Label(new Rect(0, y, vw, 40), Credits[i], this.labelCenter);
    }
    if (t > Credits.length * 1.1 + 9 && Math.floor(Time.time * 2) % 2 === 0) GUI.Label(new Rect(0, 480, vw, 26), "<size=14>Press A / Space</size>", this.labelCenter);
  },
});
