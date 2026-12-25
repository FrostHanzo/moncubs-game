// Port of GameData.cs: types, moves, MonCubs (species) and save data.
import { Color, Mathf, Random, Resources, Debug } from "./engine.js";
import { World } from "./WorldData.js";

export const ElementTypeNames = ["Normal", "Fire", "Water", "Grass", "Electric", "Ice", "Fighting", "Poison", "Ground",
  "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"];
export const ElementType = {};
ElementTypeNames.forEach((n, i) => (ElementType[n] = i));
export function TypeName(t) { return ElementTypeNames[t]; }

// Gen 4-5 physical/special split: punches, bites and charges hit with Attack against Defense;
// beams, blasts, waves and breaths with Sp. Atk against Sp. Def. Names decide; the type decides the rest (like Gen 3).
const PhysicalWords = ["Tackle", "Bite", "Slam", "Charge", "Dash", "Crash", "Lash", "Pelt", "Spark", "Nip", "Shard", "Crush",
  "Jab", "Kick", "Punch", "Strike", "Sting", "Toss", "Fang", "Peck", "Slash", "Dive", "Poke", "Drop", "Landslide", "Claw", "Rush", "Swipe",
  "Ambush", "Tap", "Grind", "Pounce", "Flop", "Chomp", "Blaze", "Undertow", "Whip", "Snap", "Lance", "Dart", "Snowball", "Uppercut", "Smash",
  "Stomp", "Burrow", "Slice", "Spin", "Swarm", "Megapincer", "Fist", "Rockfall", "Step", "Rake", "Hammer", "Toss"];
const SpecialWords = ["Ember", "Puff", "Burst", "Jet", "Shot", "Wave", "Storm", "Beam", "Zap", "Miasma", "Slap", "Rumble",
  "Gust", "Pulse", "Blast", "Spook", "Haunt", "Terror", "Fury", "Cannon", "Twinkle", "Spit", "Firestream", "Riptide", "Sip", "Drain", "Gale",
  "Bolt", "Breath", "Howl", "Corrode", "Bomb", "Roar", "Mudslide", "Flap", "Psyburst", "Orb", "Glow", "Glimmer", "Torrent", "Smog"];
const SpecialTypeNames = ["Fire", "Water", "Grass", "Electric", "Ice", "Psychic", "Dragon", "Dark", "Fairy"];
function CategoryOf(name, type) {
  const words = name.split(" "), last = words[words.length - 1];
  if (SpecialWords.includes(last)) return true;
  if (PhysicalWords.includes(last)) return false;
  for (const w of words) { if (SpecialWords.includes(w)) return true; if (PhysicalWords.includes(w)) return false; }
  return SpecialTypeNames.includes(ElementTypeNames[type]);
}
// Sp. Atk and Sp. Def for every species, from its types and its other stats (same integer maths as Unity)
function Lean(t) {
  const n = ElementTypeNames[t];
  if (["Fire", "Water", "Grass", "Electric", "Ice", "Psychic", "Dragon", "Fairy", "Ghost"].includes(n)) return 2;
  if (["Fighting", "Rock", "Ground", "Steel", "Bug"].includes(n)) return -2;
  return 0;
}
export function DeriveSpecialStats(s) {
  const lean = Lean(s.Type) * 2 + (s.HasType2 ? Lean(s.Type2) : 0);
  const wob = (s.Id * 37 + 11) % 21 - 10, wob2 = (s.Id * 53 + 7) % 21 - 10;
  const mid = Math.trunc((s.BaseAtk + s.BaseDef) / 2);
  s.BaseSAtk = Math.max(10, Math.trunc(s.BaseAtk * (100 + lean * 3) / 100) + Math.trunc(wob / 2));
  s.BaseSDef = Math.max(10, Math.trunc((s.BaseDef * (100 + wob2) + mid * 10) / 110) + lean);
}

