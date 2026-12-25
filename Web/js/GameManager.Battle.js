// Port of GameManager.Battle.cs (wild, trainer, Gym and Champion battles) and the battle screen + Satchel from GameManager.UI.cs.
import { Mathf, Random, Time, Vector2, Vector2Int, Color, Rect, GUI, GUIStyle, TextAnchor, StartCoroutine, WaitForSeconds } from "./engine.js";
import { Dex, Creature, ElementType, ElementTypeNames } from "./GameData.js";
import { World } from "./WorldData.js";
import { Items, ItemKind } from "./Items.js";
import { GameManager, Mode, AdvancePressed, ItemName, TileCenter } from "./GameManager.js";
import { CatchPhase } from "./GameManager.Fx.js";
import { BattleFormat, FormatFor } from "./GameManager.Multi.js";

export const Menu = { Main: 0, Fight: 1, Swap: 2, Bag: 3, BagTarget: 4 };
const BagTabs = ["Orbs", "Medicine", "Berries", "Battle", "Items", "LMs", "Treasure", "Key"];
const TN = (t) => ElementTypeNames[t];
export const Stage = (s) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
const IsStatusEffect = (e) => ["brn", "psn", "par", "slp", "frz"].includes(e);
const StatLabel = (s) => (s === "atk" ? "Attack" : s === "def" ? "Defense" : s === "spd" ? "Speed" : "focus");
const HasType = (c, t) => c.Species.Type === t || (c.Species.HasType2 && c.Species.Type2 === t);
const pick = (arr) => arr[Random.Range(0, arr.length)];

