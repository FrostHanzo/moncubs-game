// Port of Items.cs: every Satchel item, plus what each Mart sells.
import { Color, Resources, Debug } from "./engine.js";

export const ItemKind = { Orb: "Orb", Medicine: "Medicine", Revive: "Revive", Battle: "Battle", Field: "Field", Treat: "Treat", Key: "Key", Vitamin: "Vitamin", Berry: "Berry", Held: "Held", Evolution: "Evolution", Valuable: "Valuable", LM: "LM" };

export class ItemData {
  constructor(o) {
    Object.assign(this, { Id: "", Name: "", Desc: "", Kind: ItemKind.Field, Price: 0, Heal: 0, OrbBonus: 0, Steps: 0, Stat: "", MinBadges: 0, Main: "", Light: "", Style: "",
      Sell: 0, Cure: "", Amount: 0, Boost: "", Gem: "", Resist: "", Effect: "", Trigger: "", Types: [], Move: "", LMNumber: 0, Reusable: false, AllParty: false, Whistle: 0, Mart: "" }, o);
  }
}

const byId = new Map();
const builtIn = new Set();

export const Items = {
  All: [],
  _ready: false,
  init() {
    if (this._ready) return;
    this._ready = true;
    const Orb = (Id, Name, Desc, Price, OrbBonus, MinBadges, Main, Light, Style) => add({ Id, Name, Desc, Kind: ItemKind.Orb, Price, OrbBonus, MinBadges, Main, Light, Style });
    const Med = (Id, Name, Desc, Price, Heal, MinBadges) => add({ Id, Name, Desc, Kind: ItemKind.Medicine, Price, Heal, MinBadges });
    const Tonic = (Id, Name, Desc, Price, Stat, MinBadges) => add({ Id, Name, Desc, Kind: ItemKind.Battle, Price, Stat, MinBadges });
    // ---- orbs: colour shows strength, blue (basic) -> green -> purple -> gold (never fails) ----
    Orb("catch_orb", "Catch Orb", "A basic blue orb for catching wild MonCubs.", 200, 1, 0, "#3D8BFF", "#BFE0FF", "");
    Orb("super_orb", "Super Orb", "A green orb. Better at catching than a Catch Orb.", 600, 1.5, 1, "#2FBF71", "#C8F5DC", "");
    Orb("ultra_orb", "Ultra Orb", "A purple orb that catches very well.", 1200, 2, 4, "#8E44D9", "#E3C8FF", "");
    Orb("prime_orb", "Prime Orb", "A shining gold orb. It never fails.", 0, 255, 99, "#F5B921", "#FFF3C4", "sparkle");
    Orb("swift_orb", "Swift Orb", "Works best when thrown on the very first turn.", 1000, 1, 3, "#22C7E6", "#E0FBFF", "streak");
    Orb("dusk_orb", "Dusk Orb", "Works best in dark forests, marshes and caves.", 1000, 1, 3, "#2C3E8C", "#8FA3FF", "stars");
    Orb("net_orb", "Net Orb", "Works best on Water- and Bug-type MonCubs.", 1000, 1, 2, "#14A39A", "#BDF5EF", "net");
    Orb("nest_orb", "Nest Orb", "Works best on low-level MonCubs.", 1000, 1, 2, "#7CB342", "#F0E2B6", "leaf");
    Orb("timer_orb", "Timer Orb", "Gets better the longer the battle lasts.", 1000, 1, 5, "#FF8F1F", "#FFE0BF", "ticks");
    Orb("repeat_orb", "Repeat Orb", "Works best on MonCubs you've caught before.", 1000, 1, 5, "#E0408A", "#FFD0E6", "ring2");
    Orb("safari_orb", "Safari Orb", "A special orb for the Safari Zone. It only works in there.", 0, 1.5, 99, "#6E8B3D", "#D8E8A0", "");
    Orb("heal_orb", "Heal Orb", "A gentle pink orb that fully heals the MonCub it catches.", 300, 1, 0, "#FF8FB8", "#FFFFFF", "cross");
    // ---- medicine ----
    Med("potion", "Potion", "Restores 20 HP.", 300, 20, 0);
    Med("super_potion", "Super Potion", "Restores 50 HP.", 700, 50, 1);
    Med("hyper_potion", "Hyper Potion", "Restores 200 HP.", 1200, 200, 3);
    Med("max_potion", "Max Potion", "Fully restores HP.", 2500, 9999, 5);
    Med("full_restore", "Full Restore", "Fully restores HP and cures everything.", 3000, 9999, 7);
    byId.get("full_restore").Cure = "all";
    Med("elixir", "Elixir", "Restores the PP of all of a MonCub's moves.", 1500, 0, 4);
    Med("spring_water", "Spring Water", "Fresh water. Restores 50 HP.", 200, 50, 99);
    Med("fizzy_pop", "Fizzy Pop", "A bubbly drink. Restores 60 HP.", 300, 60, 99);
    Med("sunny_lemonade", "Sunny Lemonade", "A sweet drink. Restores 80 HP.", 350, 80, 99);
    Med("meadow_milk", "Meadow Milk", "Rich, creamy milk. Restores 100 HP.", 500, 100, 99);
    add({ Id: "revive", Name: "Revive", Desc: "Revives a fainted MonCub with half its HP.", Kind: ItemKind.Revive, Price: 1500, Heal: 50, MinBadges: 2 });
    add({ Id: "max_revive", Name: "Max Revive", Desc: "Revives a fainted MonCub with full HP.", Kind: ItemKind.Revive, Price: 0, Heal: 100, MinBadges: 99 });
    // ---- battle tonics ----
    Tonic("power_tonic", "Power Tonic", "Sharply raises Attack in battle.", 500, "atk", 1);
    Tonic("guard_tonic", "Guard Tonic", "Sharply raises Defense in battle.", 550, "def", 1);
    Tonic("speed_tonic", "Speed Tonic", "Sharply raises Speed in battle.", 350, "spd", 1);
    Tonic("focus_tonic", "Focus Tonic", "Makes critical hits more likely in battle.", 650, "crit", 2);
    // ---- field items ----
    add({ Id: "repel", Name: "Repel Spray", Desc: "Keeps weaker wild MonCubs away for 100 steps.", Kind: ItemKind.Field, Price: 350, Steps: 100, MinBadges: 0 });
    add({ Id: "super_repel", Name: "Super Repel Spray", Desc: "Keeps weaker wild MonCubs away for 200 steps.", Kind: ItemKind.Field, Price: 500, Steps: 200, MinBadges: 3 });
    add({ Id: "max_repel", Name: "Max Repel Spray", Desc: "Keeps weaker wild MonCubs away for 250 steps.", Kind: ItemKind.Field, Price: 700, Steps: 250, MinBadges: 5 });
    add({ Id: "escape_rope", Name: "Escape Rope", Desc: "Takes you back to the last Rest Center you visited.", Kind: ItemKind.Field, Price: 550, MinBadges: 0 });
    // ---- key items ----
    add({ Id: "sky_whistle", Name: "Sky Whistle", Desc: "Calls a big bird MonCub to fly you to any town you've visited. Use it outdoors, or pick a town on the Town Map.", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "bike", Name: "Bike", Desc: "A folding Bike. Press R (or use it here) to ride outdoors and in caves. Much faster than running!", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "seek_lens", Name: "Seek Lens", Desc: "A lens that glints when an item is hidden nearby. Use it, then press A on the spot it points to.", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "fishing_rod", Name: "Fishing Rod", Desc: "An old rod. Face water and press F to fish for MonCubs.", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "better_rod", Name: "Better Rod", Desc: "A sturdier rod that hooks more kinds of MonCubs.", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "expert_rod", Name: "Expert Rod", Desc: "The best rod there is. Hooks strong, rare MonCubs.", Kind: ItemKind.Key, MinBadges: 99 });
    add({ Id: "surfboard", Name: "Surfboard", Desc: "Walk into water to ride across it. MonCubs live out on the water too!", Kind: ItemKind.Key, MinBadges: 99 });
    // ---- treats ----
    add({ Id: "level_treat", Name: "Level Treat", Desc: "A rare treat that raises a MonCub's level by one.", Kind: ItemKind.Treat, Price: 0, MinBadges: 99 });
    byId.get("level_treat").Sell = 2400;
    for (const d of this.All) builtIn.add(d.Id);
    loadFile();
  },

  Get(id) { return id != null ? byId.get(id) || null : null; },

  // Like Black/White's Poke Marts: the main counter has the same supplies everywhere, unlocked by badges;
  // the second counter sells this town's specialties.
  StandardStock: { catch_orb: 0, potion: 0, super_orb: 1, super_potion: 1, venom_rinse: 1, zap_ease: 1, wake_mist: 1, burn_salve: 1, thaw_wrap: 1, repel: 1,
    escape_rope: 2, hyper_potion: 3, revive: 3, super_repel: 3, elixir: 4, ultra_orb: 5, cure_spray: 5, max_repel: 5, max_potion: 7, full_restore: 8 },
  MartStock(mapId, badges, counter) {
    const list = [], std = this.StandardStock;
    // Department Store floors: one kind of goods per counter, whatever's unlocked by your badges
    if (counter && counter.startsWith("dept:")) {
      const what = counter.substring(5), K = ItemKind;
      for (const d of this.All) {
        if (d.Price <= 0 || d.MinBadges >= 99) continue;
        if ((d.Id in std ? std[d.Id] : d.MinBadges) > badges) continue;
        const ok = what === "orbs" ? d.Kind === K.Orb : what === "medicine" ? d.Kind === K.Medicine || d.Kind === K.Revive
          : what === "battle" ? d.Kind === K.Battle || d.Kind === K.Field : what === "stones" ? d.Kind === K.Evolution || d.Kind === K.Vitamin
          : what === "lms" ? d.Kind === K.LM : what === "held" ? d.Kind === K.Held || d.Kind === K.Berry : false;
        if (ok) list.push(d);
      }
      return list;
    }
    if (counter !== "special") { for (const d of this.All) if (d.Id in std && std[d.Id] <= badges) list.push(d); return list; }
    for (const d of this.All) {
      if (d.Price <= 0 || d.MinBadges > badges || d.MinBadges >= 99 || isSpecialOrb(d.Id) || d.Id in std) continue;
      if (!d.Mart) { if (builtIn.has(d.Id)) list.push(d); continue; }
      if (d.Mart === "all" || d.Mart.split(",").includes(mapId)) list.push(d);
    }
    const extra = { town1: ["heal_orb"], town3: ["net_orb", "nest_orb"], town5: ["swift_orb"], town6: ["timer_orb", "repeat_orb"], town9: ["dusk_orb"],
      town11: ["swift_orb", "dusk_orb", "net_orb", "nest_orb", "timer_orb", "repeat_orb"], town2: ["spring_water", "fizzy_pop", "sunny_lemonade"], town7: ["meadow_milk"] }[mapId];
    if (extra) for (const e of extra) { const d = Items.Get(e); if (d && !list.includes(d)) list.push(d); }
    return list;
  },

  CanSell(d) { return !!d && d.Sell > 0 && d.Kind !== ItemKind.Key && d.Kind !== ItemKind.LM; },

  KindColor(k) {
    const c = { Orb: [0.9, 0.3, 0.25], Medicine: [0.4, 0.75, 0.95], Revive: [1, 0.85, 0.3], Battle: [0.95, 0.55, 0.2], Treat: [0.9, 0.5, 0.85], Key: [0.75, 0.75, 0.8], Berry: [0.95, 0.35, 0.55],
      Held: [0.55, 0.6, 0.95], Evolution: [0.6, 0.95, 0.9], Valuable: [1, 0.8, 0.2], LM: [0.75, 0.55, 0.95], Vitamin: [0.95, 0.7, 0.4] }[k] || [0.55, 0.85, 0.5];
    return new Color(c[0], c[1], c[2], 1);
  },
};