export class MoveData {
  constructor(name, type, power, accuracy, effect = "", chance = 0, amount = 0) {
    this.Name = name; this.Type = type; this.Power = power; this.Accuracy = accuracy; this.Effect = effect || ""; this.Chance = chance; this.Amount = amount;
    this.Special = power > 0 && CategoryOf(name, type);
  }
  get IsStatus() { return this.Power <= 0; }
  get CategoryName() { return this.IsStatus ? "Status" : this.Special ? "Special" : "Physical"; }
  get TargetsSelf() { return ["atk+", "def+", "spd+", "crit+", "bulk", "dance", "heal"].includes(this.Effect); }
  get Priority() { return this.Effect === "priority" ? 1 : 0; }
  get EffectText() {
    const c = this.Chance;
    switch (this.Effect) {
      case "brn": return c >= 100 ? "Burns the target." : "May burn (" + c + "%).";
      case "psn": return c >= 100 ? "Poisons the target." : "May poison (" + c + "%).";
      case "par": return c >= 100 ? "Paralyzes the target." : "May paralyze (" + c + "%).";
      case "slp": return "Puts the target to sleep.";
      case "frz": return "May freeze (" + c + "%).";
      case "flinch": return "May make the target flinch (" + c + "%).";
      case "atk+": return c >= 100 ? "Raises your Attack." : "May raise your Attack.";
      case "def+": return "Raises your Defense.";
      case "spd+": return "Raises your Speed.";
      case "crit+": return "Makes critical hits likelier.";
      case "bulk": return "Raises your Attack and Defense.";
      case "dance": return "Raises your Attack and Speed.";
      case "foeatk-": return c >= 100 ? "Lowers the target's Attack." : "May lower the target's Attack.";
      case "foedef-": return c >= 100 ? "Lowers the target's Defense." : "May lower the target's Defense.";
      case "foespd-": return c >= 100 ? "Lowers the target's Speed." : "May lower the target's Speed.";
      case "heal": return "Restores half your HP.";
      case "drain": return "Heals you by half the damage dealt.";
      case "recoil": return "You take some damage too.";
      case "priority": return "Always goes first.";
      case "highcrit": return "High critical-hit ratio.";
      case "twice": return "Hits twice.";
      default: return "";
    }
  }
}

export class SpeciesData {
  constructor() { this.EvolvesTo = -1; this.Size = 1; this.Parts = []; this.LMs = []; }
  get TypeText() { return this.HasType2 ? TypeName(this.Type) + " / " + TypeName(this.Type2) : TypeName(this.Type); }
}

const Chart = [];