export function StatusTag(st) {
  return { brn: "  <color=#FF7043><b>BRN</b></color>", psn: "  <color=#BA68C8><b>PSN</b></color>", par: "  <color=#FFD54F><b>PAR</b></color>",
    slp: "  <color=#90A4AE><b>SLP</b></color>", frz: "  <color=#81D4FA><b>FRZ</b></color>" }[st] || "";
}
function StageTags(a, d, s, c) {
  const t = (n, v) => (v === 0 ? "" : v > 0 ? " <color=#7CFF7C>" + n + "+" + v + "</color>" : " <color=#FF9A9A>" + n + v + "</color>");
  return (t("ATK", a) + t("DEF", d) + t("SPD", s) + (c > 0 ? " <color=#FFB74D>CRIT+</color>" : "")).trim();
}
function TabOf(k) {
  switch (k) {
    case ItemKind.Orb: return 0;
    case ItemKind.Medicine: case ItemKind.Revive: case ItemKind.Vitamin: case ItemKind.Treat: return 1;
    case ItemKind.Berry: return 2;
    case ItemKind.Battle: return 3;
    case ItemKind.LM: return 5;
    case ItemKind.Valuable: return 6;
    case ItemKind.Key: return 7;
    default: return 4;
  }
}
function CanUseFromBag(d) { return [ItemKind.Medicine, ItemKind.Revive, ItemKind.Treat, ItemKind.Vitamin, ItemKind.Berry, ItemKind.Evolution, ItemKind.LM, ItemKind.Field, ItemKind.Key].includes(d.Kind); }
export function SizeOf(c) { return Mathf.Clamp(c.Species.Size, 0.85, 1.3); }
// What the foe does. Wild MonCubs pick a sensible move at random. Trainers think, like Gen 3-5's trainer AI:
// they usually pick the move that hurts most (type, STAB, their stronger attacking stat), and the big names
// (Gym Leaders, the rival, the Elite Four, the Champion) heal once with a Hyper Potion when they're in trouble.
export const FoeHealsAction = "*heal";
Object.assign(GameManager.prototype, {
  FoeAction(foe, target) {
    const t = this.trainer;
    if (t && !this.foeHealed && foe.hp > 0 && foe.hp <= Math.trunc(foe.MaxHp / 4) && !this.towerRun && !this.InSafari
        && (t.D.kind === "leader" || t.D.kind === "champion" || this.IsRival(t.D)) && Random.value < 0.8) return FoeHealsAction;
    if (!t || Random.value < 0.2) return FoeMove(foe, target);
    let best = null, bestScore = -1;
    for (const m of foe.KnownMoves()) {
      const d = Dex.Moves.get(m);
      if (d.IsStatus) continue;
      let eff = Dex.Effectiveness(d.Type, target.Species);
      if (d.Type === ElementType.Ground && (target.held === "float_balloon" || target.Ability === "levitate")) eff = 0;
      const stab = foe.Species.Type === d.Type || (foe.Species.HasType2 && foe.Species.Type2 === d.Type) ? 1.5 : 1;
      const ratio = d.Special ? foe.SAtk / Math.max(1, target.SDef) : foe.Atk / Math.max(1, target.Def);
      const score = d.Power * eff * stab * ratio * (d.Accuracy / 100);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (!best || bestScore <= 0) return FoeMove(foe, target);
    return best;
  },
  *FoeHeals() {
    this.foeHealed = true;
    this.Enemy.hp = Math.min(this.Enemy.MaxHp, this.Enemy.hp + 120);
    if (this.Sfx) this.Sfx("heal");
    yield this.Say(this.trainer.D.name + " used a Hyper Potion!");
    yield this.Say("Foe " + this.Enemy.Name + "'s HP was restored!");
  },
});

function FoeMove(foe, target) {
  const moves = foe.KnownMoves(), good = [];
  for (const m of moves) {
    const d = Dex.Moves.get(m);
    if (d.IsStatus) {
      if (d.Effect === "heal" && foe.hp > foe.MaxHp * 0.6) continue;
      if (IsStatusEffect(d.Effect) && target.status !== "") continue;
      if (Random.value < 0.6) continue;
    } else if (Dex.Effectiveness(d.Type, target.Species) === 0) continue;
    good.push(m);
  }
  return good.length === 0 ? pick(moves) : pick(good);
}
let forceShiny = false;
function CreateWild(id, level) {
  let guard = 0;
  while (Dex.Species[id].EvolvesTo >= 0 && level >= Dex.Species[id].EvolveLevel && guard++ < 3) id = Dex.Species[id].EvolvesTo;
  const c = Creature.Create(id, level);
  c.shiny = Random.Range(0, Creature.ShinyOdds) === 0 || forceShiny;
  forceShiny = false;
  return c;
}
function GymLM(theme) {
  if (!theme || !theme.startsWith("gym_")) return null;
  const ty = theme.substring(4).toLowerCase();
  let best = null;
  for (const d of Items.All) {
    if (d.Kind !== ItemKind.LM || !Dex.Moves.has(d.Move)) continue;
    const m = Dex.Moves.get(d.Move);
    if (TN(m.Type).toLowerCase() !== ty) continue;
    if (!best || m.Power > Dex.Moves.get(best.Move).Power) best = d;
  }
  return best;
}

function AbilityPower(atk, def, mv, mult) {
  let m = 1;
  const a = atk.Ability, d = def.Ability, low = atk.hp * 3 <= atk.MaxHp;
  if (low && ((a === "blaze_heart" && mv.Type === ElementType.Fire) || (a === "tide_heart" && mv.Type === ElementType.Water) || (a === "leaf_heart" && mv.Type === ElementType.Grass))) m *= 1.5;
  if (a === "iron_fist") m *= 1.2;
  if (d === "thick_fur" && (mv.Type === ElementType.Fire || mv.Type === ElementType.Ice)) m *= 0.5;
  if (d === "solid_rock" && mult > 1) m *= 0.75;
  if (d === "scales" && def.hp === def.MaxHp) m *= 0.5;
  return m;
}

Object.assign(GameManager.prototype, {
  ForceShiny() { forceShiny = true; },
  InitBattle() {
    if (this.enemyTeam) return;
    Object.assign(this, { menu: Menu.Main, enemyTeam: [], enemyIdx: 0, activeIdx: 0, turnCount: 0, trainer: null, busy: false, forcedSwap: false, thrownOrb: "catch_orb", battleText: "",
      dispEnemyHp: 0, dispPlayerHp: 0, enemyShake: 0, playerShake: 0, enemyIntro: 0, playerIntro: 0, evolving: false, evoFrom: 0, evoTo: 0, evoT: 0,
      stAtk: 0, stDef: 0, stSpd: 0, stCrit: 0, enAtk: 0, enDef: 0, enSpd: 0, enCrit: 0, aimOn: false, mistOn: false, flinchP: false, flinchE: false, turnStop: false,
      encounterMethod: "grass", catchPhase: CatchPhase.None, catchT: 0, catchDur: 1, sparkE: -1, sparkP: -1, fx: null, fxT: 0, fxDur: 1, fxFromPlayer: false,
      faintE: 0, faintP: 0, cE: new Vector2(), cP: new Vector2(), sizeEDraw: 200, sizePDraw: 220,
      bagTab: 0, bagSel: null, bagInBattle: false, bagPickTarget: false, bagMsg: "", bagAction: "", lmForget: -1, bagScroll: Vector2.zero });
  },
  get_Enemy() { return this.enemyIdx < this.enemyTeam.length ? this.enemyTeam[this.enemyIdx] : null; },

  UpdateBattle() {
    const e = this.Enemy;
    if (!e) return;
    if (this.format && this.format !== BattleFormat.Single) this.UpdateMulti();
    this.UpdateLowHp();
    const dt = Time.deltaTime;
    this.dispEnemyHp = Mathf.MoveTowards(this.dispEnemyHp, e.hp, dt * 60);
    this.dispPlayerHp = Mathf.MoveTowards(this.dispPlayerHp, this.Active.hp, dt * 60);
    this.enemyShake = Math.max(0, this.enemyShake - dt);
    this.playerShake = Math.max(0, this.playerShake - dt);
    const eIn = this.enemyIntro < 1, pIn = this.playerIntro < 1;
    this.enemyIntro = Mathf.MoveTowards(this.enemyIntro, 1, dt * (this.trainer ? 1.5 : 2.2));
    if (!this.playerHeld) this.playerIntro = Mathf.MoveTowards(this.playerIntro, 1, dt * 1.5);
    if (eIn && this.enemyIntro >= 1) this.Cry(e);
    if (pIn && this.playerIntro >= 1 && !this.playerHeld) this.Cry(this.Active);
    if (eIn && this.enemyIntro >= 1 && e.shiny) { this.sparkE = 0; this.Sfx("shiny"); }
    if (pIn && this.playerIntro >= 1 && this.Active.shiny) { this.sparkP = 0; this.Sfx("shiny"); }
    if (this.sparkE >= 0) this.sparkE += dt;
    if (this.sparkP >= 0) this.sparkP += dt;
    if (this.catchPhase !== CatchPhase.None) this.catchT += dt;
    if (this.evolving) this.evoT += dt;
  },

  // ---------------- starting battles ----------------
  TryWildBattle(tile) {
    this.InitBattle();
    const z = World.Cur.Zones.get(tile);
    if (!z || z.Pool.length === 0) return false;
    const lvl = Random.Range(z.MinLevel, z.MaxLevel + 1), lead = this.save.party.find((c) => !c.Fainted);
    if (this.save.repelSteps > 0 && lead && lvl < lead.level) return false;
    this.enemyTeam = [CreateWild(pick(z.Pool), lvl)];
    this.enemyIdx = 0; this.trainer = null;
    this.BeginBattle(); this.encounterMethod = "grass";
    StartCoroutine(this.Intro("A wild " + this.Enemy.Name + " appeared!"));
    return true;
  },
  TryWaterBattle(method) {
    if (method === "surf" && this.TryRoamer()) return true;
    this.InitBattle();
    const z = World.Cur.WaterZones.get(method);
    if (!z || z.Pool.length === 0) return false;
    const lvl = Random.Range(z.MinLevel, z.MaxLevel + 1), lead = this.save.party.find((c) => !c.Fainted);
    if (method === "surf" && this.save.repelSteps > 0 && lead && lvl < lead.level) return false;
    this.enemyTeam = [CreateWild(pick(z.Pool), lvl)];
    this.enemyIdx = 0; this.trainer = null;
    this.BeginBattle(); this.encounterMethod = method;
    StartCoroutine(this.Intro(method === "surf" ? "A wild " + this.Enemy.Name + " popped out of the water!" : "You hooked a wild " + this.Enemy.Name + "!"));
    return true;
  },
  StartTrainerBattle(n) {
    this.InitBattle();
    this.enemyTeam = n.D.team.map((s) => Creature.Create(this.RivalSpecies(s.id), this.rematchBattle ? this.RematchLevel(s.level) : s.level));   // the rival's partner depends on yours
    this.rematchBattle = false;
    if (this.enemyTeam.length === 0) return;
    this.enemyIdx = 0; this.trainer = n;
    this.format = FormatFor(n.D);
    this.BeginBattle(); this.encounterMethod = "trainer";
    if (this.format !== BattleFormat.Single) { this.MultiBegin(); StartCoroutine(this.MultiIntro()); return; }
    StartCoroutine(this.Intro(n.D.name + " sent out " + this.Enemy.Name + "!"));
  },
  StartLegendBattle(n) {
    this.InitBattle();
    if (!n.D.team || n.D.team.length === 0) return;
    this.enemyTeam = [Creature.Create(n.D.team[0].id, n.D.team[0].level)];
    this.enemyIdx = 0; this.trainer = null; this.legendFight = n.D;
    this.BeginBattle(); this.encounterMethod = "legend";
    StartCoroutine(this.Intro(this.Enemy.Name + " appeared!"));
  },
  BeginBattle() {
    this.activeIdx = this.save.party.findIndex((c) => !c.Fainted);
    if (this.activeIdx < 0) { for (const p of this.save.party) p.Heal(); this.activeIdx = 0; }
    this.fought = [this.activeIdx];
    this.save.MarkSeen(this.Enemy.speciesId);
    this.dispEnemyHp = this.Enemy.hp; this.dispPlayerHp = this.Active.hp;
    this.enemyIntro = this.trainer ? -1.2 : 0;   // a trainer stands on the platform first, then throws
    this.playerIntro = -1; this.playerHeld = true;   // you're on screen until "Go, ...!"
    this.faintE = 0; this.faintP = 0; this.fx = null;
    this.battleWeather = this.AreaWeather();
    this.foeHealed = false;
    this.safariCatch = this.safariFlee = 1;
    this.ResetFoeBoosts();
    this.aimOn = this.mistOn = this.flinchP = this.flinchE = false;
    this.menu = Menu.Main; this.forcedSwap = false;
    this.catchPhase = CatchPhase.None; this.sparkE = this.sparkP = -1;
    this.musicOverride = ""; this.evolving = false; this.turnCount = 0;
    this.ResetBoosts();
    this.busy = true;
    this.mode = Mode.Battle;
    this.StartTransition();
  },
  ResetBoosts() { this.stAtk = this.stDef = this.stSpd = this.stCrit = 0; },
  ResetFoeBoosts() { this.enAtk = this.enDef = this.enSpd = this.enCrit = 0; },
  *Intro(first) {
    yield this.PlayTransition();
    yield this.Say(first);
    this.playerHeld = false; this.playerIntro = -0.35;
    yield this.Say("Go, " + this.Active.Name + "!");
    if (this.battleWeather) yield this.Say(this.battleWeather === "rain" ? "Rain is falling." : this.battleWeather === "sun" ? "The sunlight is harsh." : "Hail is falling.");
    yield this.EntryAbility(false);   // once both are out, like Intimidate
    yield this.EntryAbility(true);
    this.EndTurn();
  },
  *Say(text) {
    this.battleText = text;
    let t = 0;
    const hold = this.save.textSpeed === 0 ? 2.3 : this.save.textSpeed === 2 ? 0.9 : 1.6;
    while (t < hold) { t += Time.deltaTime; if (t > 0.25 && AdvancePressed()) break; yield null; }
  },
  EndTurn() {
    if (this.multiActing) return;           // a Double/Triple/Rotation turn carries on by itself
    if (this.format && this.format !== BattleFormat.Single) { this.MultiCommandStart(); return; }
    this.busy = false; this.menu = Menu.Main; this.turnCount++; this.battleText = "What will " + this.Active.Name + " do?"; },
  EndBattle() {
    this.format = BattleFormat.Single; this.multiActing = false; this.multiReplace = -1; this.pairOf = null;
    if (this.legendFight && ((this.Enemy && this.Enemy.Fainted) || this.caughtThisBattle)) this.SetFlag(this.legendFight.setFlag);
    this.legendFight = null; this.caughtThisBattle = false; this.roaming = false;
    this.enemyTeam = []; this.trainer = null;
    this.catchPhase = CatchPhase.None; this.musicOverride = ""; this.evolving = false; this.busy = false;
    this.ResetBoosts();
    this.mode = Mode.World;
    this.Save();
    this.RefreshStory();
    if (this.endingNext) { this.endingNext = false; this.StartEnding(); return; }   // the Hall of Fame follows the Champion battle
    this.AfterBattleChecks();   // e.g. "Give a nickname to the caught ...?"
  },
  FoeName(c) { return !this.trainer ? "Wild " + c.Name : "Foe " + c.Name; },
  SideName(player) { return player ? this.Active.Name : this.FoeName(this.Enemy); },

  // ---------------- stats in battle ----------------
  GetStage(player, stat) {
    switch (stat) { case "atk": return player ? this.stAtk : this.enAtk; case "def": return player ? this.stDef : this.enDef; case "spd": return player ? this.stSpd : this.enSpd; default: return player ? this.stCrit : this.enCrit; }
  },
  SetStage(player, stat, v) {
    const k = { atk: "Atk", def: "Def", spd: "Spd" }[stat] || "Crit";
    this[(player ? "st" : "en") + k] = v;
  },
  *ChangeStage(player, stat, delta) {
    if (delta < 0 && player && this.mistOn) { yield this.Say("The mist protects " + this.Active.Name + "!"); return; }
    const cur = this.GetStage(player, stat), lo = stat === "crit" ? 0 : -6, hi = stat === "crit" ? 3 : 6, nv = Mathf.Clamp(cur + delta, lo, hi), who = this.SideName(player);
    if (nv === cur) { yield this.Say(who + "'s " + StatLabel(stat) + " won't go any " + (delta > 0 ? "higher" : "lower") + "!"); return; }
    this.SetStage(player, stat, nv);
    if (stat === "crit") yield this.Say(who + " is getting pumped!");
    else yield this.Say(who + "'s " + StatLabel(stat) + (delta > 0 ? (delta > 1 ? " rose sharply!" : " rose!") : delta < -1 ? " harshly fell!" : " fell!"));
    const c = player ? this.Active : this.Enemy;
    if (nv < cur && c.held === "calming_herb") {
      for (const st of ["atk", "def", "spd"]) if (this.GetStage(player, st) < 0) this.SetStage(player, st, 0);
      c.held = "";
      yield this.Say(who + " used its Calming Herb to return its stats to normal!");
    }
  },
  // ---- weather in battle (from the area: rain in marshes, harsh sun in volcanic places, hail in the snow) ----
  AreaWeather() {
    if (!World.Cur || World.Cur.kind !== "outdoor") return "";
    return { marsh: "rain", volcanic: "sun", snow: "hail" }[World.Cur.theme] || "";
  },
  WeatherPower(t) {
    if (this.battleWeather === "rain") return t === ElementType.Water ? 1.5 : t === ElementType.Fire ? 0.5 : 1;
    if (this.battleWeather === "sun") return t === ElementType.Fire ? 1.5 : t === ElementType.Water ? 0.5 : 1;
    return 1;
  },
  // ---- abilities in battle ----
  *HitAbilities(atk, def, playerSide) {
    if (!atk.Fainted && atk.status === "") {
      const d = def.Ability;
      if (d === "static" && Random.value < 0.3) { yield this.Say(this.SideName(!playerSide) + "'s Static!"); yield this.TryStatus(atk, "par", playerSide, false); }
      else if (d === "flame_body" && Random.value < 0.3) { yield this.Say(this.SideName(!playerSide) + "'s Flame Body!"); yield this.TryStatus(atk, "brn", playerSide, false); }
      else if (d === "frost_body" && Random.value < 0.1) { yield this.Say(this.SideName(!playerSide) + "'s Frost Body!"); yield this.TryStatus(atk, "frz", playerSide, false); }
    }
    if (!def.Fainted && def.status === "" && atk.Ability === "poison_touch" && Random.value < 0.3) { yield this.Say(this.SideName(playerSide) + "'s Poison Touch!"); yield this.TryStatus(def, "psn", !playerSide, false); }
  },
  *EntryAbility(player) {
    const c = player ? this.Active : this.Enemy;
    if (!c || c.Fainted) return;
    const a = c.Ability;
    if (a !== "glare" && a !== "eerie_aura" && a !== "awe") return;
    yield this.Say(this.SideName(player) + "'s " + c.AbilityName + "!");
    if (a === "glare" || a === "awe") yield this.ChangeStage(!player, "atk", -1);
    if (a === "eerie_aura" || a === "awe") yield this.ChangeStage(!player, "spd", -1);
  },
  EffSpd(c, player) { let s = c.Spd * Stage(this.GetStage(player, "spd")); if (c.status === "par") s *= 0.5; if (c.held === "dash_scarf") s *= 1.5; if (c.Ability === "swift") s *= 1.5; return s; },

  // ---------------- turns ----------------
  *UseMove(move) {
    this.busy = true; this.menu = Menu.Main;
    const me = this.Active, foe = this.Enemy;
    if (move !== "Struggle") me.UsePP(move);
    const foeMove = this.FoeAction(foe, me);
    this.flinchP = this.flinchE = false;
    if (foeMove === FoeHealsAction) {
      // using an item comes before any move
      yield this.FoeHeals();
      yield this.Attack(me, foe, move, true); yield this.ResolveFaints(); if (this.turnStop) return;
      yield this.EndOfTurn(); yield this.ResolveFaints(); if (this.turnStop) return;
      this.EndTurn();
      return;
    }
    const pp = Dex.Moves.get(move).Priority, ep = Dex.Moves.get(foeMove).Priority;
    let meFirst;
    if (pp !== ep) meFirst = pp > ep;
    else {
      const qp = me.held === "swift_charm" && Random.value < 0.2, qe = foe.held === "swift_charm" && Random.value < 0.2;
      const ms = this.EffSpd(me, true), fs = this.EffSpd(foe, false);
      meFirst = qp !== qe ? qp : ms > fs || (Math.abs(ms - fs) < 1e-6 && Random.value < 0.5);
    }
    const order = meFirst ? [[me, foe, move, true], [foe, me, foeMove, false]] : [[foe, me, foeMove, false], [me, foe, move, true]];
    for (const o of order) { yield this.Attack(...o); yield this.ResolveFaints(); if (this.turnStop) return; }
    yield this.EndOfTurn();
    yield this.ResolveFaints(); if (this.turnStop) return;
    this.EndTurn();
  },
  *FoeTurn() {
    if (this.multiActing) return;      // in a Double/Triple/Rotation battle every foe acts in the turn order
    if (this.RoamerFlees()) { yield this.RoamerRun(); return; }
    this.flinchP = this.flinchE = false;
    const act = this.FoeAction(this.Enemy, this.Active);
    if (act === FoeHealsAction) yield this.FoeHeals();
    else yield this.Attack(this.Enemy, this.Active, act, false);
    yield this.ResolveFaints(); if (this.turnStop) return;
    yield this.EndOfTurn();
    yield this.ResolveFaints(); if (this.turnStop) return;
    this.EndTurn();
  },
  *ResolveFaints() {
    this.turnStop = false;
    if (this.Enemy && this.Enemy.Fainted) {
      this.turnStop = true;
      yield this.EnemyFainted();
      if (this.mode === Mode.Battle && this.Enemy && this.Active.Fainted) yield this.PlayerFainted();
      return;
    }
    if (this.Active.Fainted) { this.turnStop = true; yield this.PlayerFainted(); }
  },
  *EndOfTurn() {
    for (let side = 0; side < 2; side++) yield this.EndOfTurnSide(side === 0);
  },
  // one side's end of turn: hail, burns and poison, Regrow, held items and berries
  *EndOfTurnSide(player) {
    const c = player ? this.Active : this.Enemy;
    if (!c || c.Fainted) return;
    const who = this.SideName(player);
    if (this.battleWeather === "hail" && !(c.Species.Type === ElementType.Ice || (c.Species.HasType2 && c.Species.Type2 === ElementType.Ice))) {
      c.hp = Math.max(0, c.hp - Math.max(1, Math.trunc(c.MaxHp / 16))); this.Shake(player); yield this.Say(who + " is buffeted by the hail!");
      if (c.Fainted) { if (this.BattleAnimsOn) yield this.Faint(!player); yield this.Say(who + " fainted!"); return; }
    }
    if (c.status === "brn") { c.hp = Math.max(0, c.hp - Math.max(1, Math.trunc(c.MaxHp / 16))); this.Shake(player); yield this.Say(who + " is hurt by its burn!"); }
    else if (c.status === "psn") { c.hp = Math.max(0, c.hp - Math.max(1, Math.trunc(c.MaxHp / 8))); this.Shake(player); yield this.Say(who + " is hurt by poison!"); }
    if (c.Fainted) { if (this.BattleAnimsOn) yield this.Faint(!player); yield this.Say(who + " fainted!"); return; }
    if (c.Ability === "regrow" && c.hp < c.MaxHp) { c.hp = Math.min(c.MaxHp, c.hp + Math.max(1, Math.trunc(c.MaxHp / 16))); yield this.Say(who + " restored a little HP with Regrow!"); }
    if (c.held === "snack_pouch" && c.hp < c.MaxHp) { c.hp = Math.min(c.MaxHp, c.hp + Math.max(1, Math.trunc(c.MaxHp / 16))); yield this.Say(who + " restored a little HP with its Snack Pouch!"); }
    yield this.CheckBerry(c, player);
  },
  Shake(player) { if (player) this.playerShake = 0.4; else this.enemyShake = 0.4; },
  *CheckBerry(c, player) {
    if (!c || c.Fainted || !c.held) return;
    const b = Items.Get(c.held);
    if (!b || b.Kind !== ItemKind.Berry) return;
    const who = this.SideName(player);
    if (b.Trigger === "status" && c.status !== "" && (b.Cure === "all" || b.Cure === c.status)) {
      const was = Creature.StatusName(c.status);
      c.status = ""; c.sleepTurns = 0; c.held = "";
      yield this.Say(who + " ate its " + b.Name + " and is no longer " + was + "!");
    } else if ((b.Trigger === "half" && c.hp <= Math.trunc(c.MaxHp / 2)) || (b.Trigger === "pinch" && c.hp <= Math.trunc(c.MaxHp / 4))) {
      c.held = "";
      if (b.Heal !== 0) {
        const amt = b.Heal > 0 ? b.Heal : Math.max(1, Math.trunc((c.MaxHp * -b.Heal) / 100));
        c.hp = Math.min(c.MaxHp, c.hp + amt);
        yield this.Say(who + " ate its " + b.Name + " and restored HP!");
      } else if (b.Stat) {
        yield this.Say(who + " ate its " + b.Name + "!");
        if (b.Stat === "random") yield this.ChangeStage(player, pick(["atk", "def", "spd"]), 2);
        else yield this.ChangeStage(player, b.Stat, b.Stat === "crit" ? 2 : 1);
      }
    }
  },
  *TryStatus(target, st, targetIsPlayer, fromStatusMove) {
    const who = this.SideName(targetIsPlayer);
    if (target.status !== "") { if (fromStatusMove) yield this.Say("But it failed! " + who + " is already " + Creature.StatusName(target.status) + "."); return; }
    const T = ElementType, has = (t) => HasType(target, t);
    const immune = (st === "brn" && has(T.Fire)) || (st === "psn" && (has(T.Poison) || has(T.Steel))) || (st === "par" && has(T.Electric)) || (st === "frz" && has(T.Ice));
    if (immune) { if (fromStatusMove) yield this.Say("It doesn't affect " + who + "..."); return; }
    if ((st === "slp" || st === "par") && target.Ability === "mind_guard") { if (fromStatusMove) yield this.Say(who + "'s Mind Guard protects it!"); return; }
    target.status = st;
    if (st === "slp") target.sleepTurns = Random.Range(1, 4);
    yield this.Say(who + { brn: " was burned!", psn: " was poisoned!", par: " is paralyzed! It may be unable to move!", slp: " fell asleep!", frz: " was frozen solid!" }[st]);
    yield this.CheckBerry(target, targetIsPlayer);
  },
  *ApplyEffect(mv, atk, def, playerSide, dealt) {
    const e = mv.Effect, roll = mv.IsStatus || mv.Chance >= 100 || Random.Range(0, 100) < mv.Chance, who = this.SideName(playerSide), amt = Math.max(1, mv.Amount);
    switch (e) {
      case "brn": case "psn": case "par": case "slp": case "frz": if (!def.Fainted && roll) yield this.TryStatus(def, e, !playerSide, mv.IsStatus); break;
      case "flinch": if (!def.Fainted && roll) { if (playerSide) this.flinchE = true; else this.flinchP = true; } break;
      case "atk+": case "def+": case "spd+": case "crit+": if (roll) yield this.ChangeStage(playerSide, e.substring(0, e.length - 1), amt); break;
      case "bulk": yield this.ChangeStage(playerSide, "atk", amt); yield this.ChangeStage(playerSide, "def", amt); break;
      case "dance": yield this.ChangeStage(playerSide, "atk", amt); yield this.ChangeStage(playerSide, "spd", amt); break;
      case "foeatk-": case "foedef-": case "foespd-": if (!def.Fainted && roll) yield this.ChangeStage(!playerSide, e.substring(3, 6), -amt); break;
      case "heal":
        if (atk.hp >= atk.MaxHp) { yield this.Say("But " + who + "'s HP is already full!"); break; }
        atk.hp = Math.min(atk.MaxHp, atk.hp + Math.trunc(atk.MaxHp / 2));
        yield this.Say(who + " restored its HP!");
        break;
      case "drain": if (dealt > 0 && atk.hp < atk.MaxHp) { atk.hp = Math.min(atk.MaxHp, atk.hp + Math.max(1, Math.trunc(dealt / 2))); yield this.Say(who + " drained the foe's energy!"); } break;
      case "recoil": if (dealt > 0) { atk.hp = Math.max(0, atk.hp - Math.max(1, Math.trunc((dealt * mv.Chance) / 100))); this.Shake(playerSide); yield this.Say(who + " is hit with recoil!"); } break;
    }
  },
  *Attack(atk, def, moveName, playerSide) {
    const mv = Dex.Moves.get(moveName), an = this.SideName(playerSide), dn = this.SideName(!playerSide);
    if (atk.status === "slp") {
      if (atk.sleepTurns > 0) { atk.sleepTurns--; yield this.Say(an + " is fast asleep."); return; }
      atk.status = ""; yield this.Say(an + " woke up!");
    }
    if (atk.status === "frz") {
      if (Random.value < 0.2 || mv.Type === ElementType.Fire) { atk.status = ""; yield this.Say(an + " thawed out!"); }
      else { yield this.Say(an + " is frozen solid!"); return; }
    }
    if (playerSide ? this.flinchP : this.flinchE) { yield this.Say(an + " flinched and couldn't move!"); return; }
    if (atk.status === "par" && Random.value < 0.25) { yield this.Say(an + " is paralyzed! It can't move!"); return; }
    if (!this.quietUse) {
      this.battleText = an + " used " + mv.Name + "!";
      yield new WaitForSeconds(this.BattleAnimsOn ? 0.45 : 0);
      if (!this.BattleAnimsOn) yield this.Say(this.battleText);
    }
    if (!mv.TargetsSelf) {
      const acc = mv.Accuracy + (atk.held === "wide_lens" ? 10 : 0) - (def.held === "haze_dust" ? 10 : 0);
      if (!(playerSide && this.aimOn) && Random.Range(0, 100) >= acc) { yield this.Say("But it missed!"); return; }
    }
    if (!this.quietUse) yield this.PlayFx(mv, playerSide);
    if (mv.IsStatus) { yield this.ApplyEffect(mv, atk, def, playerSide, 0); return; }
    let mult = Dex.Effectiveness(mv.Type, def.Species);
    if (mv.Type === ElementType.Ground && (def.held === "float_balloon" || def.Ability === "levitate")) mult = 0;
    if (mult === 0) { yield this.Say("It doesn't affect " + dn + "..."); return; }
    let held = Items.Get(atk.held), dheld = Items.Get(def.held);
    const notes = [], hits = mv.Effect === "twice" ? 2 : 1, tn = TN(mv.Type);
    let total = 0, landed = 0, anyCrit = false;
    for (let h = 0; h < hits && !def.Fainted; h++) {
      const stab = mv.Type === atk.Species.Type || (atk.Species.HasType2 && mv.Type === atk.Species.Type2) ? (atk.Ability === "adaptable" ? 2 : 1.5) : 1;
      const critStage = Mathf.Clamp(this.GetStage(playerSide, "crit") + (mv.Effect === "highcrit" ? 1 : 0) + (atk.held === "keen_lens" ? 1 : 0) + (atk.Ability === "sharp_eye" ? 1 : 0), 0, 3);
      const crit = Random.value < [0.0625, 0.125, 0.25, 0.5][critStage];
      anyCrit = anyCrit || crit;
      // physical moves: Attack vs Defense (and a burn halves them); special moves: Sp. Atk vs Sp. Def
      let a = (mv.Special ? atk.SAtk : atk.Atk) * Stage(this.GetStage(playerSide, "atk"));
      if (atk.status === "brn" && !mv.Special) a *= 0.5;
      let d = (mv.Special ? def.SDef : def.Def) * Stage(this.GetStage(!playerSide, "def"));
      if (def.held === "growth_vest" && def.CanEvolveAtAll) d *= 1.5;
      const baseDmg = (((2 * atk.level) / 5 + 2) * mv.Power * a) / Math.max(1, d) / 50 + 2;
      let mod = stab * mult * Random.RangeF(0.85, 1) * (crit ? 1.5 : 1) * AbilityPower(atk, def, mv, mult) * this.WeatherPower(mv.Type) * (this.spreadMult || 1);
      if (held) {
        if (held.Boost === tn) mod *= 1.2;
        if (held.Gem === tn) { mod *= 1.5; atk.held = ""; held = null; notes.push("The " + tn + " Gem strengthened " + an + "'s power!"); }
        else if (held.Effect === "lifeorb") mod *= 1.3;
        else if (held.Effect === "power") mod *= 1.2;
        else if (held.Effect === "expert" && mult > 1) mod *= 1.2;
      }
      if (dheld && dheld.Kind === ItemKind.Berry && dheld.Resist === tn && (mult > 1 || mv.Type === ElementType.Normal)) {
        mod *= 0.5; def.held = ""; notes.push(dn + " ate its " + dheld.Name + " to weaken the hit!"); dheld = null;
      }
      let dmg = Math.max(1, Mathf.RoundToInt(baseDmg * mod));
      if (dmg >= def.hp) {
        if (def.Ability === "sturdy" && def.hp === def.MaxHp && def.hp > 1) { dmg = def.hp - 1; notes.push(dn + " endured the hit with Sturdy!"); }
        else if (!playerSide && (def.friendship ?? 70) >= 220 && def.hp > 1 && Random.value < 0.1) { dmg = def.hp - 1; notes.push(def.Name + " hung on so you wouldn't feel sad!"); }
        else if (def.held === "grit_ribbon" && def.hp === def.MaxHp) { dmg = def.hp - 1; def.held = ""; notes.push(dn + " held on using its Grit Ribbon!"); }
        else if (def.held === "tough_headband" && Random.value < 0.1) { dmg = def.hp - 1; notes.push(dn + " hung on using its Tough Headband!"); }
      }
      def.hp = Math.max(0, def.hp - dmg);
      total += dmg; landed++;
      if (def.held === "float_balloon") { def.held = ""; notes.push(dn + "'s Float Balloon popped!"); }
      this.Shake(!playerSide);
      yield new WaitForSeconds(hits > 1 ? 0.35 : 0.5);
    }
    if (def.Fainted && this.BattleAnimsOn) yield this.Faint(playerSide);
    if (hits > 1) yield this.Say("Hit " + landed + " time" + (landed === 1 ? "" : "s") + "!");
    if (anyCrit) yield this.Say("A critical hit!");
    if (mult > 1) yield this.Say("It's super effective!");
    else if (mult < 1) yield this.Say("It's not very effective...");
    for (const n of notes) yield this.Say(n);
    yield this.ApplyEffect(mv, atk, def, playerSide, total);
    if (landed > 0) yield this.HitAbilities(atk, def, playerSide);
    if (!def.Fainted && atk.held === "daunt_crown" && Random.value < 0.1) { if (playerSide) this.flinchE = true; else this.flinchP = true; }
    if (atk.held === "echo_shell" && !atk.Fainted && atk.hp < atk.MaxHp) { atk.hp = Math.min(atk.MaxHp, atk.hp + Math.max(1, Math.trunc(total / 8))); yield this.Say(an + " restored a little HP with its Echo Shell!"); }
    if (atk.held === "power_charm" && !atk.Fainted) { atk.hp = Math.max(0, atk.hp - Math.max(1, Math.trunc(atk.MaxHp / 10))); this.Shake(playerSide); yield this.Say(an + " lost some HP to its Power Charm!"); }
    if (def.held === "spike_helmet" && !atk.Fainted) { atk.hp = Math.max(0, atk.hp - Math.max(1, Math.trunc(atk.MaxHp / 8))); this.Shake(playerSide); yield this.Say(an + " was hurt by " + dn + "'s Spike Helmet!"); }
    if (def.Fainted) yield this.Say(dn + " fainted!");
    else yield this.CheckBerry(def, !playerSide);
    if (atk.Fainted) { if (this.BattleAnimsOn) yield this.Faint(!playerSide); yield this.Say(an + " fainted!"); }
    else yield this.CheckBerry(atk, playerSide);
  },
  *EnemyFainted() {
    const foe = this.Enemy;
    yield this.GiveXp(foe);
    if (this.trainer && this.enemyIdx + 1 < this.enemyTeam.length) {
      this.enemyIdx++;
      this.fought = [this.activeIdx];   // a new foe: only who fights it shares its XP
      this.save.MarkSeen(this.Enemy.speciesId);
      this.dispEnemyHp = this.Enemy.hp; this.enemyIntro = 0; this.faintE = 0;
      this.ResetFoeBoosts();
      yield this.Say(this.trainer.D.name + " sent out " + this.Enemy.Name + "!");
      yield this.EntryAbility(false);
      this.EndTurn();
      return;
    }
    yield this.BattleWon();
  },
  // XP for beating a foe: the one out now, everyone else who fought it, and Share Ribbon holders
  *GiveXp(foe) {
    const gain = foe.level * (this.trainer ? 14 : 10) + 5;
    if (!this.Active.Fainted) {
      const g = this.Active.held === "lucky_charm" ? Math.trunc((gain * 3) / 2) : gain;
      yield this.Say(this.Active.Name + " gained " + g + " XP!");
      const lvBefore = this.Active.level;
      let before = this.StatsOf(this.Active);
      for (const msg of this.Active.GainXp(g)) {
        this.dispPlayerHp = this.Active.hp; yield this.Say(msg);
        if (msg.includes(" grew to level ")) { this.Active.AddFriendship(2); yield this.ShowStatBox(before, this.Active); before = this.StatsOf(this.Active); }
      }
      // like the games, a MonCub only tries to evolve when it levels up (so stopping it with B sticks)
      if (this.Active.level > lvBefore && this.Active.CanEvolve) yield this.Evolve(this.Active);
    }
    // like Gen 5: every MonCub that fought this foe gets the XP too
    for (let i = 0; i < this.save.party.length; i++) {
      const c = this.save.party[i];
      if (i === this.activeIdx || c.Fainted || !this.fought.includes(i)) continue;
      const g = c.held === "lucky_charm" ? Math.trunc(gain * 3 / 2) : gain;
      yield this.Say(c.Name + " gained " + g + " XP!");
      const lv0 = c.level;
      for (const msg of c.GainXp(g)) { yield this.Say(msg); if (msg.includes(" grew to level ")) c.AddFriendship(2); }
      if (c.level > lv0 && c.CanEvolve) yield this.Evolve(c);
    }
    for (let i = 0; i < this.save.party.length; i++) {
      const c = this.save.party[i];
      if (i === this.activeIdx || c.Fainted || c.held !== "share_ribbon" || this.fought.includes(i)) continue;
      yield this.Say(c.Name + " gained " + Math.trunc(gain / 2) + " XP from its Share Ribbon!");
      for (const msg of c.GainXp(Math.trunc(gain / 2))) yield this.Say(msg);
    }
  },
  // the last foe is down: rewards, badges, the Champion's title, then back to the world
  *BattleWon() {
    this.musicOverride = "victory";
    if (this.trainer) {
      const d = this.trainer.D;
      yield this.Say("You defeated " + d.name + "!");
      yield this.Say(d.name + ': "' + d.defeat + '"');
      if (!this.save.defeated.includes(d.id)) this.save.defeated.push(d.id);
      if (this.pairOf) for (const pn of this.pairOf) if (!this.save.defeated.includes(pn.D.id)) this.save.defeated.push(pn.D.id);
      if (d.setFlag) this.SetFlag(d.setFlag);
      if (d.reward > 0) {
        const r = this.save.party.some((c) => c.held === "coin_charm") ? d.reward * 2 : d.reward;
        this.save.coins += r;
        yield this.Say("You got " + r + " Coins for winning!");
      }
      if (d.kind === "leader" && d.badge >= 0 && !this.save.badges.includes(d.badge)) {
        this.save.badges.push(d.badge);
        yield this.Say("You received the " + World.BadgeNames[d.badge] + "!");
        if (this.save.badges.length === 1) { this.save.AddItem("super_orb", 5); yield this.Say("The Leader also gave you 5 Super Orbs!"); }
        if (this.save.badges.length === 4) { this.save.AddItem("ultra_orb", 3); yield this.Say("The Leader also gave you 3 Ultra Orbs!"); }
        if (this.save.badges.length === 5 && this.save.Count("sky_whistle") === 0) {
          this.save.AddItem("sky_whistle", 1);
          yield this.Say("The Leader also gave you the Sky Whistle!");
          yield this.Say("Blow it outdoors to fly to any town you've been to. Open the Town Map (N) and pick a town!");
        }
        const lm = GymLM(World.Cur.theme);
        if (lm && this.save.Count(lm.Id) === 0) { this.save.AddItem(lm.Id, 1); yield this.Say("The Leader also gave you " + lm.Name + "!"); }
      }
      if (d.kind === "champion") {
        this.save.champion = true;
        this.SetFlag("champion"); this.endingNext = true;
        this.save.AddItem("prime_orb", 1);
        yield this.Say("You are the new MonCub Champion!");
        yield this.Say("Aurora gave you a Prime Orb. It never fails!");
      }
    }
    const tower = this.towerRun && this.trainer === this.towerFoe;
    this.EndBattle();
    if (tower) this.TowerNext();   // the Battle Tower: on to the next opponent
  },
  *Evolve(c) {
    this.evoFrom = c.speciesId; this.evoTo = c.Species.EvolvesTo;
    const oldName = c.Name;
    yield this.Say("What? " + oldName + " is evolving!");
    this.evolving = true; this.evoT = 0; this.battleText = "...  (B to stop it)";
    while (this.evoT < 3) {
      if (this.CancelPressed()) { this.evolving = false; yield this.Say("Huh? " + oldName + " stopped evolving!"); return; }   // B stops it, like Gen 1-5
      yield null;
    }
    c.Evolve();
    this.save.MarkCaught(c.speciesId);
    this.dispPlayerHp = c.hp; this.evolving = false;
    yield this.Say("Congratulations! " + oldName + " evolved into " + c.Species.Name + "!");
  },
  *PlayerFainted() {
    this.ResetBoosts();
    if (this.Active) this.Active.AddFriendship(-2);
    if (this.save.party.some((c) => !c.Fainted)) { this.forcedSwap = true; this.menu = Menu.Swap; this.busy = false; this.battleText = "Choose your next MonCub!"; return; }
    if (this.towerRun) { yield this.TowerLost(); return; }   // the Battle Tower costs nothing to lose
    if (this.trainer && this.trainer.D.setFlag === "rival1_done") {
      // like Gen 3-5: losing the very first rival battle doesn't send you home, and the story carries on
      yield this.Say("Rook: Ha! I won! ...But that was close. Next time it's for real!");
      this.SetFlag("rival1_done");
      for (const p of this.save.party) p.Heal();
      this.EndBattle();
      this.Toast("Your MonCub was healed. Rook ran on ahead toward Route 2!");
      return;
    }
    const lost = Math.trunc(this.save.coins / 10);
    this.save.coins -= lost;
    yield this.Say("You have no MonCubs left that can fight!");
    const home = !this.save.healMap.startsWith("center_");   // before your first Rest Center, Mom looks after you, like Gen 3-5
    yield this.Say("You dropped " + lost + " Coins and hurried back " + (home ? "home" : "to the Rest Center") + "...");
    for (const p of this.save.party) p.Heal();
    if (this.trainer) { this.trainer.Pos = new Vector2Int(this.trainer.D.x, this.trainer.D.y); this.trainer.T.position = TileCenter(this.trainer.Pos); }
    this.EndBattle();
    this.LoadMap(this.save.healMap, new Vector2Int(this.save.healX, this.save.healY), 0);
    this.Save();
    this.Toast(home ? "Mom took care of your team. Everyone feels better!" : "Your team was healed at the Rest Center.");
  },

  // ---------------- items in battle ----------------
  OrbMultiplier(it, foe) {
    const T = ElementType, act = this.Active;
    switch (it.Id) {
      case "swift_orb": return this.turnCount <= 1 ? 4 : 1;
      case "dusk_orb": return World.IsDark ? 3 : 1;
      case "net_orb": return HasType(foe, T.Water) || HasType(foe, T.Bug) ? 3 : 1;
      case "nest_orb": return Math.max(1, (41 - foe.level) / 10);
      case "timer_orb": return Math.min(4, 1 + this.turnCount * 0.3);
      case "repeat_orb": return this.save.Caught(foe.speciesId) ? 3 : 1;
      case "deep_orb": return this.encounterMethod === "surf" || this.encounterMethod.startsWith("rod") ? 3.5 : 1;
      case "lure_orb": return this.encounterMethod.startsWith("rod") ? 3 : 1;
      case "rank_orb": return act.level >= foe.level * 4 ? 8 : act.level >= foe.level * 2 ? 4 : act.level > foe.level ? 2 : 1;
      case "dash_orb": return foe.Species.BaseSpd >= 100 ? 4 : 1;
      case "weight_orb": return foe.Species.Size >= 1.2 ? 2.5 : 1;
      case "charm_orb": {
        const a = act.Species, f = foe.Species;
        const share = a.Type === f.Type || (f.HasType2 && a.Type === f.Type2) || (a.HasType2 && (a.Type2 === f.Type || (f.HasType2 && a.Type2 === f.Type2)));
        return share ? 3 : 1;
      }
      case "lunar_orb": return HasType(foe, T.Fairy) || HasType(foe, T.Psychic) ? 3.5 : 1;
      case "field_orb": return HasType(foe, T.Bug) ? 2 : 1;
      case "wild_orb": return 1.5;
      case "dream_orb": return foe.status === "slp" ? 4 : 1;
      default: return it.OrbBonus;
    }
  },
  *ThrowOrb(orbId) {
    this.busy = true; this.menu = Menu.Main;
    const it = Items.Get(orbId);
    if (this.trainer) { yield this.Say("You can't catch another trainer's MonCub!"); this.EndTurn(); return; }
    if (orbId === "safari_orb" && !this.InSafari) { yield this.Say("Safari Orbs only work in the Safari Zone!"); this.EndTurn(); return; }
    if (!this.save.TakeItem(orbId)) { yield this.Say("You don't have any " + it.Name + "s!"); this.EndTurn(); return; }
    const foe = this.Enemy;
    this.thrownOrb = orbId;
    this.battleText = "You threw a " + it.Name + "!";
    const hpFactor = 1 - (0.7 * foe.hp) / foe.MaxHp;
    const statusBonus = foe.status === "slp" || foe.status === "frz" ? 2 : foe.status !== "" ? 1.5 : 1;
    const chance = Mathf.Clamp01(foe.Species.CatchRate * hpFactor * 1.6 * this.OrbMultiplier(it, foe) * statusBonus * (this.InSafari ? this.safariCatch : 1) + 0.05);
    const caught = orbId === "prime_orb" || Random.value < chance, wobbles = caught ? 3 : Random.Range(0, 3);
    this.Sfx("throw"); yield this.CatchStep(CatchPhase.Throw, 0.65);
    this.Sfx("pop"); yield this.CatchStep(CatchPhase.Absorb, 0.7);
    this.Sfx("drop"); yield this.CatchStep(CatchPhase.Drop, 0.8);
    yield this.CatchStep(CatchPhase.Rest, 0.35);
    for (let i = 0; i < wobbles; i++) { this.Sfx("wobble"); yield this.CatchStep(CatchPhase.Wobble, 1.0); }
    if (caught) {
      this.Sfx("click"); yield this.CatchStep(CatchPhase.Click, 1.3);
      this.catchPhase = CatchPhase.Caught; this.musicOverride = "victory";
      yield this.Say("Gotcha! " + foe.Name + " was caught!");
      if (foe.shiny) yield this.Say("Wow! It's a shiny " + foe.Name + "!");
      this.caughtThisBattle = true;
      if (orbId === "heal_orb") foe.Heal();
      this.save.caught++;
      const newEntry = !this.save.Caught(foe.speciesId);
      this.save.MarkCaught(foe.speciesId);
      if (newEntry) { this.Sfx("shiny"); yield this.Say(foe.Species.Name + "'s data was added to the MonDex!"); }
      this.pendingNick = foe;
      if (this.save.party.length < 6) { this.save.party.push(foe); yield this.Say(foe.Name + " joined your team!"); }
      else { this.save.box.push(foe); yield this.Say("Your team is full, so " + foe.Name + " went to your Storage Box."); }
      this.EndBattle();
      return;
    }
    this.Sfx("break"); yield this.CatchStep(CatchPhase.Burst, 0.55);
    this.catchPhase = CatchPhase.None;
    yield this.Say(["Oh no! The MonCub broke free!", "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Shoot! It was so close, too!"][wobbles]);
    if (this.InSafari) { yield this.SafariFoeAct(); return; }
    yield this.FoeTurn();
  },
  *UseBattleItem(id, target) {
    if (this.MultiItemPicked(id, target)) return;   // in a multi-battle it becomes this MonCub's action
    this.busy = true; this.menu = Menu.Main;
    const it = Items.Get(id), c = target >= 0 ? this.save.party[target] : this.Active;
    if (it.Kind === ItemKind.Battle && it.Stat === "escape") {
      if (this.trainer) { yield this.Say("You can't run from a trainer battle!"); this.EndTurn(); return; }
      this.save.TakeItem(id);
      yield this.Say("You used the " + it.Name + " and got away safely!");
      this.EndBattle();
      return;
    }
    const r = this.ApplyItem(it, c, true);
    if (!r.ok) { yield this.Say(r.msg); this.EndTurn(); return; }
    if (!it.Reusable) this.save.TakeItem(id);
    if (c === this.Active) this.dispPlayerHp = this.Active.hp;
    yield this.Say("You used a " + it.Name + ". " + r.msg);
    yield this.FoeTurn();
  },
  // Shared by battle and the Satchel. Returns { ok, msg }.
  ApplyItem(it, c, inBattle) {
    const no = (msg) => ({ ok: false, msg }), yes = (msg) => ({ ok: true, msg });
    switch (it.Kind) {
      case ItemKind.Medicine: case ItemKind.Berry: {
        if (it.Id === "elixir") { if (c.AllPPFull()) return no(c.Name + "'s moves already have full PP."); c.RestorePP(); return yes(c.Name + "'s PP was restored!"); }
        if (c.Fainted) return no(c.Name + " has fainted. Use a Revive instead.");
        const cures = !!it.Cure && c.status !== "" && (it.Cure === "all" || it.Cure === c.status), heals = it.Heal !== 0 && c.hp < c.MaxHp;
        if (!cures && !heals) return no(it.Heal !== 0 ? c.Name + "'s HP is already full." : c.status === "" ? c.Name + " is perfectly healthy." : "That won't help " + c.Name + " right now.");
        const parts = [];
        if (heals) { const before = c.hp, amt = it.Heal > 0 ? it.Heal : Math.max(1, Math.trunc((c.MaxHp * -it.Heal) / 100)); c.hp = Math.min(c.MaxHp, c.hp + amt); parts.push(c.Name + " recovered " + (c.hp - before) + " HP!"); }
        if (cures) { parts.push(c.Name + " is no longer " + Creature.StatusName(c.status) + "!"); c.status = ""; c.sleepTurns = 0; }
        return yes(parts.join(" "));
      }
      case ItemKind.Revive:
        if (it.AllParty) { let any = false; for (const p of this.save.party) if (p.Fainted) { p.Heal(); any = true; } return any ? yes("All your fainted MonCubs were revived!") : no("None of your MonCubs have fainted."); }
        if (!c.Fainted) return no(c.Name + " hasn't fainted.");
        c.hp = Math.max(1, Math.trunc((c.MaxHp * it.Heal) / 100)); c.status = "";
        return yes(c.Name + " was revived!");
      case ItemKind.Battle: {
        if (!inBattle) return no("That can only be used in battle.");
        const A = this.Active.Name;
        if (it.Stat === "atk") { this.stAtk = Math.min(6, this.stAtk + 2); return yes(A + "'s Attack rose sharply!"); }
        if (it.Stat === "def") { this.stDef = Math.min(6, this.stDef + 2); return yes(A + "'s Defense rose sharply!"); }
        if (it.Stat === "spd") { this.stSpd = Math.min(6, this.stSpd + 2); return yes(A + "'s Speed rose sharply!"); }
        if (it.Stat === "aim") { this.aimOn = true; return yes(A + "'s moves won't miss now!"); }
        if (it.Stat === "guard") { this.mistOn = true; return yes("A mist protects your team from stat drops!"); }
        this.stCrit = Math.min(3, this.stCrit + 2); return yes(A + " is getting pumped!");
      }
      case ItemKind.Vitamin: {
        if (inBattle) return no("You can't use that in battle.");
        const key = { hp: "evHp", atk: "evAtk", def: "evDef" }[it.Stat] || "evSpd", cur = c[key];
        if (cur >= 100) return no("It won't have any effect on " + c.Name + ".");
        const oldMax = c.MaxHp;
        c[key] = Math.min(100, cur + it.Amount);
        if (!c.Fainted) c.hp = Math.min(c.MaxHp, c.hp + c.MaxHp - oldMax);
        return yes(c.Name + "'s " + (it.Stat === "hp" ? "HP" : StatLabel(it.Stat)) + " went up!");
      }
      case ItemKind.Evolution: {
        if (inBattle) return no("You can't use that in battle.");
        let fits = it.Types.length === 0;
        for (const t of it.Types) if (t === TN(c.Species.Type) || (c.Species.HasType2 && t === TN(c.Species.Type2))) fits = true;
        if (!fits || !c.CanEvolveAtAll || c.Fainted) return no("It won't have any effect on " + c.Name + ".");
        if (c.held === "still_stone") return no(c.Name + " is holding a Still Stone, so it won't evolve.");
        const oldName = c.Name;
        c.Evolve(); this.save.MarkCaught(c.speciesId);
        return yes("What? " + oldName + " evolved into " + c.Name + "!");
      }
      case ItemKind.Treat: {
        if (inBattle) return no("You can't use that in battle.");
        if (c.level >= 100) return no(c.Name + " is already at the top level.");
        const oldMax = c.MaxHp;
        c.level++; c.xp = 0;
        c.hp = Math.min(c.MaxHp, c.hp + c.MaxHp - oldMax);
        let msg = c.Name + " grew to level " + c.level + "!";
        for (const l of c.LearnLevelMoves()) msg += " " + l;
        if (c.CanEvolve) { const oldName = c.Name; c.Evolve(); this.save.MarkCaught(c.speciesId); msg += " " + oldName + " evolved into " + c.Name + "!"; }
        return yes(msg);
      }
      default: return no("That can't be used right now.");
    }
  },
  *TryRun() {
    this.busy = true; this.menu = Menu.Main;
    if (this.trainer) { yield this.Say("You can't run from a trainer battle!"); this.EndTurn(); return; }
    let chance = Mathf.Clamp(0.7 + 0.02 * (this.Active.Spd * Stage(this.stSpd) - this.Enemy.Spd), 0.3, 0.95);
    if (this.Active.held === "smoke_bell") chance = 1;
    if (Random.value < chance) { yield this.Say("You got away safely!"); this.EndBattle(); return; }
    yield this.Say("Couldn't get away!");
    yield this.FoeTurn();
  },
  *SwapTo(idx) {
    if (this.format && this.format !== BattleFormat.Single) { yield this.MultiSwapPicked(idx); return; }
    const wasForced = this.forcedSwap;
    this.forcedSwap = false; this.busy = true; this.menu = Menu.Main;
    if (!wasForced) yield this.Say("Come back, " + this.Active.Name + "!");
    this.activeIdx = idx;
    if (!this.fought) this.fought = [];
    if (!this.fought.includes(idx)) this.fought.push(idx);
    this.ResetBoosts();
    this.dispPlayerHp = this.Active.hp; this.playerIntro = 0; this.faintP = 0;
    yield this.Say("Go, " + this.Active.Name + "!");
    yield this.EntryAbility(true);
    if (!wasForced) { yield this.FoeTurn(); return; }
    this.EndTurn();
  },

  // ---------------- the battle screen ----------------
  DrawBattle(vw) {
    const foe = this.Enemy;
    if (!foe) return;
    const ox = (vw - 960) / 2, t = Time.time;
    this.DrawBattleScene(vw, ox);   // backdrop, platforms and time of day (GameManager.Scene.js)

    const orbE = !!this.trainer, popE = orbE ? this.SendOutScale(this.enemyIntro) : 1;
    const slideE = orbE ? 0 : (1 - Mathf.Clamp01(this.enemyIntro)) * 520, es = this.enemyShake > 0 ? Math.sin(t * 70) * 6 : 0, bobE = Math.sin(t * 2.4) * 3, sizeE = 200 * SizeOf(foe) * popE;
    const foeRect = new Rect(ox + 710 - sizeE / 2 + es + slideE, 250 - sizeE + bobE, sizeE, sizeE);
    this.cE = new Vector2(ox + 710, 250 - sizeE / 2); this.sizeEDraw = sizeE;
    if (orbE && this.enemyIntro < 1) this.DrawSendOut(this.enemyIntro, new Vector2(ox + 710, 250), 180, false, ox);
    if (this.catchPhase !== CatchPhase.None) this.DrawCatch(foeRect, this.Front(foe), ox, sizeE, vw);
    else if (popE <= 0.01) { /* still in its orb */ }
    else if (!(this.enemyShake > 0 && Mathf.Repeat(t * 12, 1) < 0.3)) this.DrawMon(foeRect, this.Front(foe), true, 256, vw);
    if (this.sparkE >= 0 && this.sparkE < 1.4) this.DrawSparkles(this.cE, sizeE, this.sparkE);

    const eb = new Rect(ox + 60, 40, 360, 82);
    this.Panel(eb);
    GUI.Label(new Rect(eb.x + 12, eb.y + 6, 250, 28), "<b>" + foe.Name + "</b>" + foe.GenderTag + (foe.shiny ? " <color=#FFD54F>★</color>" : "") + (this.save.Caught(foe.speciesId) ? "  <size=13><color=#FFD54F>(caught)</color></size>" : "") + "<size=13>" + StatusTag(foe.status) + "</size>", this.label);
    const fst = StageTags(this.enAtk, this.enDef, this.enSpd, this.enCrit);
    if (fst !== "") GUI.Label(new Rect(eb.x + 12, eb.yMax - 2, 340, 22), "<size=12>" + fst + "</size>", this.small);
    GUI.Label(new Rect(eb.x + 270, eb.y + 6, 80, 28), "Lv " + foe.level, this.label);
    const bw = this.TypeBadges(eb.x + 12, eb.y + 50, foe.Species, 80, 20);
    this.HpBar(new Rect(eb.x + 20 + bw, eb.y + 50, eb.width - 32 - bw, 18), this.dispEnemyHp, foe.MaxHp);
    if (this.trainer) {
      GUI.Label(new Rect(eb.x, eb.y - 30, 360, 26), "<b>" + this.trainer.D.name + "</b>", this.small);
      for (let i = 0; i < this.enemyTeam.length; i++) {
        const old = GUI.color;
        if (this.enemyTeam[i].Fainted) GUI.color = new Color(0.4, 0.4, 0.4, 1);
        GUI.DrawTexture(new Rect(eb.xMax - 22 - i * 22, eb.y - 26, 18, 18), this.orbTex);
        GUI.color = old;
      }
    } else GUI.Label(new Rect(eb.x, eb.y - 30, 360, 26), World.Cur.name, this.small);

    const me = this.Active, popP = this.SendOutScale(this.playerIntro), slideP = 0, ps = this.playerShake > 0 ? Math.sin(t * 70) * 6 : 0, bobP = Math.sin(t * 2.4 + 1.5) * 3, sizeP = 220 * SizeOf(me) * (this.evolving ? 1 : popP);
    const pr = new Rect(ox + 250 - sizeP / 2 + ps + slideP, 400 - sizeP + bobP, sizeP, sizeP);
    if (this.evolving) {
      const speed = 2 + this.evoT * 6, id = Math.sin(t * speed) > 0 ? this.evoFrom : this.evoTo;
      GUI.DrawTexture(pr, this.Back(id, me.shiny));
      this.Fill(new Rect(0, 0, vw, 400), new Color(1, 1, 1, Mathf.Clamp01(this.evoT / 3) * 0.55 * (0.5 + 0.5 * Math.sin(t * 12))));
    } else if (popP <= 0.01) { /* still in its orb */ }
    else if (!(this.playerShake > 0 && Mathf.Repeat(t * 12, 1) < 0.3)) this.DrawMon(pr, this.Back(me), false, 402, vw);
    if (!this.evolving && this.playerIntro < 1) this.DrawSendOut(this.playerIntro, new Vector2(ox + 250, 400), 200, true, ox);
    this.cP = new Vector2(ox + 250, 400 - sizeP / 2); this.sizePDraw = sizeP;
    if (this.sparkP >= 0 && this.sparkP < 1.4) this.DrawSparkles(this.cP, sizeP, this.sparkP);
    this.DrawFx(vw);
    this.DrawStatBox(ox);

    const pb = new Rect(ox + 560, 270, 360, 108);
    this.Panel(pb);
    GUI.Label(new Rect(pb.x + 12, pb.y + 6, 250, 28), "<b>" + me.Name + "</b>" + me.GenderTag + (me.shiny ? " <color=#FFD54F>★</color>" : "") + "<size=13>" + StatusTag(me.status) + "</size>", this.label);
    GUI.Label(new Rect(pb.x + 270, pb.y + 6, 80, 28), "Lv " + me.level, this.label);
    this.HpBar(new Rect(pb.x + 12, pb.y + 42, 336, 18), this.dispPlayerHp, me.MaxHp);
    const boosts = StageTags(this.stAtk, this.stDef, this.stSpd, this.stCrit);
    GUI.Label(new Rect(pb.x + 12, pb.y + 62, 336, 24), Math.ceil(this.dispPlayerHp) + " / " + me.MaxHp + " HP" + (boosts.length > 0 ? "  <color=#FFB74D><size=12>" + boosts + "</size></color>" : ""), this.small);
    this.Fill(new Rect(pb.x + 12, pb.y + 92, 336, 6), new Color(0.2, 0.2, 0.25, 1));
    this.Fill(new Rect(pb.x + 12, pb.y + 92, 336 * Mathf.Clamp01(me.xp / me.XpToNext), 6), new Color(0.35, 0.65, 1, 1));

    const tb = new Rect(ox + 15, 410, this.busy ? 930 : 560, 115);
    this.Panel(tb);
    GUI.Label(new Rect(tb.x + 16, tb.y + 12, tb.width - 32, tb.height - 24), this.battleText, this.label);
    if (this.busy) return;

    const mb = new Rect(ox + 590, 410, 355, 115);
    this.Panel(mb);
    const bwid = 168, bh = 50, x1 = mb.x + 6, x2 = mb.x + 181, y1 = mb.y + 6, y2 = mb.y + 59;
    if (this.menu === Menu.Main && this.InSafari && !this.trainer) {
      // the Safari Zone: no fighting, just orbs, bait and mud
      if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Safari Orb</b> <size=12>x" + this.save.Count("safari_orb") + "</size>", this.button)) StartCoroutine(this.ThrowOrb("safari_orb"));
      if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Bait</b>", this.button)) StartCoroutine(this.SafariBait(false));
      if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Mud</b>", this.button)) StartCoroutine(this.SafariBait(true));
      if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Run</b>", this.button)) StartCoroutine(this.TryRun());
    } else if (this.menu === Menu.Main) {
      if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Fight</b>", this.button)) {
        if (me.NoPPLeft()) { this.battleText = me.Name + " has no moves left!"; StartCoroutine(this.UseMove("Struggle")); }   // like the games: Struggle
        else this.menu = Menu.Fight;
      }
      if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Satchel</b>", this.button)) { this.OpenBag(true); this.menu = Menu.Bag; }
      if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Team</b>", this.button)) this.menu = Menu.Swap;
      if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Run</b>", this.button)) StartCoroutine(this.TryRun());
    } else if (this.menu === Menu.Fight) {
      const moves = me.KnownMoves(), slots = [new Rect(x1, y1, bwid, bh), new Rect(x2, y1, bwid, bh), new Rect(x1, y2, bwid, bh), new Rect(x2, y2, bwid, bh)];
      for (let i = 0; i < moves.length && i < 4; i++) {
        const mv = Dex.Moves.get(moves[i]), eff = Dex.Effectiveness(mv.Type, foe.Species);
        let hint = eff === 0 ? " · <color=#999999>no effect</color>" : eff > 1 ? " · <color=#7CFF7C>strong!</color>" : eff < 1 ? " · <color=#FF9A9A>weak</color>" : "";
        if (mv.IsStatus) hint = "";
        const ppNow = me.PP(moves[i]), ppMax = Creature.MaxPP(moves[i]);
        const ppTag = ppNow === 0 ? " · <color=#FF6E6E>PP 0/" + ppMax + "</color>" : ppNow * 4 <= ppMax ? " · <color=#FFB74D>PP " + ppNow + "/" + ppMax + "</color>" : " · PP " + ppNow + "/" + ppMax;
        const txt = "<b>" + mv.Name + "</b>\n<size=12>" + TN(mv.Type).toUpperCase() + " · " + (mv.IsStatus ? "status" : String(mv.Power)) + hint + ppTag + "</size>";
        GUI.enabled = ppNow > 0;
        if (GUI.Button(slots[i], txt, this.button)) StartCoroutine(this.UseMove(moves[i]));
        GUI.enabled = true;
      }
      if (GUI.Button(new Rect(mb.x + mb.width - 70, mb.y - 34, 70, 30), "Back", this.button)) this.menu = Menu.Main;
    } else if (this.menu === Menu.Swap) {
      this.DrawSwapList(new Rect(ox + 590, 40, 355, 360), false);
      if (!this.forcedSwap && GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) this.menu = Menu.Main;
    } else if (this.menu === Menu.Bag) {
      this.DrawBag(vw, new Rect(ox + 20, 20, 920, 375));
      if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) { this.menu = Menu.Main; this.bagPickTarget = false; }
    } else if (this.menu === Menu.BagTarget) {
      this.DrawSwapList(new Rect(ox + 590, 40, 355, 360), true);
      if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) this.menu = Menu.Bag;
    }
  },
  DrawSwapList(area, pickTarget) {
    this.Panel(area);
    const head = pickTarget ? "<b>Use " + ItemName(this.bagSel) + " on...</b>" : this.forcedSwap ? "<b>Choose who goes next</b>" : "<b>Switch MonCub</b>";
    GUI.Label(new Rect(area.x + 12, area.y + 6, area.width - 24, 28), head, this.label);
    for (let i = 0; i < this.save.party.length; i++) {
      const c = this.save.party[i], r = new Rect(area.x + 10, area.y + 40 + i * 52, area.width - 20, 48);
      const multiOn = this.format && this.format !== BattleFormat.Single && this.OnField(i);
      GUI.enabled = pickTarget || (!c.Fainted && i !== this.activeIdx && !multiOn);
      const status = c.Fainted ? "fainted" : (!pickTarget && (i === this.activeIdx || multiOn) ? "in battle" : c.hp + "/" + c.MaxHp + " HP") + StatusTag(c.status);
      if (GUI.Button(r, "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level + "   <size=14>" + status + "</size>", this.button)) {
        if (pickTarget) StartCoroutine(this.UseBattleItem(this.bagSel, i)); else StartCoroutine(this.SwapTo(i));
      }
      GUI.enabled = true;
    }
  },

  // ---------------- Satchel (world and battle) ----------------
  OpenBag(inBattle) {
    this.InitBattle();
    this.bagInBattle = inBattle; this.bagPickTarget = false; this.bagMsg = "";
    if (inBattle && !this.trainer) this.bagTab = 0; else if (inBattle) this.bagTab = 1;
    if (!inBattle) this.mode = Mode.Bag;
  },
  CloseBag() { this.bagPickTarget = false; this.CloseSub(); },
  DrawBag(vw, area) {
    const s = this.save;
    if (!this.bagInBattle) this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.9));
    this.Panel(area);
    GUI.Label(new Rect(area.x + 14, area.y + 8, 300, 34), "<size=26><b>Satchel</b></size>", this.label);
    GUI.Label(new Rect(area.xMax - 200, area.y + 12, 186, 26), "Coins: " + s.coins, this.small);
    const tw = (area.width - 28) / BagTabs.length, tabStyle = GUIStyle.from(this.labelCenter, { fontSize: 15 });
    for (let i = 0; i < BagTabs.length; i++) {
      const tr = new Rect(area.x + 14 + i * tw, area.y + 46, tw - 4, 34);
      this.Fill(tr, i === this.bagTab ? new Color(0.35, 0.45, 0.8, 1) : new Color(0.2, 0.23, 0.33, 1));
      if (GUI.Button(tr, BagTabs[i], tabStyle)) { this.bagTab = i; this.bagSel = null; this.bagPickTarget = false; this.bagMsg = ""; this.lmForget = -1; this.bagScroll = Vector2.zero; }
    }
    const items = s.bag.filter((b) => { const d = Items.Get(b.id); return d && b.count > 0 && TabOf(d.Kind) === this.bagTab; });
    items.sort((x, y) => Items.All.indexOf(Items.Get(x.id)) - Items.All.indexOf(Items.Get(y.id)));
    const listR = new Rect(area.x + 14, area.y + 88, area.width * 0.5 - 20, area.height - 100);
    this.Fill(listR, new Color(0.08, 0.1, 0.16, 1));
    this.bagScroll = GUI.BeginScrollView(listR, this.bagScroll, new Rect(0, 0, listR.width - 20, Math.max(listR.height, items.length * 40)));
    for (let i = 0; i < items.length; i++) {
      const d = Items.Get(items[i].id), r = new Rect(4, i * 40 + 2, listR.width - 28, 36);
      this.Fill(r, items[i].id === this.bagSel ? new Color(0.35, 0.45, 0.8, 1) : new Color(0.16, 0.19, 0.28, 1));
      if (d.Kind === ItemKind.Orb) GUI.DrawTexture(new Rect(r.x + 4, r.y + 6, 24, 24), this.OrbTex(d.Id));
      else this.Fill(new Rect(r.x + 6, r.y + 10, 16, 16), d.Kind === ItemKind.LM && Dex.Moves.has(d.Move) ? Dex.TypeColor(Dex.Moves.get(d.Move).Type) : Items.KindColor(d.Kind));
      GUI.Label(new Rect(r.x + 30, r.y + 6, r.width - 90, 26), d.Name, this.small);
      if (d.Kind !== ItemKind.LM && !d.Reusable) GUI.Label(new Rect(r.xMax - 60, r.y + 6, 56, 26), "x" + items[i].count, this.small);
      if (GUI.Button(r, "", GUIStyle.none)) { this.bagSel = items[i].id; this.bagPickTarget = false; this.bagMsg = ""; this.lmForget = -1; }
    }
    if (items.length === 0) GUI.Label(new Rect(8, 8, listR.width - 30, 60), "Nothing in this pocket yet.", this.small);
    GUI.EndScrollView();

    const dr = new Rect(area.x + area.width * 0.5 + 6, area.y + 88, area.width * 0.5 - 20, area.height - 100), sel = Items.Get(this.bagSel);
    if (!sel || s.Count(this.bagSel) <= 0) {
      GUI.Label(new Rect(dr.x, dr.y, dr.width, 60), this.bagInBattle ? "Pick an item to use it." : "Pick an item to see what it does.", this.small);
      if (!this.bagInBattle && GUI.Button(new Rect(dr.xMax - 130, dr.yMax - 44, 130, 40), "Close (B)", this.button)) this.CloseBag();
      return;
    }
    GUI.Label(new Rect(dr.x, dr.y, dr.width - 70, 30), "<b>" + sel.Name + "</b>" + (sel.Kind === ItemKind.LM || sel.Reusable ? "" : "  x" + s.Count(this.bagSel)), this.label);
    if (sel.Kind === ItemKind.Orb) GUI.DrawTexture(new Rect(dr.xMax - 70, dr.y - 4, 64, 64), this.OrbTex(sel.Id));
    let desc = sel.Desc;
    if (sel.Kind === ItemKind.LM && Dex.Moves.has(sel.Move)) {
      const mv = Dex.Moves.get(sel.Move);
      desc += "\n<color=#B0BEC5>" + TN(mv.Type) + " · " + (mv.IsStatus ? "Status" : "Power " + mv.Power) + " · Accuracy " + mv.Accuracy + "\n" + mv.EffectText + "</color>";
    } else if (Items.CanSell(sel) && !this.bagInBattle) desc += "\n<color=#B0BEC5>Sells for " + sel.Sell + " Coins.</color>";
    GUI.Label(new Rect(dr.x, dr.y + 32, dr.width, 90), desc, this.small);
    if (this.bagMsg) GUI.Label(new Rect(dr.x, dr.y + 118, dr.width, 50), "<color=#FFD54F>" + this.bagMsg + "</color>", this.small);
    if (this.bagInBattle) { if (GUI.Button(new Rect(dr.x, dr.yMax - 48, 160, 44), "Use", this.button)) this.UseInBattle(sel); return; }
    if (this.lmForget >= 0 && this.lmForget < s.party.length) { this.DrawLMForget(dr, sel); return; }
    if (this.bagPickTarget) {
      for (let i = 0; i < s.party.length; i++) {
        const c = s.party[i], r = new Rect(dr.x, dr.y + 168 + i * 34, dr.width, 30);
        let extra = c.Fainted ? "fainted" : c.hp + "/" + c.MaxHp + " HP";
        if (this.bagAction === "teach") extra = c.KnownMoves().includes(sel.Move) ? "<color=#B0BEC5>already knows it</color>" : c.CanLearnLM(sel.LMNumber) ? "<color=#7CFF7C>able</color>" : "<color=#FF9A9A>not able</color>";
        else if (this.bagAction === "give") extra = !c.held ? "holding nothing" : "holding " + ItemName(c.held);
        if (GUI.Button(r, "<size=14>" + c.Name + "  Lv " + c.level + "   " + extra + StatusTag(c.status) + "</size>", this.button)) this.PickBagTarget(sel, i);
      }
    } else {
      let bx = dr.x;
      if (CanUseFromBag(sel)) { if (GUI.Button(new Rect(bx, dr.yMax - 44, 120, 40), sel.Kind === ItemKind.LM ? "Teach" : "Use", this.button)) this.UseInWorld(sel); bx += 128; }
      if ((sel.Kind === ItemKind.Held || sel.Kind === ItemKind.Berry) && GUI.Button(new Rect(bx, dr.yMax - 44, 120, 40), "Give", this.button)) { this.bagAction = "give"; this.bagPickTarget = true; this.bagMsg = "Give it to which MonCub?"; }
    }
    if (GUI.Button(new Rect(dr.xMax - 130, dr.yMax - 44, 130, 40), "Close (B)", this.button)) this.CloseBag();
  },
  PickBagTarget(sel, i) {
    const s = this.save, c = s.party[i];
    if (this.bagAction === "give") {
      const old = c.held;
      if (!s.TakeItem(sel.Id)) return;
      c.held = sel.Id;
      if (old) s.AddItem(old, 1);
      this.bagMsg = c.Name + " is now holding the " + sel.Name + "." + (old ? " You put its " + ItemName(old) + " back in the Satchel." : "");
      this.bagPickTarget = false; this.Save();
      return;
    }
    if (this.bagAction === "teach") {
      if (c.KnownMoves().includes(sel.Move)) { this.bagMsg = c.Name + " already knows " + sel.Move + "."; return; }
      if (!c.CanLearnLM(sel.LMNumber)) { this.bagMsg = c.Name + " can't learn " + sel.Move + "."; return; }
      if (c.moves.length < 4) { c.moves.push(sel.Move); this.bagMsg = c.Name + " learned " + sel.Move + "!"; this.bagPickTarget = false; this.Save(); return; }
      this.lmForget = i; this.bagPickTarget = false;
      this.bagMsg = c.Name + " already knows 4 moves. Forget one to learn " + sel.Move + "?";
      return;
    }
    const r = this.ApplyItem(sel, c, false);
    if (r.ok) { if (!sel.Reusable) s.TakeItem(sel.Id); this.Save(); }
    this.bagMsg = r.msg;
    if (s.Count(sel.Id) <= 0) this.bagPickTarget = false;
  },
  DrawLMForget(dr, sel) {
    const c = this.save.party[this.lmForget];
    for (let k = 0; k < c.moves.length; k++) {
      const mv = Dex.Moves.get(c.moves[k]), r = new Rect(dr.x, dr.y + 168 + k * 34, dr.width, 30);
      if (GUI.Button(r, "<size=14>Forget <b>" + mv.Name + "</b>  (" + TN(mv.Type) + (mv.IsStatus ? ", status" : ", " + mv.Power) + ")</size>", this.button)) {
        const old = c.moves[k];
        c.moves[k] = sel.Move;
        this.bagMsg = "1, 2, and... Poof! " + c.Name + " forgot " + old + " and learned " + sel.Move + "!";
        this.lmForget = -1; this.Save();
        return;
      }
    }
    if (GUI.Button(new Rect(dr.x, dr.y + 168 + 4 * 34 + 6, 200, 30), "<size=14>Don't learn it</size>", this.button)) { this.lmForget = -1; this.bagMsg = c.Name + " did not learn " + sel.Move + "."; }
  },
  UseInBattle(it) {
    switch (it.Kind) {
      case ItemKind.Orb: StartCoroutine(this.ThrowOrb(it.Id)); break;
      case ItemKind.Medicine: case ItemKind.Revive: case ItemKind.Berry:
        if (it.Kind === ItemKind.Revive && it.AllParty) { StartCoroutine(this.UseBattleItem(it.Id, -1)); break; }
        this.menu = Menu.BagTarget; break;
      case ItemKind.Battle: StartCoroutine(this.UseBattleItem(it.Id, -1)); break;
      default: this.bagMsg = "You can't use that in battle."; break;
    }
  },
  UseInWorld(it) {
    const s = this.save;
    switch (it.Kind) {
      case ItemKind.Medicine: case ItemKind.Revive: case ItemKind.Treat: case ItemKind.Vitamin: case ItemKind.Berry: case ItemKind.Evolution:
        if (it.Kind === ItemKind.Revive && it.AllParty) { const r = this.ApplyItem(it, null, false); if (r.ok) { s.TakeItem(it.Id); this.Save(); } this.bagMsg = r.msg; return; }
        this.bagAction = "use"; this.bagPickTarget = true; this.bagMsg = "Choose a MonCub.";
        break;
      case ItemKind.LM: this.bagAction = "teach"; this.bagPickTarget = true; this.bagMsg = "Teach " + it.Move + " to which MonCub?"; break;
      case ItemKind.Field:
        if (it.Whistle > 0) {
          s.whistle = s.whistle === it.Whistle ? 0 : it.Whistle;
          this.bagMsg = s.whistle === 0 ? "You stopped playing the whistle." : s.whistle === 1 ? "You'll meet fewer wild MonCubs now." : "You'll meet more wild MonCubs now.";
          this.Save();
        } else if (it.Id === "escape_rope") {
          if (World.Cur.id === s.healMap) { this.bagMsg = "You're already near the Rest Center."; return; }
          s.TakeItem(it.Id);
          this.mode = Mode.World;
          StartCoroutine(this.Travel(s.healMap, new Vector2Int(s.healX, s.healY), 0));
        } else {
          s.TakeItem(it.Id);
          s.repelSteps = Math.max(s.repelSteps, it.Steps);
          this.bagMsg = "Weaker wild MonCubs will stay away for " + it.Steps + " steps.";
          this.Save();
        }
        break;
      case ItemKind.Key:
        if (it.Id === "surfboard") this.bagMsg = "Just walk into water to start surfing!";
        else if (it.Id === "bike") { this.CloseBag(); this.ToggleBike(); }
        else if (it.Id === "seek_lens") { this.CloseBag(); this.UseSeekLens(); }
        else if (it.Id === "sky_whistle") { if (!this.CanFlyFromHere()) this.bagMsg = "You can only fly from outdoors."; else { this.CloseBag(); this.OpenMap(false); } }
        else { this.CloseBag(); this.TryFish(it.Id); }
        break;
      default: this.bagMsg = it.Kind === ItemKind.Orb ? "Throw orbs during a battle with a wild MonCub." : "That can only be used in battle."; break;
    }
  },
});
delete GameManager.prototype.get_Enemy;
Object.defineProperty(GameManager.prototype, "Enemy", { get() { return this.enemyTeam && this.enemyIdx < this.enemyTeam.length ? this.enemyTeam[this.enemyIdx] : null; } });
Object.defineProperty(GameManager.prototype, "Active", { get() { return this.save.party[this.activeIdx]; } });

export { GameManager };
