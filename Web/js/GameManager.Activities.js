// Port of GameManager.Activities.cs. Things to do besides the main story (made by Tools/gen_extras.py):
//  - in-game trades       - berry planting in soft soil      - the Safari Zone
//  - the Battle Tower     - MonCub Showcases (contests) with ribbons
import { Mathf, Random, Vector2, Vector2Int, GameObject, SpriteRenderer, StartCoroutine } from "./engine.js";
import { Dex, Creature, ElementType, TypeName } from "./GameData.js";
import { World } from "./WorldData.js";
import { Items, ItemKind } from "./Items.js";
import { SpriteFactory } from "./SpriteFactory.js";
import "./SpriteFactory.Field.js";
import { GameManager, ItemName, TileCenter } from "./GameManager.js";
import { Menu } from "./GameManager.Battle.js";

const BerryMinutes = 60;
const SafariFee = 500, SafariOrbs = 30, SafariSteps = 500;
const TowerNames = ["Ace Trainer Kai", "Veteran Rhea", "Ace Trainer Lux", "Battle Girl Nori", "Expert Odin",
  "Ace Trainer Mira", "Hiker Bruno", "Psychic Ilsa", "Dragon Tamer Zed", "Cool Trainer Ines", "Black Belt Tomo", "Lady Celeste"];
const Categories = ["Cool", "Beauty", "Cute", "Clever", "Tough"];
const RankNames = ["Normal", "Super", "Hyper", "Master"];
const E = ElementType;
const CatTypes = [
  [E.Fire, E.Fighting, E.Dragon, E.Electric],
  [E.Ice, E.Water, E.Flying, E.Fairy],
  [E.Normal, E.Grass, E.Fairy, E.Bug],
  [E.Psychic, E.Ghost, E.Dark, E.Poison],
  [E.Rock, E.Ground, E.Steel, E.Fighting],
];
const Now = () => Math.floor(Date.now() / 1000);
const RandInt = (a, b) => a + Math.floor(Math.random() * (b - a));   // [a, b)