export const Dex = {
  Moves: new Map(),
  Species: [],
  WildPool: [],
  _ready: false,

  init() {
    if (this._ready) return;
    this._ready = true;
    buildChart();
    const ta = Resources.Load("moncubs");
    if (!ta) { Debug.LogError("moncubs.json is missing"); return; }
    const file = JSON.parse(ta.text);
    for (const m of file.moves) this.Moves.set(m.name, new MoveData(m.name, parseType(m.type), m.power | 0, m.accuracy | 0, m.effect, m.chance | 0, m.amount | 0));
    this.Moves.set("Struggle", new MoveData("Struggle", ElementType.Normal, 50, 100, "recoil", 25, 0));   // when no PP is left
    for (const j of file.species) {
      const s = new SpeciesData();
      Object.assign(s, {
        Id: j.id, Name: j.name, Type: parseType(j.type), HasType2: !!j.type2,
        Stage: j.stage, EvolvesTo: j.evolvesTo, EvolveLevel: j.evolveLevel,
        BaseHp: j.hp, BaseAtk: j.atk, BaseDef: j.def, BaseSpd: j.spd, BaseSAtk: 0, BaseSDef: 0,
        Main: Dex.Hex(j.main), Accent: Dex.Hex(j.accent), Feature: j.feature || "",
        Body: j.body || "", Parts: j.parts || [], Pattern: j.pattern || "none",
        Eyes: j.eyes || "normal", Size: !j.size || j.size <= 0 ? 1 : j.size,
        Moves: j.moves || [], LearnAt: j.learnAt || [], LMs: j.lms || [], CatchRate: j.catchRate,
        Rarity: j.rarity | 0, Legendary: !!j.legendary, Blurb: j.blurb, Design: j.design || null, DexNo: j.dexNo > 0 ? j.dexNo : j.id + 1,
      });
      if (s.HasType2) s.Type2 = parseType(j.type2);
      DeriveSpecialStats(s);
      this.Species.push(s);
      if (s.Stage === 1 && !s.Legendary) for (let r = 0; r < s.Rarity; r++) this.WildPool.push(s.Id);
    }
  },

  get Count() { return this.Species.length; },
  // MonDex order, like the Pokédex: families together, starters first, legends last (Tools/gen_dexorder.py)
  get Order() {
    if (!this._order || this._order.length !== this.Species.length)
      this._order = this.Species.map((s) => s.Id).sort((a, b) => (this.Species[a].DexNo - this.Species[b].DexNo) || (a - b));
    return this._order;
  },

  Hex(h) {
    if (!h) return Color.magenta;
    let x = h.replace("#", "");
    if (x.length === 3) x = x.split("").map((c) => c + c).join("");
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(x)) return Color.magenta;
    return new Color(parseInt(x.slice(0, 2), 16) / 255, parseInt(x.slice(2, 4), 16) / 255, parseInt(x.slice(4, 6), 16) / 255, x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1);
  },

  TypeMultiplier(atk, def) { return Chart[atk][def]; },
  Effectiveness(atk, def) { let m = this.TypeMultiplier(atk, def.Type); if (def.HasType2) m *= this.TypeMultiplier(atk, def.Type2); return m; },

  TypeColor(t) {
    const c = { Fire: "#EE8130", Water: "#6390F0", Grass: "#7AC74C", Electric: "#E0B81C", Ice: "#5FBDB8", Fighting: "#C22E28", Poison: "#A33EA1", Ground: "#C9A23F", Flying: "#8E74E0",
      Psychic: "#F95587", Bug: "#8FA316", Rock: "#B6A136", Ghost: "#735797", Dragon: "#6F35FC", Dark: "#705746", Steel: "#8E8EAA", Fairy: "#D685AD" }[TypeName(t)];
    return Dex.Hex(c || "#A8A77A");
  },
};

function parseType(t) { const i = ElementTypeNames.indexOf(t); return i < 0 ? 0 : i; }

function buildChart() {
  for (let a = 0; a < 18; a++) { Chart[a] = []; for (let d = 0; d < 18; d++) Chart[a][d] = 1; }
  const set = (atk, mult, ...defs) => { for (const d of defs) Chart[atk][d] = mult; };
  const T = ElementType;
  const N = T.Normal, Fi = T.Fire, W = T.Water, G = T.Grass, E = T.Electric, I = T.Ice, Fg = T.Fighting, P = T.Poison, Gr = T.Ground,
    Fl = T.Flying, Ps = T.Psychic, B = T.Bug, R = T.Rock, Gh = T.Ghost, Dr = T.Dragon, Dk = T.Dark, S = T.Steel, Fa = T.Fairy;
  set(N, 0.5, R, S); set(N, 0, Gh);
  set(Fi, 2, G, I, B, S); set(Fi, 0.5, Fi, W, R, Dr);
  set(W, 2, Fi, Gr, R); set(W, 0.5, W, G, Dr);
  set(E, 2, W, Fl); set(E, 0.5, E, G, Dr); set(E, 0, Gr);
  set(G, 2, W, Gr, R); set(G, 0.5, Fi, G, P, Fl, B, Dr, S);
  set(I, 2, G, Gr, Fl, Dr); set(I, 0.5, Fi, W, I, S);
  set(Fg, 2, N, I, R, Dk, S); set(Fg, 0.5, P, Fl, Ps, B, Fa); set(Fg, 0, Gh);
  set(P, 2, G, Fa); set(P, 0.5, P, Gr, R, Gh); set(P, 0, S);
  set(Gr, 2, Fi, E, P, R, S); set(Gr, 0.5, G, B); set(Gr, 0, Fl);
  set(Fl, 2, G, Fg, B); set(Fl, 0.5, E, R, S);
  set(Ps, 2, Fg, P); set(Ps, 0.5, Ps, S); set(Ps, 0, Dk);
  set(B, 2, G, Ps, Dk); set(B, 0.5, Fi, Fg, P, Fl, Gh, S, Fa);
  set(R, 2, Fi, I, Fl, B); set(R, 0.5, Fg, Gr, S);
  set(Gh, 2, Ps, Gh); set(Gh, 0.5, Dk); set(Gh, 0, N);
  set(Dr, 2, Dr); set(Dr, 0.5, S); set(Dr, 0, Fa);
  set(Dk, 2, Ps, Gh); set(Dk, 0.5, Fg, Dk, Fa);
  set(S, 2, I, R, Fa); set(S, 0.5, Fi, W, E, S);
  set(Fa, 2, Fg, Dr, Dk); set(Fa, 0.5, Fi, P, S);
}

