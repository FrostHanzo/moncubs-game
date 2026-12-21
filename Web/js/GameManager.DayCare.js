// Port of GameManager.DayCare.cs: the Day Care (Meadowbrook) and its Eggs, and the Move Tutors (Harborlight).
import { Mathf, Random, Rect, GUI } from "./engine.js";
import { Dex, Creature, ElementType, TypeName } from "./GameData.js";
import { SpriteFactory } from "./SpriteFactory.Overworld.js";
import { GameManager } from "./GameManager.js";

const EggSteps = 800, MaxEggs = 6;
let eggTex = null;

function CanTutor(c, mv) {
  const s = c.Species;
  return mv.Type === ElementType.Normal || s.Type === mv.Type || (s.HasType2 && s.Type2 === mv.Type);
}

Object.assign(GameManager.prototype, {
  // ---------------- every step ----------------
  DaycareStep() {
    const save = this.save;
    if (!save) return false;
    for (const c of save.daycare) c.GainXp(1);
    if (save.daycare.length === 2) {
      save.daycareSteps++;
      if (!save.daycareEgg && save.daycareSteps % 256 === 0 && this.DaycareCompatible() && Random.value < 0.6) save.daycareEgg = true;
    }
    for (let i = 0; i < save.eggs.length; i++) {
      const e = save.eggs[i];
      if (--e.steps > 0) continue;
      save.eggs.splice(i, 1);
      const baby = Creature.Create(e.speciesId, 1);
      baby.shiny = Random.Range(0, Creature.ShinyOdds) === 0;
      save.MarkCaught(baby.speciesId);
      let where;
      if (save.party.length < 6) { save.party.push(baby); where = baby.Name + " joined your team!"; }
      else { save.box.push(baby); where = "Your team is full, so " + baby.Name + " went to your Storage Box."; }
      this.Save();
      this.Sfx("heal");
      this.ShowDialog("", ["Oh?", "Your Egg is hatching!", "... ... ...", "It hatched into " + (baby.shiny ? "a shiny " : "a ") + baby.Name + "!" + baby.GenderTag, where], null);
      return true;
    }
    return false;
  },

  DaycareCompatible() {
    const d = this.save.daycare;
    if (d.length < 2) return false;
    const a = d[0], b = d[1];
    if (a.gender === 3 || b.gender === 3 || a.gender === b.gender) return false;
    const sa = a.Species, sb = b.Species;
    if (sa.Legendary || sb.Legendary) return false;
    return sa.Type === sb.Type || (sb.HasType2 && sa.Type === sb.Type2) || (sa.HasType2 && (sa.Type2 === sb.Type || (sb.HasType2 && sa.Type2 === sb.Type2)));
  },

  // ---------------- Day Care Lady ----------------
  TalkToDaycareLady(n) {
    const who = n.D.name, save = this.save, opts = [];
    if (save.daycare.length < 2) opts.push("Leave a MonCub");
    if (save.daycare.length > 0) opts.push("Take one back");
    opts.push("No thanks");
    const lines = [...n.D.lines];
    for (const c of save.daycare) lines.push("Your " + c.Name + " is doing well. It's Lv " + c.level + " now.");
    this.ShowChoice(who, lines, opts, (i) => {
      const pick = opts[i];
      if (pick === "Leave a MonCub") this.DaycareLeave(who);
      else if (pick === "Take one back") this.DaycareCollect(who);
      else this.ShowDialog(who, ["Come again anytime!"], null);
    });
  },

  DaycareLeave(who) {
    const save = this.save;
    if (save.party.length <= 1) { this.ShowDialog(who, ["Oh dear, that's your only MonCub! You'll need it on your journey."], null); return; }
    const opts = save.party.map((c) => c.Name + " Lv " + c.level); opts.push("Cancel");
    this.ShowChoice(who, ["Which MonCub should we look after?"], opts, (i) => {
      if (i >= save.party.length) return;
      const c = save.party.splice(i, 1)[0];
      c.following = false; c.Heal();
      save.daycare.push(c); save.daycareFrom.push(c.level);
      this.PlaceFollower();
      this.Save();
      this.ShowDialog(who, ["We'll take good care of your " + c.Name + ".", "Come back for it whenever you like. It'll grow while you're out walking!"], null);
    });
  },

  DaycareCollect(who) {
    const save = this.save;
    const opts = save.daycare.map((c, k) => c.Name + " Lv " + c.level + "  (" + (100 + 100 * (c.level - save.daycareFrom[k])) + " C)");
    opts.push("Cancel");
    this.ShowChoice(who, ["Which MonCub would you like back? It costs 100 Coins, plus 100 for every level it grew."], opts, (i) => {
      if (i >= save.daycare.length) return;
      if (save.party.length >= 6) { this.ShowDialog(who, ["Your team is full. Make some room first!"], null); return; }
      const c = save.daycare[i], gained = c.level - save.daycareFrom[i], cost = 100 + 100 * gained;
      if (save.coins < cost) { this.ShowDialog(who, ["That'll be " + cost + " Coins, but you don't have enough."], null); return; }
      save.coins -= cost;
      save.daycare.splice(i, 1); save.daycareFrom.splice(i, 1);
      save.party.push(c);
      if (save.daycare.length < 2) save.daycareEgg = false;
      this.Save();
      this.ShowDialog(who, ["Here's your " + c.Name + "!" + (gained > 0 ? " It grew " + gained + " level" + (gained === 1 ? "" : "s") + "." : ""), "Thank you! Come again."], null);
    });
  },

  // ---------------- Day Care Man ----------------
  TalkToDaycareMan(n) {
    const who = n.D.name, save = this.save;
    if (save.daycareEgg) {
      this.ShowYesNo(who, ["Ah, it's you! We were looking after your MonCubs, and my goodness, we found an Egg!", "We don't know how it got there. Do you want it?"],
        () => {
          if (save.eggs.length >= MaxEggs) { this.ShowDialog(who, ["You're already carrying a lot of Eggs! Hatch some first."], null); return; }
          const mom = save.daycare[0].gender === 2 ? save.daycare[0] : save.daycare[1];
          save.eggs.push({ speciesId: Creature.BaseForm(mom.speciesId), steps: EggSteps });
          save.daycareEgg = false;
          this.Save();
          this.Sfx("click");
          this.ShowDialog(who, ["You received the Egg!", "Keep it with you and it'll hatch as you walk. Look after it!"], null);
        },
        () => this.ShowDialog(who, ["Well then, I'll hold on to it for a while."], null));
      return;
    }
    const lines = [...n.D.lines];
    if (save.daycare.length === 2)
      lines.push(this.DaycareCompatible() ? "Your " + save.daycare[0].Name + " and " + save.daycare[1].Name + " seem to get along very well!"
        : "Your two MonCubs prefer to play with other MonCubs. (A male and a female that share a type get along best.)");
    else if (save.daycare.length === 1) lines.push("Your " + save.daycare[0].Name + " looks a little lonely out there.");
    this.ShowDialog(who, lines, null);
  },

  DrawEggs(vw) {
    const save = this.save;
    if (!save.eggs.length) return;
    if (!eggTex) eggTex = SpriteFactory.Egg();
    const x0 = vw / 2 - 440;
    GUI.Label(new Rect(x0, 476, 120, 28), "<b>Eggs:</b>", this.small);
    save.eggs.forEach((e, i) => {
      GUI.DrawTexture(new Rect(x0 + 60 + i * 64, 470, 26, 30), eggTex);
      const hint = e.steps > EggSteps / 2 ? "far off" : e.steps > 100 ? "soon" : "any moment!";
      GUI.Label(new Rect(x0 + 88 + i * 64, 476, 40, 28), "<size=11>" + hint + "</size>", this.small);
    });
  },

  // ---------------- Move Tutors ----------------
  TalkToTutor(n) {
    const who = n.D.name, save = this.save, price = Math.max(0, n.D.count | 0);
    const moves = (n.D.item || "").split(",").map((m) => m.trim()).filter((m) => Dex.Moves.has(m));
    const opts = moves.map((m) => m + " (" + TypeName(Dex.Moves.get(m).Type) + ")"); opts.push("No thanks");
    this.ShowChoice(who, n.D.lines, opts, (i) => {
      if (i >= moves.length) { this.ShowDialog(who, ["Come back if you change your mind."], null); return; }
      const mv = Dex.Moves.get(moves[i]);
      const ppl = save.party.map((c) => c.Name + (c.moves.includes(mv.Name) ? " (knows it)" : CanTutor(c, mv) ? " (able)" : " (not able)")); ppl.push("Cancel");
      this.ShowChoice(who, [mv.Name + ": " + TypeName(mv.Type) + " · " + (mv.IsStatus ? "status" : "power " + mv.Power) + ". " + mv.EffectText,
        "That's " + price + " Coins. Who should learn it?"], ppl, (j) => {
        if (j >= save.party.length) return;
        const c = save.party[j];
        if (c.moves.includes(mv.Name)) { this.ShowDialog(who, [c.Name + " already knows " + mv.Name + "!"], null); return; }
        if (!CanTutor(c, mv)) { this.ShowDialog(who, ["Hmm. " + c.Name + " can't learn a " + TypeName(mv.Type) + "-type move like that. It has to share the move's type."], null); return; }
        if (save.coins < price) { this.ShowDialog(who, ["You'll need " + price + " Coins for that lesson."], null); return; }
        if (c.moves.length < 4) { this.TutorTeach(who, c, mv, -1, price); return; }
        const forget = [...c.moves, "Cancel"];
        this.ShowChoice(who, [c.Name + " already knows 4 moves. Which one should it forget?"], forget, (k) => {
          if (k >= c.moves.length) { this.ShowDialog(who, [c.Name + " didn't learn " + mv.Name + "."], null); return; }
          this.TutorTeach(who, c, mv, k, price);
        });
      });
    });
  },

  TutorTeach(who, c, mv, slot, price) {
    this.save.coins -= price;
    const old = slot >= 0 ? c.moves[slot] : null;
    if (slot >= 0) c.moves[slot] = mv.Name; else c.moves.push(mv.Name);
    this.Save();
    this.Sfx("click");
    this.ShowDialog(who, [(old ? "1, 2, and... Poof! " + c.Name + " forgot " + old + ", and... " : "") + c.Name + " learned " + mv.Name + "!", "A fine student. Come back anytime!"], null);
  },
});