function add(o) {
  const d = new ItemData(o);
  if (byId.has(d.Id)) return;
  if (d.Sell === 0 && d.Price > 0 && d.Kind !== ItemKind.Key && d.Kind !== ItemKind.LM) d.Sell = Math.trunc(d.Price / 2);
  Items.All.push(d); byId.set(d.Id, d);
}

function loadFile() {
  const ta = Resources.Load("items");
  if (!ta) { Debug.LogWarning("items.json is missing"); return; }
  const f = JSON.parse(ta.text);
  if (!f || !f.items) return;
  const lmNum = new Map();
  for (const l of f.lms || []) lmNum.set(l.id, l.num);
  for (const j of f.items) {
    if (!ItemKind[j.kind]) continue;
    add({ Id: j.id, Name: j.name, Desc: j.desc, Kind: ItemKind[j.kind], Price: j.price | 0, Sell: j.sell | 0, MinBadges: j.minBadges | 0, Mart: j.mart || "", Heal: j.heal | 0, Cure: j.cure || "",
      Stat: j.stat || "", Amount: j.amount | 0, Boost: j.boost || "", Gem: j.gem || "", Resist: j.resist || "", Effect: j.effect || "", Trigger: j.trigger || "", Types: j.types || [],
      Move: j.move || "", LMNumber: lmNum.get(j.id) || 0, Reusable: !!j.reusable, AllParty: !!j.allParty, Whistle: j.whistle | 0, OrbBonus: j.orb > 0 ? j.orb : 1, Main: j.main, Light: j.light, Style: j.style });
  }
}

function isSpecialOrb(id) { return ["swift_orb", "dusk_orb", "net_orb", "nest_orb", "timer_orb", "repeat_orb", "heal_orb"].includes(id); }