const idiv = (a, b) => Math.trunc(a / b);
// 25 natures like Gen 3-5: every stat pair, plus five that change nothing. The first nine are the old ones, so saves keep theirs.
export const NatureNames = ["Easygoing", "Reckless", "Stubborn", "Gentle", "Curious", "Steady", "Timid", "Hasty", "Cheerful",
  "Fierce", "Brash", "Guarded", "Rugged", "Brisk", "Zippy", "Clever", "Dreamy", "Thoughtful", "Witty",
  "Serene", "Polite", "Patient", "Wary", "Mellow", "Plain"];
const NatUp =   [-1, 0, 0, 1, -1, 1, 2, 2, -1,  0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, -1, -1];
const NatDown = [-1, 1, 2, 0, -1, 2, 0, 1, -1,  3, 4, 3, 4, 3, 4, 0, 1, 2, 4, 0, 1, 2, 3, -1, -1];   // 0 Atk, 1 Def, 2 Speed, 3 Sp. Atk, 4 Sp. Def
export const Abilities = {
  blaze_heart: ["Blaze Heart", "Fire moves are 50% stronger when HP is low."], tide_heart: ["Tide Heart", "Water moves are 50% stronger when HP is low."],
  leaf_heart: ["Leaf Heart", "Grass moves are 50% stronger when HP is low."], glare: ["Glare", "Lowers the foe's Attack when it comes out."],
  eerie_aura: ["Eerie Aura", "Lowers the foe's Speed when it comes out."], awe: ["Awe", "Its presence lowers the foe's Attack and Speed."],
  static: ["Static", "May paralyze a foe that hits it."], flame_body: ["Flame Body", "May burn a foe that hits it."],
  frost_body: ["Frost Body", "Sometimes freezes a foe that hits it."], poison_touch: ["Poison Touch", "May poison the foe when it hits."],
  levitate: ["Levitate", "Floats, so Ground moves miss it."], thick_fur: ["Thick Fur", "Takes half damage from Fire and Ice moves."],
  sturdy: ["Sturdy", "Survives a knockout hit with 1 HP when at full HP."], solid_rock: ["Solid Rock", "Takes less damage from super effective moves."],
  scales: ["Scales", "Takes half damage when at full HP."], swift: ["Swift", "Its Speed is 50% higher."], sharp_eye: ["Sharp Eye", "Lands critical hits more often."],
  iron_fist: ["Iron Fist", "Its attacks are 20% stronger."], adaptable: ["Adaptable", "Moves of its own type get a bigger bonus."],
  regrow: ["Regrow", "Restores a little HP every turn."], mind_guard: ["Mind Guard", "Can't fall asleep or be paralyzed."],
};
const TypeAbilities = {
  Normal: ["adaptable", "thick_fur"], Fire: ["blaze_heart", "flame_body"], Water: ["tide_heart", "adaptable"], Grass: ["leaf_heart", "regrow"],
  Electric: ["static", "swift"], Ice: ["thick_fur", "frost_body"], Fighting: ["iron_fist", "glare"], Poison: ["poison_touch", "regrow"],
  Ground: ["solid_rock", "sturdy"], Flying: ["swift", "sharp_eye"], Psychic: ["mind_guard", "levitate"], Bug: ["swift", "regrow"],
  Rock: ["sturdy", "solid_rock"], Ghost: ["levitate", "eerie_aura"], Dragon: ["scales", "glare"], Dark: ["glare", "sharp_eye"],
  Steel: ["sturdy", "solid_rock"], Fairy: ["regrow", "mind_guard"],
};