Object.assign(GameManager.prototype, {
  ActivityTalk(n) {
    switch (n.D.kind) {
      case "trade": this.TradeTalk(n); return true;
      case "soil": this.SoilTalk(n); return true;
      case "safari": this.SafariTalk(n); return true;
      case "safari_exit": this.ShowYesNo(n.D.name, ["Want to leave the Safari Zone now?"], () => this.EndSafari("See you again!"), null); return true;
      case "tower": this.TowerTalk(n); return true;
      case "contest": this.ContestTalk(n); return true;
    }
    return false;
  },

  // ======================= trades =======================
  TradeTalk(n) {
    const d = n.D;
    if (this.save.defeated.includes(d.id)) { this.ShowDialog(d.name, [d.after], null); return; }
    const want = d.count, give = d.team[0];
    const idx = this.save.party.findIndex((c) => c.speciesId === want);
    const wantName = Dex.Species[want].Name, giveName = Dex.Species[give.id].Name;
    if (idx < 0) { this.ShowDialog(d.name, [...d.lines, "Come back if you catch a " + wantName + "! It has to be on your team."], null); return; }
    if (this.save.party.length === 1) { this.ShowDialog(d.name, ["Oh, but that's your only MonCub! I couldn't take it."], null); return; }
    this.ShowYesNo(d.name, [...d.lines, "Trade your " + this.save.party[idx].Name + " for my " + giveName + "?"], () => {
      const old = this.save.party[idx];
      const c = Creature.Create(give.id, give.level);
      c.nickname = d.item;
      c.held = old.held; old.held = "";
      this.save.party[idx] = c;
      this.save.MarkSeen(c.speciesId); this.save.MarkCaught(c.speciesId);
      this.save.defeated.push(d.id);
      this.Save();
      if (this.Sfx) this.Sfx("heal");
      this.ShowDialog(d.name, ["You sent " + old.Name + " over... and " + d.name.replace("Trader ", "") + " sent " + c.Name + "!",
        "Take good care of " + c.Name + ". Traded MonCubs grow fast!"], null);
    }, () => this.ShowDialog(d.name, ["Oh well. Let me know if you change your mind!"], null));
  },

  // ======================= berries =======================
  // a plot is "npcId|berryId|unix seconds when planted"; ripe after an hour
  PlotOf(id) { return this.save.berryPlots.find((p) => p.startsWith(id + "|")) || null; },

  SoilStage(id) {
    const p = this.PlotOf(id);
    if (!p) return 0;
    const t = parseInt(p.split("|")[2], 10) || 0;
    const mins = Math.floor((Now() - t) / 60);
    return Mathf.Clamp(1 + Math.floor(mins * 3 / BerryMinutes), 1, 4);   // sprout, growing, flowering, ripe
  },

  SoilSprite(id) {
    if (!this.soilSprites) this.soilSprites = new Map();
    const st = this.SoilStage(id);
    let s = this.soilSprites.get(st);
    if (!s) { s = SpriteFactory.ToSprite(SpriteFactory.FieldObject("soil" + st), new Vector2(0.5, 0.5)); this.soilSprites.set(st, s); }
    return s;
  },

  SoilTalk(n) {
    const st = this.SoilStage(n.D.id), plot = this.PlotOf(n.D.id);
    if (st === 0) {
      let berries = Items.All.filter((it) => it.Kind === ItemKind.Berry && this.save.Count(it.Id) > 0).map((it) => it.Id);
      if (berries.length === 0) { this.ShowDialog("", ["It's soft, loamy soil. A berry would grow well here.", "You don't have any berries to plant."], null); return; }
      berries = berries.slice(0, 5);
      const opts = berries.map((b) => ItemName(b) + " (" + this.save.Count(b) + ")");
      opts.push("Not now");
      this.ShowChoice("", ["It's soft, loamy soil. Plant a berry?"], opts, (k) => {
        if (k >= berries.length) return;
        this.save.TakeItem(berries[k]);
        this.save.berryPlots.push(n.D.id + "|" + berries[k] + "|" + Now());
        this.Save();
        n.Sr.sprite = this.SoilSprite(n.D.id);
        this.ShowDialog("", ["You planted a " + ItemName(berries[k]) + "!", "Come back in about an hour."], null);
      });
      return;
    }
    const berry = plot.split("|")[1];
    if (st < 4) {
      const look = ["", "A tiny sprout is poking out of the soil.", "The plant is growing taller.", "The plant is in bloom!"];
      this.ShowDialog("", [look[st], "(" + ItemName(berry) + ")"], null);
      return;
    }
    const got = RandInt(2, 5);
    this.save.berryPlots = this.save.berryPlots.filter((p) => p !== plot);
    this.save.AddItem(berry, got);
    this.Save();
    if (this.Sfx) this.Sfx("pop");
    n.Sr.sprite = this.SoilSprite(n.D.id);
    this.ShowDialog("", ["You picked " + got + " " + ItemName(berry) + "s!", "The soil is ready for a new berry."], null);
  },

  // ======================= Safari Zone =======================
  SafariTalk(n) {
    this.ShowYesNo(n.D.name, [...n.D.lines, "Would you like to go in? (500 Coins)"], () => {
      if (this.save.coins < SafariFee) { this.ShowDialog(n.D.name, ["Sorry, you need 500 Coins."], null); return; }
      if (this.save.party.length === 0) return;
      this.save.coins -= SafariFee;
      this.save.safariMap = World.Cur.id; this.save.safariX = this.pos.x; this.save.safariY = this.pos.y;
      this.save.safariSteps = SafariSteps;
      this.save.AddItem("safari_orb", SafariOrbs);
      this.Save();
      this.ShowDialog(n.D.name, ["Here are your 30 Safari Orbs. You can't use your own MonCubs to battle in there:",
        "throw Bait to calm a MonCub, or Mud to make it easier to catch.",
        "Go through the doorway at the back when you're ready. Good luck!"], null);
    }, null);
  },

  // a step inside the park; true when time is up
  SafariStep() {
    if (!this.InSafari) return false;
    this.save.safariSteps--;
    if (this.save.safariSteps === 100) this.Toast("100 steps left in the Safari Zone!", 2);
    if (this.save.safariSteps <= 0) { this.save.safariSteps = 1; this.EndSafari("Ding-dong! Time's up!"); return true; }
    return false;
  },

  EndSafari(msg) {
    this.ShowDialog("", [msg, "Your Safari Game is over. Thanks for visiting!"], () => {
      this.ClearSafari();
      StartCoroutine(this.Travel(this.save.safariMap || "town9", new Vector2Int(this.save.safariX, this.save.safariY), this.facing));
    });
  },

  ClearSafari() {
    const left = this.save.Count("safari_orb");
    for (let i = 0; i < left; i++) this.save.TakeItem("safari_orb");
    this.save.safariSteps = 0;
  },

  // the gate's doorways, like Gen 4's Great Marsh: no going in without paying, and the park's exit asks first
  SafariWarpCheck(warp) {
    if (warp.to === "safari" && this.save.safariSteps <= 0) {
      this.pos = this.prevPos; this.player.position = TileCenter(this.pos);
      this.facing = 0; this.SetPlayerSprite(0); if (this.PlaceFollower) this.PlaceFollower();
      this.ShowDialog("Warden Moss", ["Hold on! Please pay at the counter before you go into the Safari Zone."], null);
      return true;
    }
    if (warp.to === "safari_gate" && this.InSafari) {
      const back = this.prevPos;
      this.ShowYesNo("", ["Leave the Safari Zone? Your Safari Game will end."],
        () => { this.ClearSafari(); StartCoroutine(this.Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face)); },
        () => { this.pos = back; this.player.position = TileCenter(this.pos); this.facing = 1; this.SetPlayerSprite(0); if (this.PlaceFollower) this.PlaceFollower(); });
      return true;
    }
    return false;
  },

  // left the park some other way: the game ends quietly
  SafariLeftCheck() {
    if (this.save && this.save.safariSteps > 0 && World.Cur && World.Cur.id !== "safari" && World.Cur.id !== "safari_gate") this.ClearSafari();
  },

  *SafariBait(mud) {
    this.busy = true; this.menu = Menu.Main;
    if (mud) { this.safariCatch *= 1.6; this.safariFlee *= 1.6; yield this.Say("You threw some Mud! " + this.Enemy.Name + " is easier to catch, but it's getting angry!"); }
    else { this.safariCatch *= 0.8; this.safariFlee *= 0.5; yield this.Say("You threw some Bait! " + this.Enemy.Name + " is munching happily."); }
    yield this.SafariFoeAct();
  },

  // the wild MonCub's turn in the Safari Zone: it watches you, or runs off
  *SafariFoeAct() {
    if (this.save.Count("safari_orb") === 0) {
      yield this.Say("You're out of Safari Orbs!");
      this.EndBattle();
      this.EndSafari("PA: Ding-dong! You've used all your Safari Orbs!");
      return;
    }
    const flee = Mathf.Clamp(0.08 + this.Enemy.Species.BaseSpd / 900, 0.05, 0.4) * this.safariFlee;
    if (Math.random() < flee) { yield this.Say("The wild " + this.Enemy.Name + " ran away!"); this.EndBattle(); return; }
    yield this.Say("The wild " + this.Enemy.Name + " is watching you carefully.");
    this.EndTurn();
  },

  // ======================= Battle Tower =======================
  TowerTalk(n) {
    const lines = [...n.D.lines];
    if (this.save.towerBest > 0) lines.push("Your best streak so far: " + this.save.towerBest + " wins.");
    if (this.save.party.length < 3) { lines.push("You'll need at least 3 MonCubs to take the challenge."); this.ShowDialog(n.D.name, lines, null); return; }
    lines.push("Take the challenge? Your team will be healed between battles.");
    this.ShowYesNo(n.D.name, lines, () => {
      this.towerRun = true; this.towerWins = 0;
      if (!this.towerFoe) {
        const go = new GameObject("Tower trainer"); go.SetActive(false);
        this.towerFoe = { T: go.transform, Sr: go.AddComponent(SpriteRenderer), Sprites: null, Pos: new Vector2Int(0, 0), Facing: 0 };
      }
      this.ShowDialog(n.D.name, ["Then let the challenge begin!"], () => this.TowerBattle());
    }, null);
  },

  TowerBattle() {
    for (const p of this.save.party) p.Heal();
    let top = 1; for (const c of this.save.party) top = Math.max(top, c.level);
    const lvl = Mathf.Clamp(Math.max(50, top) + Math.floor(this.towerWins / 7) * 2, 1, 100);
    const pool = Dex.Species.filter((s) => s.Stage >= 2 && !s.Legendary).map((s) => s.Id);
    const team = [0, 1, 2].map(() => ({ id: pool[RandInt(0, pool.length)], level: lvl }));
    const name = TowerNames[RandInt(0, TowerNames.length)];
    this.towerFoe.D = { id: -7, name, kind: "trainer", team, reward: 0, badge: -1, lines: [], defeat: "You're the real deal!", after: "", x: 0, y: 0 };
    this.Toast("Battle Tower: battle " + (this.towerWins + 1), 2);
    this.StartTrainerBattle(this.towerFoe);
  },

  // after a win in the Tower: on to the next, or take a prize every 7
  TowerNext() {
    this.towerWins++;
    this.save.towerBest = Math.max(this.save.towerBest, this.towerWins);
    this.Save();
    if (this.towerWins % 7 === 0) {
      const prize = 3000 + this.towerWins * 200;
      this.save.coins += prize;
      if (this.towerWins === 7 && this.save.Count("prime_orb") === 0) this.save.AddItem("prime_orb", 1);
      this.ShowYesNo("Tower Host Vale", ["Seven more wins! Your streak is " + this.towerWins + ". Here are " + prize + " Coins!", "Keep going?"],
        () => this.TowerBattle(), () => { this.towerRun = false; this.ShowDialog("Tower Host Vale", ["Well fought! Come back any time."], null); });
    } else this.ShowDialog("Tower Host Vale", ["That's " + this.towerWins + (this.towerWins === 1 ? " win" : " wins") + " in a row! Your team has been healed.", "Next opponent, step up!"], () => this.TowerBattle());
  },

  *TowerLost() {
    this.towerRun = false;
    yield this.Say("You have no MonCubs left that can fight!");
    yield this.Say("Your Battle Tower streak ended at " + this.towerWins + (this.towerWins === 1 ? " win." : " wins."));
    for (const p of this.save.party) p.Heal();
    this.EndBattle();
    this.Save();
  },

  // ======================= MonCub Showcase (contests) =======================
  ContestRank(cat) {
    const s = this.save.contestRanks.find((x) => x.startsWith(Categories[cat] + ":"));
    return s ? parseInt(s.substring(Categories[cat].length + 1), 10) || 0 : 0;
  },

  SetContestRank(cat, rank) {
    this.save.contestRanks = this.save.contestRanks.filter((x) => !x.startsWith(Categories[cat] + ":"));
    this.save.contestRanks.push(Categories[cat] + ":" + rank);
  },

  ContestTalk(n) {
    const opts = Categories.map((c, i) => c + (this.ContestRank(i) >= 4 ? " (all won!)" : " - " + RankNames[this.ContestRank(i)] + " Rank"));
    opts.push("Not now");
    this.ShowChoice(n.D.name, [...n.D.lines, "Which Showcase would you like to enter?"], opts, (cat) => {
      if (cat >= Categories.length) return;
      const rank = Math.min(this.ContestRank(cat), 3);
      const mons = this.save.party.slice(0, 6).map((c) => c.Name + " (Lv " + c.level + ")");
      this.ShowChoice(n.D.name, ["The " + Categories[cat] + " Showcase, " + RankNames[rank] + " Rank! Who will you enter?"], mons,
        (who) => this.ContestRound(cat, rank, this.save.party[who], 0, 0, "", [0, 0, 0]));
    });
  },

  // three rounds: pick a move each round; the judges like moves that suit the Showcase
  ContestRound(cat, rank, c, round, score, lastMove, rivals) {
    if (round === 3) { this.ContestResult(cat, rank, c, score, rivals); return; }
    const moves = c.KnownMoves();
    const opts = moves.map((m) => m + "  (" + TypeName(Dex.Moves.get(m).Type) + ")");
    this.ShowChoice("", ["Round " + (round + 1) + " of 3! Your appeal: " + score + " hearts. Which move will " + c.Name + " show off?"], opts, (k) => {
      const mv = Dex.Moves.get(moves[k]);
      let appeal = 2;
      if (CatTypes[cat].includes(mv.Type)) appeal += 3;
      appeal += Math.min(3, Math.floor(mv.Power / 35));
      appeal += Math.floor(c.friendship / 85);
      appeal += RandInt(0, 3);
      let note = "";
      if (moves[k] === lastMove) { appeal = Math.floor(appeal / 2); note = " The judges have seen that one already..."; }
      for (let i = 0; i < 3; i++) rivals[i] += RandInt(3, 7) + rank;
      if (this.Sfx) this.Sfx(appeal >= 7 ? "shiny" : "pop");
      const react = appeal >= 8 ? "The crowd goes wild!" : appeal >= 5 ? "The judges look impressed." : "A polite round of applause.";
      this.ShowDialog("", [c.Name + " showed off " + mv.Name + "! " + react + " (+" + appeal + ")" + note],
        () => this.ContestRound(cat, rank, c, round + 1, score + appeal, moves[k], rivals));
    });
  },

  ContestResult(cat, rank, c, score, rivals) {
    const names = ["Coordinator Bree", "Coordinator Dex", "Coordinator Sol"];
    let place = 1;
    for (const r of rivals) if (r > score) place++;
    const lines = ["The results are in!",
      names[0] + ": " + rivals[0] + "   " + names[1] + ": " + rivals[1] + "   " + names[2] + ": " + rivals[2] + "   " + c.Name + ": " + score];
    if (place === 1) {
      const ribbon = Categories[cat] + " " + RankNames[rank];
      if (!c.ribbons) c.ribbons = [];
      if (!c.ribbons.includes(ribbon)) c.ribbons.push(ribbon);
      if (this.ContestRank(cat) === rank) this.SetContestRank(cat, rank + 1);
      c.AddFriendship(5);
      if (this.Sfx) this.Sfx("shiny");
      lines.push("The winner is " + c.Name + "! It got the " + ribbon + " Ribbon!");
      if (rank < 3) lines.push("You can now enter the " + RankNames[rank + 1] + " Rank " + Categories[cat] + " Showcase.");
    } else lines.push(c.Name + " came in " + (place === 2 ? "2nd" : place === 3 ? "3rd" : "4th") + ". Better luck next time!");
    this.Save();
    this.ShowDialog("Showcase Host Lyra", lines, null);
  },
});

Object.defineProperty(GameManager.prototype, "InSafari", {
  get() { return !!this.save && this.save.safariSteps > 0 && !!World.Cur && World.Cur.id === "safari"; },
});
