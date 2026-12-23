// Port of GameManager.Multi.cs: Double, Triple and Rotation Battles, like Gen 5.
//  - Double: two MonCubs a side. Pick a move and a target for each; "wave"/"storm"/"quake" moves hit every foe for 75%.
//  - Triple: three a side in a row. The ones on the ends can only reach the foes in front of them and the middle;
//    "Shift" swaps an end MonCub into the middle.
//  - Rotation: three a side on a wheel, but only the one at the front fights. Before choosing a move you may rotate
//    the wheel left or right for free, bringing another MonCub to the front.
// Each move is played through the same Attack() as a single battle: the attacker and its target are "bound" to the
// single-battle slots (Active/Enemy), with each MonCub keeping its own stat stages.
import { Mathf, Random, Time, Vector2, Color, Rect, GUI, StartCoroutine, Keyboard } from "./engine.js";
import { Dex, Creature, ElementTypeNames } from "./GameData.js";
import { Items, ItemKind } from "./Items.js";
import { GameManager } from "./GameManager.js";
import { Menu, FoeHealsAction, StatusTag, SizeOf, Stage } from "./GameManager.Battle.js";


// only ordinary trainers team up on the spot (not ones who already fight Triples or Rotations)
export function CanTeamUp(n) { return !n.D.partner && (!n.D.format || n.D.format === "double") && n.D.team && n.D.team.length > 0; }
function PairName(a, b) {
  if (a.name.startsWith("Twins ") && b.name.startsWith("Twins ")) return "Twins " + a.name.substring(6) + " & " + b.name.substring(6);
  return a.name + " & " + b.name;
}
export const BattleFormat = { Single: 0, Double: 1, Triple: 2, Rotation: 3 };
export function FormatFor(d) {
  switch (d.format) {
    case "double": return BattleFormat.Double;
    case "triple": return BattleFormat.Triple;
    case "rotation": return BattleFormat.Rotation;
    default: return BattleFormat.Single;
  }
}
const MultiMenu = { Main: 0, Fight: 1, Target: 2 };
// moves that sweep the whole field: hit every foe it can reach, for 75%
const SpreadWords = ["Wave", "Storm", "Rumble", "Landslide", "Howl", "Gale", "Torrent", "Miasma", "Rockfall", "Roar", "Mudslide"];
function IsSpread(mv) { if (mv.IsStatus) return false; const w = mv.Name.split(" "); return SpreadWords.includes(w[w.length - 1]); }