export class Creature {
  constructor() {
    this.speciesId = 0; this.level = 1; this.xp = 0; this.hp = 0; this.following = false;
    this.moves = []; this.status = ""; this.sleepTurns = 0; this.held = "";
    this.evHp = 0; this.evAtk = 0; this.evDef = 0; this.evSpd = 0; this.shiny = false; this.gender = 0; this.friendship = 70; this.ribbons = []; this.ppFor = []; this.ppLeft = [];
  }
  static get ShinyOdds() { return 4096; }
  // Like Pokemon: legendaries have no gender, first partners are usually male (7 in 8), everyone else is 50/50.
  static FemaleChance(id) {
    const s = Dex.Species[id];
    if (s.Legendary) return -1;
    for (let start = 0; start <= 2; start++)
      for (let k = start, guard = 0; k >= 0 && guard < 4; k = Dex.Species[k].EvolvesTo, guard++) if (k === id) return 0.125;
    return 0.5;
  }
  static RollGender(id) { const f = Creature.FemaleChance(id); return f < 0 ? 3 : (Random.value < f ? 2 : 1); }
  static BaseForm(id) {
    for (let guard = 0; guard < 4; guard++) { const prev = Dex.Species.find((s) => s.EvolvesTo === id); if (!prev) break; id = prev.Id; }
    return id;
  }
  get GenderTag() { return this.gender === 1 ? " <color=#64B5F6>♂</color>" : this.gender === 2 ? " <color=#F48FB1>♀</color>" : ""; }
  static from(o) { return Object.assign(new Creature(), o); }

  get Species() { return Dex.Species[this.speciesId]; }
  get Name() { return this.nickname ? this.nickname : this.Species.Name; }
  Bonus(ev) { return idiv(ev * this.level, 400); }
  get MaxHp() { return idiv(this.Species.BaseHp * 2 * this.level, 50) + this.level + 10 + this.Bonus(this.evHp); }
  get Atk() { return this.Nat(idiv(this.Species.BaseAtk * 2 * this.level, 50) + 5 + this.Bonus(this.evAtk), 0); }
  get Def() { return this.Nat(idiv(this.Species.BaseDef * 2 * this.level, 50) + 5 + this.Bonus(this.evDef), 1); }
  get Spd() { return this.Nat(idiv(this.Species.BaseSpd * 2 * this.level, 50) + 5 + this.Bonus(this.evSpd), 2); }
  get SAtk() { return this.Nat(idiv(this.Species.BaseSAtk * 2 * this.level, 50) + 5 + this.Bonus(this.evAtk), 3); }
  get SDef() { return this.Nat(idiv(this.Species.BaseSDef * 2 * this.level, 50) + 5 + this.Bonus(this.evDef), 4); }
  // natures (Gen 3+): one stat +10%, another -10% (integer maths, same as Unity)
  Nat(v, stat) {
    const n = this.nature;
    if (n === undefined || n < 0 || n >= NatUp.length) return v;
    if (NatUp[n] === stat) return idiv(v * 11, 10);
    if (NatDown[n] === stat) return idiv(v * 9, 10);
    return v;
  }
  get NatureName() { const n = this.nature; return n >= 0 && n < NatureNames.length ? NatureNames[n] : "Easygoing"; }
  get NatureText() { const n = this.nature, st = ["Attack", "Defense", "Speed", "Sp. Atk", "Sp. Def"]; if (!(n >= 0) || NatUp[n] < 0) return "No stat changes"; return st[NatUp[n]] + " up, " + st[NatDown[n]] + " down"; }
  // abilities (Gen 3+): every family has one, picked by its type
  static AbilityOf(id) {
    const s = Dex.Species[id];
    if (s.Legendary) return "awe";
    const b = Creature.BaseForm(id), opts = TypeAbilities[TypeName(Dex.Species[b].Type)];
    return opts[b <= 2 ? 0 : b % 2];
  }
  get Ability() { return Creature.AbilityOf(this.speciesId); }
  get AbilityName() { return Abilities[this.Ability][0]; }
  get AbilityDesc() { return Abilities[this.Ability][1]; }
  get Fainted() { return this.hp <= 0; }
  get XpToNext() { return this.level * 20; }
  get CanEvolveAtAll() { return this.Species.EvolvesTo >= 0; }
  get CanEvolve() { return this.Species.EvolvesTo >= 0 && this.level >= this.Species.EvolveLevel && !this.Fainted && this.held !== "still_stone"; }

  static Create(id, lvl) {
    const c = new Creature(); c.speciesId = id; c.level = lvl; c.xp = 0;
    c.gender = Creature.RollGender(id);
    c.nature = Random.Range(0, NatureNames.length);
    c.hp = c.MaxHp; c.moves = c.LevelMoves();
    return c;
  }
  Heal() { this.hp = this.MaxHp; this.status = ""; this.sleepTurns = 0; this.RestorePP(); }
  // PP: each move can be used a set number of times until the MonCub rests
  static MaxPP(move) { const m = Dex.Moves.get(move); if (!m) return 10; if (m.IsStatus) return 20; return m.Power >= 110 ? 5 : m.Power >= 90 ? 10 : m.Power >= 70 ? 15 : m.Power >= 50 ? 25 : 35; }
  PP(move) { if (!this.ppFor) return Creature.MaxPP(move); const i = this.ppFor.indexOf(move); return i < 0 ? Creature.MaxPP(move) : this.ppLeft[i]; }
  UsePP(move) { if (!this.ppFor) { this.ppFor = []; this.ppLeft = []; } let i = this.ppFor.indexOf(move); if (i < 0) { this.ppFor.push(move); this.ppLeft.push(Creature.MaxPP(move)); i = this.ppFor.length - 1; } this.ppLeft[i] = Math.max(0, this.ppLeft[i] - 1); }
  RestorePP() { this.ppFor = []; this.ppLeft = []; }
  AllPPFull() { return this.KnownMoves().every((m) => this.PP(m) >= Creature.MaxPP(m)); }
  NoPPLeft() { return this.KnownMoves().every((m) => this.PP(m) <= 0); }
  // friendship (Gen 2+): grows as you walk and level up together
  get Hearts() { const f = this.friendship ?? 70; return f >= 220 ? 5 : f >= 170 ? 4 : f >= 120 ? 3 : f >= 70 ? 2 : f >= 30 ? 1 : 0; }
  AddFriendship(n) { this.friendship = Mathf.Clamp((this.friendship ?? 70) + n, 0, 255); }
  Evolve() { const oldMax = this.MaxHp; this.speciesId = this.Species.EvolvesTo; this.hp = Math.max(1, this.hp + this.MaxHp - oldMax); }