Object.assign(GameManager.prototype, {
  get_Slots() { return this.format === BattleFormat.Double ? 2 : 3; },

  // ---------------- setting up ----------------
  // ---------------- two trainers as a team (twins, or two who spot you at once) ----------------
  PartnerOf(n) {
    if (!n.D.partner) return null;
    return this.npcs.find((o) => o.D.id === n.D.partner && !this.save.defeated.includes(o.D.id)) || null;
  },
  CanTeamUp(n) { return CanTeamUp(n); },
  AbleCount() { return this.save.party.filter((c) => !c.Fainted).length; },
  ChallengeAsPair(a, b) {
    if (this.AbleCount() < 2) {
      // like Gen 5's twins: they won't battle you with just one MonCub
      this.ShowDialog(a.D.name, ["Huh? You've only got one MonCub that can battle?", "We battle two at a time! Come back when you have two."], null);
      return;
    }
    this.ShowDialog(a.D.name, a.D.lines, () => this.ShowDialog(b.D.name, b.D.lines, () => this.StartPairBattle(a, b)));
  },
  StartPairBattle(a, b) {
    const d = { id: a.D.id, name: PairName(a.D, b.D), kind: "trainer", team: [...a.D.team, ...b.D.team], format: "double",
      reward: a.D.reward + b.D.reward, badge: -1, lines: [], defeat: a.D.defeat, after: a.D.after, cap: a.D.cap, shirt: a.D.shirt, hair: a.D.hair };
    this.pairOf = [a, b];
    this.eOwner = [...a.D.team.map(() => 0), ...b.D.team.map(() => 1)];
    this.StartTrainerBattle({ D: d, T: a.T, Sr: a.Sr, Pos: a.Pos, Facing: a.Facing, Sprites: a.Sprites });
  },
  OwnerName(k) { return this.pairOf && k >= 0 && k < this.eOwner.length ? this.pairOf[this.eOwner[k]].D.name : this.trainer.D.name; },

  MultiBegin() {
    const n = this.get_Slots();
    this.mStages = new Map(); this.mDisp = new Map(); this.mFlinch = new Set(); this.mGone = new Set();
    // Gen 5: a trainer won't start a Double/Triple/Rotation battle if you have only one MonCub that can fight
    const able = this.save.party.filter((c) => !c.Fainted).length;
    if (able < 2 || this.enemyTeam.length < 2) { this.format = BattleFormat.Single; StartCoroutine(this.Intro(this.trainer.D.name + " sent out " + this.Enemy.Name + "!")); return; }
    this.pField = []; this.eField = [];
    for (let i = 0; i < this.save.party.length && this.pField.length < n; i++) if (!this.save.party[i].Fainted) this.pField.push(i);
    while (this.pField.length < n) this.pField.push(-1);
    for (let i = 0; i < n; i++) this.eField.push(i < this.enemyTeam.length ? i : -1);
    if (this.pairOf) { this.eField[0] = 0; this.eField[1] = this.pairOf[0].D.team.length; }   // one MonCub from each of the pair
    this.rotP = this.rotE = 0; this.rotAnimP = this.rotAnimE = 0;
    this.fought = this.pField.filter((i) => i >= 0);
    for (const c of this.save.party) this.mDisp.set(c, c.hp);
    for (const c of this.enemyTeam) this.mDisp.set(c, c.hp);
    this.boundP = this.boundE = -1;
    this.cmds = []; this.cmdSlot = 0; this.multiReplace = -1; this.mMenu = MultiMenu.Main;
    this.quietUse = false; this.spreadMult = 1;
    this.Bind(this.FirstLiving(true), this.FirstLiving(false));
  },

  *MultiIntro() {
    if (this.format === BattleFormat.Single) return;   // fell back to a single battle
    this.multiActing = true;
    yield this.PlayTransition();
    const kind = this.format === BattleFormat.Double ? "a Double Battle" : this.format === BattleFormat.Triple ? "a Triple Battle" : "a Rotation Battle";
    if (this.pairOf) {
      yield this.Say(this.pairOf[0].D.name + " and " + this.pairOf[1].D.name + " want to battle!");
      yield this.Say(this.pairOf[0].D.name + " sent out " + this.FieldMon(false, 0).Name + "!");
      yield this.Say(this.pairOf[1].D.name + " sent out " + this.FieldMon(false, 1).Name + "!");
    } else {
      yield this.Say(this.trainer.D.name + " challenges you to " + kind + "!");
      yield this.Say(this.trainer.D.name + " sent out " + this.Names(false) + "!");
    }
    this.playerHeld = false; this.playerIntro = -0.35;
    yield this.Say("Go! " + this.Names(true) + "!");
    if (this.battleWeather) yield this.Say(this.battleWeather === "rain" ? "Rain is falling." : this.battleWeather === "sun" ? "The sunlight is harsh." : "Hail is falling.");
    yield this.EntryAbilities();
    this.multiActing = false;
    this.MultiCommandStart();
  },

  Names(player) {
    const names = [];
    for (let i = 0; i < this.get_Slots(); i++) { const c = this.FieldMon(player, i); if (c) names.push(c.Name); }
    if (names.length <= 1) return names[0] || "";
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  },

  FieldMon(player, slot) {
    const f = player ? this.pField : this.eField;
    if (!f || slot < 0 || slot >= f.length || f[slot] < 0) return null;
    return player ? this.save.party[f[slot]] : this.enemyTeam[f[slot]];
  },

  FirstLiving(player) {
    if (this.format === BattleFormat.Rotation) { const s = player ? this.rotP : this.rotE, c = this.FieldMon(player, s); if (c && !c.Fainted) return s; }
    for (let i = 0; i < this.get_Slots(); i++) { const c = this.FieldMon(player, i); if (c && !c.Fainted) return i; }
    return -1;
  },
  FirstLivingAny(player) {
    for (let i = 0; i < this.get_Slots(); i++) { const c = this.FieldMon(player, i); if (c && !c.Fainted) return i; }
    return -1;
  },

  // Only these can fight this turn: everyone on the field, or in a Rotation Battle the one at the front
  CanAct(player, slot) {
    const c = this.FieldMon(player, slot);
    if (!c || c.Fainted) return false;
    return this.format !== BattleFormat.Rotation || slot === (player ? this.rotP : this.rotE);
  },

  // Triple Battles: the ends can't reach the far end. Rotation: only the front ones face each other.
  Reaches(fromSlot, toSlot, fromPlayer) {
    if (this.format === BattleFormat.Double) return true;
    if (this.format === BattleFormat.Rotation) return toSlot === (fromPlayer ? this.rotE : this.rotP);
    return Math.abs(fromSlot - toSlot) <= 1;
  },

  Targets(attackerPlayer, fromSlot) {
    const list = [];
    for (let i = 0; i < this.get_Slots(); i++) {
      const c = this.FieldMon(!attackerPlayer, i);
      if (c && !c.Fainted && this.Reaches(fromSlot, i, attackerPlayer)) list.push(i);
    }
    return list;
  },

  // ---------------- binding a pair to the single-battle slots ----------------
  StagesOf(c) { if (!this.mStages.has(c)) this.mStages.set(c, [0, 0, 0, 0]); return this.mStages.get(c); },

  StoreBound() {
    const p = this.FieldMon(true, this.boundP), e = this.FieldMon(false, this.boundE);
    if (p) { const st = this.StagesOf(p); st[0] = this.stAtk; st[1] = this.stDef; st[2] = this.stSpd; st[3] = this.stCrit; if (this.flinchP) this.mFlinch.add(p); }
    if (e) { const st = this.StagesOf(e); st[0] = this.enAtk; st[1] = this.enDef; st[2] = this.enSpd; st[3] = this.enCrit; if (this.flinchE) this.mFlinch.add(e); }
  },

  Bind(pSlot, eSlot) {
    this.StoreBound();
    if (pSlot >= 0 && this.pField[pSlot] >= 0) { this.boundP = pSlot; this.activeIdx = this.pField[pSlot]; }
    if (eSlot >= 0 && this.eField[eSlot] >= 0) { this.boundE = eSlot; this.enemyIdx = this.eField[eSlot]; }
    const p = this.FieldMon(true, this.boundP), e = this.FieldMon(false, this.boundE);
    if (p) { const st = this.StagesOf(p); [this.stAtk, this.stDef, this.stSpd, this.stCrit] = st; this.flinchP = this.mFlinch.has(p); this.dispPlayerHp = p.hp; }
    if (e) { const st = this.StagesOf(e); [this.enAtk, this.enDef, this.enSpd, this.enCrit] = st; this.flinchE = this.mFlinch.has(e); this.dispEnemyHp = e.hp; }
  },

  SpeedOf(c) {
    let s = c.Spd * Stage(this.StagesOf(c)[2]);
    if (c.status === "par") s *= 0.5;
    if (c.Ability === "swift") s *= 1.2;
    return s;
  },

  // ---------------- choosing commands ----------------
  MultiCommandStart() {
    this.cmds = new Array(this.get_Slots()).fill(null);
    this.rotatedThisTurn = false;
    this.mFlinch.clear();
    this.turnCount++;
    this.cmdSlot = -1;
    this.NextCommandSlot(0);
  },

  NextCommandSlot(from) {
    for (let i = from; i < this.get_Slots(); i++)
      if (this.CanAct(true, i)) {
        this.cmdSlot = i; this.Bind(i, -1); this.mMenu = MultiMenu.Main; this.menu = Menu.Main; this.busy = false;
        this.battleText = "What will " + this.FieldMon(true, i).Name + " do?";
        return;
      }
    this.busy = true;
    StartCoroutine(this.MultiTurn());
  },

  PrevCommandSlot() {
    for (let i = this.cmdSlot - 1; i >= 0; i--)
      if (this.CanAct(true, i)) {
        this.cmds[i] = null; this.cmdSlot = i; this.Bind(i, -1); this.mMenu = MultiMenu.Main; this.menu = Menu.Main;
        this.battleText = "What will " + this.FieldMon(true, i).Name + " do?";
        return;
      }
  },

  ChooseMove(move) {
    const mv = Dex.Moves.get(move), t = this.Targets(true, this.cmdSlot);
    if (mv.TargetsSelf || IsSpread(mv) || t.length <= 1 || this.format === BattleFormat.Rotation) {
      this.cmds[this.cmdSlot] = { kind: "move", move, target: t.length ? t[0] : -1 };
      this.NextCommandSlot(this.cmdSlot + 1);
      return;
    }
    this.pickedMove = move;
    this.mMenu = MultiMenu.Target;
  },

  // Rotation: turn the wheel (free, once a turn) before choosing a move
  Rotate(dir) {
    if (this.rotatedThisTurn) return;
    let next = this.rotP;
    for (let k = 0; k < 3; k++) { next = (next + dir + 3) % 3; const c = this.FieldMon(true, next); if (c && !c.Fainted) break; }
    if (next === this.rotP) return;
    this.rotAnimP += dir; this.rotP = next; this.rotatedThisTurn = true;
    this.cmdSlot = this.rotP; this.Bind(this.rotP, -1);
    if (this.Sfx) this.Sfx("click");
    this.battleText = "The wheel turned! What will " + this.FieldMon(true, this.rotP).Name + " do?";
  },

  // Triple: an end MonCub swaps places with the middle one (it uses up its turn)
  CanShift(slot) { return this.format === BattleFormat.Triple && slot !== 1; },

  OnField(partyIdx) { return !!this.pField && this.pField.includes(partyIdx); },

  // the Team menu: switch the MonCub choosing right now for one from the bench
  *MultiSwapPicked(idx) {
    if (this.multiReplace >= 0) {
      const slot = this.multiReplace;
      this.multiReplace = -1; this.forcedSwap = false; this.busy = true; this.menu = Menu.Main;
      this.pField[slot] = idx;
      if (!this.fought.includes(idx)) this.fought.push(idx);
      this.mStages.delete(this.save.party[idx]);
      this.mDisp.set(this.save.party[idx], this.save.party[idx].hp);
      this.Bind(slot, -1);
      yield this.Say("Go, " + this.save.party[idx].Name + "!");
      yield this.ReplaceFainted();
      return;
    }
    this.cmds[this.cmdSlot] = { kind: "switch", swapTo: idx };
    this.menu = Menu.Main;
    this.NextCommandSlot(this.cmdSlot + 1);
  },

  // a Satchel item picked in a multi-battle: it's this MonCub's action for the turn
  MultiItemPicked(id, target) {
    if (!this.format || this.format === BattleFormat.Single || this.multiActing) return false;
    const it = Items.Get(id);
    if (it && it.Kind === ItemKind.Orb) { this.battleText = "You can't catch a trainer's MonCub!"; this.menu = Menu.Main; return true; }
    this.cmds[this.cmdSlot] = { kind: "item", item: id, itemTarget: target };
    this.menu = Menu.Main;
    this.NextCommandSlot(this.cmdSlot + 1);
    return true;
  },

  // ---------------- the turn ----------------
  *MultiTurn() {
    this.multiActing = true; this.busy = true;
    const acts = [], n = this.get_Slots();
    for (let i = 0; i < n; i++) if (this.cmds[i] && this.CanAct(true, i)) {
      const cm = this.cmds[i];
      acts.push({ player: true, slot: i, c: cm, prio: cm.kind === "move" ? Dex.Moves.get(cm.move).Priority : 6, spd: this.SpeedOf(this.FieldMon(true, i)), tie: Math.random() });
    }
    // the foes decide: a Rotation trainer sometimes turns its wheel to a better matchup first
    if (this.format === BattleFormat.Rotation && Random.value < 0.3) yield this.FoeRotate();
    for (let j = 0; j < n; j++) {
      if (!this.CanAct(false, j)) continue;
      const foe = this.FieldMon(false, j), reach = this.Targets(false, j);
      if (!reach.length) continue;
      const tgt = reach[Random.Range(0, reach.length)];
      this.Bind(-1, j);
      const act = this.FoeAction(foe, this.FieldMon(true, tgt));
      const cm = act === FoeHealsAction ? { kind: "heal" } : { kind: "move", move: act, target: tgt };
      acts.push({ player: false, slot: j, c: cm, prio: cm.kind === "move" ? Dex.Moves.get(cm.move).Priority : 6, spd: this.SpeedOf(foe), tie: Math.random() });
    }
    acts.sort((a, b) => a.prio !== b.prio ? b.prio - a.prio : (Math.abs(a.spd - b.spd) < 1e-6 ? a.tie - b.tie : b.spd - a.spd));
    for (const a of acts) {
      if (!this.CanActNow(a)) continue;
      yield this.DoAct(a);
      const r = { over: false };
      yield this.HandleFaints(r);
      if (r.over) { this.multiActing = false; return; }
    }
    // end of turn: hail, burns, poison, Regrow, held items, berries, for everyone on the field
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < n; i++) {
        const player = side === 0, c = this.FieldMon(player, i);
        if (!c || c.Fainted) continue;
        if (player) this.Bind(i, -1); else this.Bind(-1, i);
        yield this.EndOfTurnSide(player);
        this.StoreBound();
        const r = { over: false };
        yield this.HandleFaints(r);
        if (r.over) { this.multiActing = false; return; }
      }
    this.multiActing = false;
    yield this.ReplaceFainted();
  },

  CanActNow(a) {
    const c = this.FieldMon(a.player, a.slot);
    if (!c || c.Fainted) return false;
    if (this.format === BattleFormat.Rotation && a.slot !== (a.player ? this.rotP : this.rotE)) return false;
    return true;
  },

  *DoAct(a) {
    const c = a.c;
    if (c.kind === "switch") {
      const old = this.FieldMon(true, a.slot);
      yield this.Say("Come back, " + old.Name + "!");
      this.pField[a.slot] = c.swapTo;
      const nw = this.save.party[c.swapTo];
      if (!this.fought.includes(c.swapTo)) this.fought.push(c.swapTo);
      this.mStages.delete(nw); this.mDisp.set(nw, nw.hp);
      this.Bind(a.slot, -1);
      yield this.Say("Go, " + nw.Name + "!");
      return;
    }
    if (c.kind === "shift") {
      const t = this.pField[1]; this.pField[1] = this.pField[a.slot]; this.pField[a.slot] = t;
      yield this.Say(this.save.party[this.pField[1]].Name + " moved to the center!");
      return;
    }
    if (c.kind === "item") { this.Bind(a.slot, -1); yield this.UseBattleItem(c.item, c.itemTarget); return; }
    if (c.kind === "heal") { this.Bind(-1, a.slot); yield this.FoeHeals(); this.StoreBound(); return; }
    const mv = Dex.Moves.get(c.move), me = this.FieldMon(a.player, a.slot);
    if (a.player && c.move !== "Struggle") me.UsePP(c.move);
    const reach = this.Targets(a.player, a.slot);
    let targets;
    if (mv.TargetsSelf || (mv.IsStatus && !reach.length)) targets = [reach.length ? reach[0] : -1];
    else if (IsSpread(mv)) targets = reach;
    else {
      let t = c.target;
      const tc = this.FieldMon(!a.player, t);
      if (!tc || tc.Fainted || !reach.includes(t)) t = reach.length ? reach[Random.Range(0, reach.length)] : -1;
      targets = [t];
    }
    if (!targets.length || (targets[0] < 0 && !mv.TargetsSelf)) { yield this.Say(me.Name + " used " + mv.Name + "!"); yield this.Say("But there was no target..."); return; }
    this.spreadMult = targets.length > 1 ? 0.75 : 1;
    for (let k = 0; k < targets.length; k++) {
      if (a.player) this.Bind(a.slot, targets[k]); else this.Bind(targets[k], a.slot);
      const def = a.player ? this.Enemy : this.Active;
      if (k > 0 && (!def || def.Fainted)) continue;
      this.quietUse = k > 0;
      yield this.Attack(a.player ? this.Active : this.Enemy, a.player ? this.Enemy : this.Active, c.move, a.player);
      this.quietUse = false;
      this.StoreBound();
      if (me.Fainted) break;
    }
    this.spreadMult = 1;
  },

  *FoeRotate() {
    const dir = Random.value < 0.5 ? 1 : -1;
    let next = this.rotE;
    for (let k = 0; k < 3; k++) { next = (next + dir + 3) % 3; const c = this.FieldMon(false, next); if (c && !c.Fainted) break; }
    if (next === this.rotE) return;
    this.rotAnimE += dir; this.rotE = next;
    if (this.Sfx) this.Sfx("click");
    yield this.Say(this.trainer.D.name + " turned the wheel! " + this.FieldMon(false, this.rotE).Name + " is at the front!");
  },

  // after every action: anyone who fainted leaves the field. The foe sends in its next one straight away;
  // you pick yours once the turn is over. Sets r.over when the battle has ended.
  *HandleFaints(r) {
    const n = this.get_Slots();
    for (let j = 0; j < n; j++) {
      const foe = this.FieldMon(false, j);
      if (!foe || !foe.Fainted) continue;
      this.Bind(this.FirstLiving(true), j);
      if (this.Active && !this.Active.Fainted) yield this.GiveXp(foe);
      const owner = this.pairOf ? this.eOwner[this.eField[j]] : 0;
      this.eField[j] = -1;
      this.faintE = 0;
      // the next one from the trainer's bench (in a pair battle, from the same trainer)
      let next = -1;
      for (let k = 0; k < this.enemyTeam.length; k++) if (!this.enemyTeam[k].Fainted && !this.eField.includes(k) && (!this.pairOf || this.eOwner[k] === owner)) { next = k; break; }
      if (next >= 0) {
        this.eField[j] = next;
        this.mDisp.set(this.enemyTeam[next], this.enemyTeam[next].hp);
        this.save.MarkSeen(this.enemyTeam[next].speciesId);
        this.Bind(-1, j);
        yield this.Say(this.OwnerName(next) + " sent out " + this.enemyTeam[next].Name + "!");
        this.fought = this.pField.filter((i) => i >= 0 && !this.save.party[i].Fainted);
      } else if (this.format === BattleFormat.Rotation && j === this.rotE) {
        const alive = this.FirstLivingAny(false);
        if (alive >= 0) { this.rotE = alive; this.rotAnimE += 1; }
      }
    }
    if (this.enemyTeam.every((c) => c.Fainted)) {
      const fl = this.FirstLiving(true);
      this.Bind(fl >= 0 ? fl : 0, -1);
      this.enemyIdx = this.enemyTeam.length - 1;
      this.multiActing = false;
      yield this.BattleWon();
      r.over = true;
      return;
    }
    for (let i = 0; i < n; i++) {
      const c = this.FieldMon(true, i);
      if (!c || !c.Fainted || this.mGone.has(c)) continue;
      this.mGone.add(c);
      c.AddFriendship(-2);
      this.faintP = 0;
    }
    if (!this.save.party.some((c) => !c.Fainted)) {
      this.multiActing = false;
      yield this.PlayerFainted();
      r.over = true;
    }
  },

  // between turns: fill each empty slot from the bench (you choose), then the next turn starts
  *ReplaceFainted() {
    for (let i = 0; i < this.get_Slots(); i++) {
      const c = this.FieldMon(true, i);
      if (c && !c.Fainted) continue;
      let bench = false;
      for (let k = 0; k < this.save.party.length; k++) if (!this.save.party[k].Fainted && !this.OnField(k)) bench = true;
      if (!bench) { if (c) this.pField[i] = -1; continue; }
      this.multiReplace = i; this.forcedSwap = true; this.menu = Menu.Swap; this.busy = false;
      this.battleText = "Choose a MonCub to send out!";
      return;   // MultiSwapPicked carries on from here
    }
    if (this.format === BattleFormat.Rotation) {
      const f = this.FieldMon(true, this.rotP);
      if (!f || f.Fainted) { const alive = this.FirstLivingAny(true); if (alive >= 0) { this.rotAnimP += 1; this.rotP = alive; } }
    }
    this.mGone.clear();
    this.MultiCommandStart();
  },

  *EntryAbilities() {
    const n = this.get_Slots();
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < n; i++) {
        const player = side === 1, c = this.FieldMon(player, i);
        if (!c || c.Fainted) continue;
        const a = c.Ability;
        if (a !== "glare" && a !== "eerie_aura" && a !== "awe") continue;
        let first = true;
        for (let j = 0; j < n; j++) {
          const o = this.FieldMon(!player, j);
          if (!o || o.Fainted) continue;
          if (player) this.Bind(i, j); else this.Bind(j, i);
          if (first) { yield this.Say(this.SideName(player) + "'s " + c.AbilityName + "!"); first = false; }
          if (a === "glare" || a === "awe") yield this.ChangeStage(!player, "atk", -1);
          if (a === "eerie_aura" || a === "awe") yield this.ChangeStage(!player, "spd", -1);
          this.StoreBound();
        }
      }
  },

  UpdateMulti() {
    const dt = Time.deltaTime;
    for (const c of this.save.party.concat(this.enemyTeam)) {
      const d = this.mDisp.has(c) ? this.mDisp.get(c) : c.hp;
      this.mDisp.set(c, Mathf.MoveTowards(d, c.hp, dt * 60));
    }
    this.rotAnimP = Mathf.MoveTowards(this.rotAnimP, 0, dt * 3);
    this.rotAnimE = Mathf.MoveTowards(this.rotAnimE, 0, dt * 3);
    const kb = Keyboard.current;
    if (!this.busy && this.format === BattleFormat.Rotation && kb && this.mMenu === MultiMenu.Main && this.menu === Menu.Main) {
      if (kb.qKey.wasPressedThisFrame) this.Rotate(-1);
      if (kb.eKey.wasPressedThisFrame) this.Rotate(1);
    }
  },

  // ---------------- drawing (Gen 5 layouts) ----------------
  // where each slot stands: [centre x, ground y, size]
  SlotSpot(player, slot, ox) {
    if (this.format === BattleFormat.Rotation) {
      // a wheel of three: the front one big and bright, the two behind smaller
      const front = player ? this.rotP : this.rotE, anim = player ? this.rotAnimP : this.rotAnimE;
      const ang = (90 + 120 * (slot - front + anim)) * Mathf.Deg2Rad;
      const cx = player ? ox + 250 : ox + 710, cy = player ? 372 : 228, rx = player ? 120 : 95, ry = player ? 34 : 26;
      const x = cx + Math.cos(ang) * rx, y = cy + Math.sin(ang) * ry;
      const depth = (Math.sin(ang) + 1) / 2;
      const size = (player ? 210 : 180) * Mathf.Lerp(0.55, 1, depth);
      return [x, y + (player ? 30 : 22), size];
    }
    if (this.format === BattleFormat.Double)
      return player ? [ox + (slot === 0 ? 160 : 340), 410, 190] : [ox + (slot === 0 ? 620 : 800), 252, 165];
    return player ? [ox + 110 + slot * 140, 412 - (slot === 1 ? 8 : 0), 160] : [ox + 580 + slot * 125, 252 - (slot === 1 ? 6 : 0), 135];
  },

  FormatName() { return this.format === BattleFormat.Double ? "Double Battle" : this.format === BattleFormat.Triple ? "Triple Battle" : "Rotation Battle"; },

  DrawMultiBattle(vw) {
    const ox = (vw - 960) / 2, n = this.get_Slots();
    this.DrawBattleScene(vw, ox);
    if (this.format === BattleFormat.Rotation) { this.DrawWheel(false, ox); this.DrawWheel(true, ox); }
    const order = [];
    for (let i = 0; i < n; i++) order.push([false, i]);
    for (let i = 0; i < n; i++) order.push([true, i]);
    order.sort((a, b) => this.SlotSpot(a[0], a[1], ox)[1] - this.SlotSpot(b[0], b[1], ox)[1]);
    for (const [p, s] of order) this.DrawSlot(p, s, ox, vw);
    this.DrawFx(vw);
    this.DrawStatBox(ox);
    for (let j = 0; j < n; j++) this.DrawMiniBox(false, j, new Rect(ox + 14, 14 + j * 54, 300, 50));
    for (let i = 0; i < n; i++) this.DrawMiniBox(true, i, n === 2 ? new Rect(ox + 666, 300 + i * 54, 280, 50) : new Rect(ox + 666, 262 + i * 46, 280, 44));
    if (this.trainer) {
      GUI.Label(new Rect(ox + 330, 14, 300, 24), "<b>" + this.trainer.D.name + "</b>  <size=12>" + this.FormatName() + "</size>", this.small);
      for (let i = 0; i < this.enemyTeam.length; i++) {
        const old = GUI.color;
        if (this.enemyTeam[i].Fainted) GUI.color = new Color(0.4, 0.4, 0.4, 1);
        GUI.DrawTexture(new Rect(ox + 332 + i * 20, 38, 16, 16), this.orbTex);
        GUI.color = old;
      }
    }
    const tb = new Rect(ox + 15, 410, this.busy ? 930 : 560, 115);
    this.Panel(tb);
    GUI.Label(new Rect(tb.x + 16, tb.y + 12, tb.width - 32, tb.height - 24), this.battleText, this.label);
    if (this.busy) return;
    this.DrawMultiMenu(ox, vw);
  },

  DrawWheel(player, ox) {
    const cx = player ? ox + 250 : ox + 710, cy = player ? 402 : 250, rx = player ? 160 : 125, ry = player ? 44 : 34;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2 + Time.time * 0.2;
      this.Dot(new Vector2(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry), 3, new Color(1, 1, 1, 0.22));
    }
  },

  DrawSlot(player, slot, ox, vw) {
    const c = this.FieldMon(player, slot);
    if (!c) return;
    const bound = player ? slot === this.boundP : slot === this.boundE;
    const sink = bound ? (player ? this.faintP : this.faintE) : 0;
    if (c.Fainted && !(sink > 0 && sink < 1)) return;   // gone, or still sinking out of sight
    const [sx, sy, sz] = this.SlotSpot(player, slot, ox);
    const size = sz * SizeOf(c) * (player ? this.SendOutScale(this.playerIntro) : (this.trainer ? this.SendOutScale(this.enemyIntro) : 1));
    if (size <= 1) return;
    const bob = Math.sin(Time.time * 2.4 + slot + (player ? 1.5 : 0)) * 3;
    const shaking = (player ? this.playerShake : this.enemyShake) > 0;
    const shake = bound && shaking ? Math.sin(Time.time * 70) * 6 : 0;
    const r = new Rect(sx - size / 2 + shake, sy - size + bob, size, size);
    this.DrawShadow(new Vector2(sx, sy - size * 0.32), size * 0.75);
    const dim = this.format === BattleFormat.Rotation && slot !== (player ? this.rotP : this.rotE);
    const tex = player ? this.Back(c) : this.Front(c);
    const old = GUI.color;
    if (bound) {
      if (player) { this.cP = new Vector2(sx, sy - size / 2); this.sizePDraw = size; } else { this.cE = new Vector2(sx, sy - size / 2); this.sizeEDraw = size; }
      if (!(shaking && Mathf.Repeat(Time.time * 12, 1) < 0.3)) {
        if (dim) GUI.color = new Color(0.7, 0.7, 0.8, 1);
        this.DrawMon(r, tex, !player, sy + 4, vw);
        GUI.color = old;
      }
    } else {
      GUI.color = dim ? new Color(0.62, 0.62, 0.72, 0.9) : new Color(1, 1, 1, 1);
      GUI.DrawTexture(r, tex);
      GUI.color = old;
    }
    if (player && !this.busy && slot === this.cmdSlot) {
      const t = Mathf.Repeat(Time.time * 2, 1);
      GUI.Label(new Rect(sx - 10, r.y - 26 - t * 4, 20, 20), "<color=#FFD54F>▼</color>", this.label);
    }
  },

  DrawMiniBox(player, slot, r) {
    const c = this.FieldMon(player, slot);
    if (!c || c.Fainted) return;
    const front = this.format !== BattleFormat.Rotation || slot === (player ? this.rotP : this.rotE);
    this.Panel(r);
    if (player && !this.busy && slot === this.cmdSlot) this.Fill(new Rect(r.x, r.y, 4, r.height), new Color(1, 0.84, 0.3, 1));
    const old = GUI.color;
    if (!front) GUI.color = new Color(1, 1, 1, 0.6);
    GUI.Label(new Rect(r.x + 10, r.y + 2, 200, 24), "<b>" + c.Name + "</b>" + c.GenderTag + "<size=12>" + StatusTag(c.status) + "</size>", this.small);
    GUI.Label(new Rect(r.x + 225, r.y + 2, 70, 24), "Lv " + c.level, this.small);
    const d = this.mDisp.has(c) ? this.mDisp.get(c) : c.hp;
    this.HpBar(new Rect(r.x + 10, r.yMax - 18, r.width - (player ? 90 : 20), 12), d, c.MaxHp);
    if (player) GUI.Label(new Rect(r.xMax - 78, r.yMax - 24, 74, 24), "<size=12>" + Math.ceil(d) + "/" + c.MaxHp + "</size>", this.small);
    GUI.color = old;
  },

  DrawMultiMenu(ox, vw) {
    const me = this.FieldMon(true, this.cmdSlot);
    if (!me) return;
    const mb = new Rect(ox + 590, 410, 355, 115);
    this.Panel(mb);
    const bwid = 168, bh = 50, x1 = mb.x + 6, x2 = mb.x + 181, y1 = mb.y + 6, y2 = mb.y + 59;
    let firstSlot = true;
    for (let i = 0; i < this.cmdSlot; i++) if (this.CanAct(true, i)) firstSlot = false;
    if (this.menu === Menu.Swap) {
      this.DrawSwapList(new Rect(ox + 590, 40, 355, 360), false);
      if (!this.forcedSwap && GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) this.menu = Menu.Main;
      return;
    }
    if (this.menu === Menu.Bag) {
      this.DrawBag(vw, new Rect(ox + 20, 20, 920, 375));
      if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) { this.menu = Menu.Main; this.bagPickTarget = false; }
      return;
    }
    if (this.menu === Menu.BagTarget) {
      this.DrawSwapList(new Rect(ox + 590, 40, 355, 360), true);
      if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", this.button)) this.menu = Menu.Bag;
      return;
    }
    if (this.mMenu === MultiMenu.Main) {
      if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Fight</b>", this.button)) { if (me.NoPPLeft()) this.ChooseMove("Struggle"); else this.mMenu = MultiMenu.Fight; }
      if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Satchel</b>", this.button)) { this.OpenBag(true); this.menu = Menu.Bag; }
      if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Team</b>", this.button)) this.menu = Menu.Swap;
      if (this.CanShift(this.cmdSlot)) {
        if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Shift</b>", this.button)) { this.cmds[this.cmdSlot] = { kind: "shift" }; this.NextCommandSlot(this.cmdSlot + 1); }
      } else {
        GUI.enabled = !firstSlot;
        if (GUI.Button(new Rect(x2, y2, bwid, bh), firstSlot ? "<color=#888888>Run</color>" : "<b>Back</b>", this.button)) this.PrevCommandSlot();
        GUI.enabled = true;
      }
      if (this.format === BattleFormat.Rotation) {
        GUI.enabled = !this.rotatedThisTurn;
        // in the message box, under "What will ... do?"
        if (GUI.Button(new Rect(ox + 31, 470, 170, 42), "\u21BA Rotate (Q)", this.button)) this.Rotate(-1);
        if (GUI.Button(new Rect(ox + 211, 470, 170, 42), "Rotate (E) \u21BB", this.button)) this.Rotate(1);
        GUI.enabled = true;
      }
    } else if (this.mMenu === MultiMenu.Fight) {
      const moves = me.KnownMoves();
      const slots = [new Rect(x1, y1, bwid, bh), new Rect(x2, y1, bwid, bh), new Rect(x1, y2, bwid, bh), new Rect(x2, y2, bwid, bh)];
      for (let i = 0; i < moves.length; i++) {
        const mv = Dex.Moves.get(moves[i]), ppNow = me.PP(moves[i]), ppMax = Creature.MaxPP(moves[i]);
        const tag = IsSpread(mv) ? " · <color=#80D8FF>hits all</color>" : "";
        const txt = "<b>" + mv.Name + "</b>\n<size=12>" + ElementTypeNames[mv.Type].toUpperCase() + " · " + (mv.IsStatus ? "status" : mv.Power) + tag + " · PP " + ppNow + "/" + ppMax + "</size>";
        const pick = moves[i];
        GUI.enabled = ppNow > 0;
        if (GUI.Button(slots[i], txt, this.button)) this.ChooseMove(pick);
        GUI.enabled = true;
      }
      if (GUI.Button(new Rect(mb.x + mb.width - 70, mb.y - 34, 70, 30), "Back", this.button)) this.mMenu = MultiMenu.Main;
    } else if (this.mMenu === MultiMenu.Target) {
      const mv = Dex.Moves.get(this.pickedMove), t = this.Targets(true, this.cmdSlot);
      GUI.Label(new Rect(mb.x, mb.y - 30, 355, 26), "<size=13>Use " + mv.Name + " on which foe?</size>", this.small);
      for (let k = 0; k < t.length && k < 3; k++) {
        const foe = this.FieldMon(false, t[k]), eff = Dex.Effectiveness(mv.Type, foe.Species);
        const hint = mv.IsStatus ? "" : eff === 0 ? " <color=#999999>no effect</color>" : eff > 1 ? " <color=#7CFF7C>strong!</color>" : eff < 1 ? " <color=#FF9A9A>weak</color>" : "";
        const r = t.length <= 2 ? new Rect(k === 0 ? x1 : x2, y1, bwid, bh) : new Rect(mb.x + 6 + k * 116, y1, 112, bh);
        const pick = t[k];
        if (GUI.Button(r, "<b>" + foe.Name + "</b>\n<size=12>" + hint + "</size>", this.button)) {
          this.cmds[this.cmdSlot] = { kind: "move", move: this.pickedMove, target: pick };
          this.NextCommandSlot(this.cmdSlot + 1);
        }
      }
      if (GUI.Button(new Rect(x1, y2, 343, bh), "Back", this.button)) this.mMenu = MultiMenu.Fight;
    }
  },
});