  LevelMoves() {
    const list = [], sp = this.Species;
    for (let i = 0; i < sp.Moves.length; i++)
      if (sp.LearnAt[i] <= this.level && Dex.Moves.has(sp.Moves[i]) && !list.includes(sp.Moves[i])) list.push(sp.Moves[i]);
    if (!list.length) list.push("Tackle");
    while (list.length > 4) list.shift();
    return list;
  }
  EnsureMoves() {
    if (!this.moves) this.moves = [];
    this.moves = this.moves.filter((m) => Dex.Moves.has(m));
    if (!this.moves.length) this.moves = this.LevelMoves();
    if (this.status == null) this.status = "";
    if (this.held == null) this.held = "";
  }
  KnownMoves() { this.EnsureMoves(); return this.moves; }
  CanLearnLM(n) { return !!this.Species.LMs && this.Species.LMs.includes(n); }
  LearnAuto(move) {
    this.EnsureMoves();
    if (this.moves.includes(move)) return "";
    if (this.moves.length < 4) { this.moves.push(move); return this.Name + " learned " + move + "!"; }
    let worst = 0;
    for (let i = 1; i < this.moves.length; i++) if (Creature.Strength(this.moves[i]) < Creature.Strength(this.moves[worst])) worst = i;
    const old = this.moves[worst];
    this.moves[worst] = move;
    return this.Name + " forgot " + old + " and learned " + move + "!";
  }
  static Strength(m) { const d = Dex.Moves.get(m); if (!d) return -1; return d.IsStatus ? 50 : d.Power; }
  GainXp(amount) {
    const msgs = [];
    this.xp += amount;
    while (this.xp >= this.XpToNext && this.level < 100) {
      this.xp -= this.XpToNext;
      const oldMax = this.MaxHp;
      this.level++;
      this.hp += this.MaxHp - oldMax;
      msgs.push(this.Name + " grew to level " + this.level + "!");
      msgs.push(...this.LearnLevelMoves());
    }
    return msgs;
  }
  LearnLevelMoves() {
    const msgs = [], sp = this.Species;
    for (let i = 0; i < sp.Moves.length; i++)
      if (sp.LearnAt[i] === this.level && Dex.Moves.has(sp.Moves[i])) { const m = this.LearnAuto(sp.Moves[i]); if (m !== "") msgs.push(m); }
    return msgs;
  }
  static StatusName(s) { return { brn: "burned", psn: "poisoned", par: "paralyzed", slp: "asleep", frz: "frozen" }[s] || ""; }
}

export class BagItem { constructor(id = "", count = 0) { this.id = id; this.count = count; } }

export class SaveData {
  constructor() {
    this.version = 0; this.playerName = ""; this.trainerId = 0; this.playSeconds = 0;
    this.textSpeed = 1; this.boxColor = 0; this.boxBorder = 0; this.textStyle = 0; this.battleAnims = 0; this.volumeDown = 0;
    this.mapId = ""; this.x = 0; this.y = 0; this.facing = 0; this.orbs = 0; this.caught = 0; this.coins = 0;
    this.badges = []; this.visited = []; this.champion = false; this.bag = [];
    this.healMap = ""; this.healX = 0; this.healY = 0; this.repelSteps = 0; this.surfing = false; this.biking = false; this.rematchDay = 0; this.rematched = []; this.safariSteps = 0; this.safariX = 0; this.safariY = 0; this.safariMap = ""; this.towerBest = 0; this.berryPlots = []; this.contestRanks = []; this.whistle = 0;
    this.party = []; this.box = []; this.seenIds = []; this.caughtIds = []; this.defeated = []; this.flags = []; this.mapVersion = 0;
    this.starter = -1; this.roamHp = 0; this.hallOfFame = []; this.friendSteps = 0;
    this.playerGender = 0; this.daycare = []; this.daycareFrom = []; this.daycareSteps = 0; this.daycareEgg = false; this.eggs = [];
  }
  static fromJson(json) {
    const s = Object.assign(new SaveData(), JSON.parse(json));
    s.party = (s.party || []).map((c) => Creature.from(c));
    s.box = (s.box || []).map((c) => Creature.from(c));
    s.daycare = (s.daycare || []).map((c) => Creature.from(c));
    s.bag = (s.bag || []).map((b) => Object.assign(new BagItem(), b));
    return s;
  }
  HasFlag(f) { return !f || (!!this.flags && this.flags.includes(f)); }

  FixUp() {
    for (const k of ["party", "box", "seenIds", "caughtIds", "defeated", "badges", "visited", "bag", "flags", "daycare", "daycareFrom", "eggs", "hallOfFame", "rematched", "berryPlots", "contestRanks"]) if (!this[k]) this[k] = [];
    if (this.starter === undefined) this.starter = -1;
    if (!this.friendSteps) this.friendSteps = 0;
    if (!this.rematchDay) this.rematchDay = 0;
    for (const k of ["safariSteps", "safariX", "safariY", "towerBest"]) if (!this[k]) this[k] = 0;
    if (this.biking === undefined) this.biking = false;
    if (this.badges.length >= 5 && this.Count("sky_whistle") === 0) this.AddItem("sky_whistle", 1);   // Fly came with the 5th badge
    if (this.champion && !this.flags.includes("champion")) this.flags.push("champion");
    while (this.daycareFrom.length < this.daycare.length) this.daycareFrom.push(this.daycare[this.daycareFrom.length].level);
    for (const list of [this.party, this.box, this.daycare]) for (const c of list) {
      if (!c.gender) c.gender = Creature.RollGender(c.speciesId);
      if (c.nature === undefined || c.nature < 0) c.nature = Random.Range(0, NatureNames.length);
    }
    if (!this.playerName) this.playerName = "Trainer";
    if (this.trainerId === 0) this.trainerId = Random.Range(10000, 99999);
    for (const c of this.party) { this.MarkCaught(c.speciesId); c.EnsureMoves(); }
    for (const c of this.box) { this.MarkCaught(c.speciesId); c.EnsureMoves(); }
    if (this.version < 3) {
      if (this.orbs > 0) this.AddItem("catch_orb", this.orbs);
      this.orbs = 0;
      if (this.coins < 3000) this.coins = 3000;
      this.AddItem("potion", 3);
      this.mapId = World.StartMap; this.x = World.StartX; this.y = World.StartY;
      this.healMap = World.StartMap; this.healX = World.StartX; this.healY = World.StartY;
      this.version = 3;
    }
    if (this.mapVersion < World.MapVersion) {
      // the world layout changed: wake up at the last Rest Center you used (their insides don't change)
      if (this.healMap && this.healMap.startsWith("center_") && World.Maps.has(this.healMap)) { this.mapId = this.healMap; this.x = this.healX; this.y = this.healY; }
      else { this.mapId = World.StartMap; this.x = World.StartX; this.y = World.StartY; this.healMap = World.StartMap; this.healX = World.StartX; this.healY = World.StartY; }
      this.surfing = false;
      this.mapVersion = World.MapVersion;
    }
    if (!this.mapId || !World.Maps.has(this.mapId)) { this.mapId = World.StartMap; this.x = World.StartX; this.y = World.StartY; }
    if (!this.healMap || !World.Maps.has(this.healMap)) { this.healMap = World.StartMap; this.healX = World.StartX; this.healY = World.StartY; }
  }

  PlayTimeText() { const t = Math.floor(this.playSeconds); return Math.trunc(t / 3600) + ":" + String(Math.trunc(t / 60) % 60).padStart(2, "0"); }
  MarkSeen(id) { if (!this.seenIds.includes(id)) this.seenIds.push(id); }
  MarkCaught(id) { this.MarkSeen(id); if (!this.caughtIds.includes(id)) this.caughtIds.push(id); }
  Seen(id) { return this.seenIds.includes(id); }
  Caught(id) { return this.caughtIds.includes(id); }
  Count(id) { for (const b of this.bag) if (b.id === id) return b.count; return 0; }
  AddItem(id, n) { for (const b of this.bag) if (b.id === id) { b.count += n; return; } this.bag.push(new BagItem(id, n)); }
  TakeItem(id) {
    for (let i = 0; i < this.bag.length; i++)
      if (this.bag[i].id === id && this.bag[i].count > 0) { this.bag[i].count--; if (this.bag[i].count === 0) this.bag.splice(i, 1); return true; }
    return false;
  }
}
