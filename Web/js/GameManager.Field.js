// Port of GameManager.Field.cs. Out in the field, like Gen 3-5:
//  - Cut, Rock Smash and Strength clear small trees, cracked rocks and boulders (a badge and a MonCub that can do it)
//  - hidden items (press A on the spot) and the Seek Lens that points to them
//  - the Bike (R to hop on and off, outdoors and in caves)
//  - Gym puzzles: ice you slide across, warp pads, floor switches that flip red and blue gates
//  - Dr. Flint brings fossils back to life; trainers you've beaten want a rematch once a day (3+ badges)
import { Mathf, Time, Vector2, Vector3, Vector2Int, GameObject, SpriteRenderer, StartCoroutine, Quaternion, Color } from "./engine.js";
import { Creature, ElementType, TypeName } from "./GameData.js";
import { World } from "./WorldData.js";
import { SpriteFactory } from "./SpriteFactory.js";
import "./SpriteFactory.Field.js";
import { GameManager, Mode, ItemName, TileCenter, FacingToDir } from "./GameManager.js";

export const BikeSpeed = 11;
const CutTypes = [ElementType.Grass, ElementType.Bug, ElementType.Steel, ElementType.Normal, ElementType.Dark];
const SmashTypes = [ElementType.Fighting, ElementType.Rock, ElementType.Ground, ElementType.Steel, ElementType.Normal];
const StrengthTypes = [ElementType.Fighting, ElementType.Rock, ElementType.Ground, ElementType.Steel, ElementType.Dragon, ElementType.Normal];
const FossilIds = ["spiral_fossil", "dome_shell_fossil", "root_fossil", "claw_fossil", "skull_fossil",
  "shield_fossil", "cover_fossil", "wing_fossil", "jaw_fossil", "sail_fossil"];
const FossilSpecies = [211, 214, 222, 220, 208, 217, 144, 157, 220, 208];
const hasType = (s, t) => s.Type === t || (s.HasType2 && s.Type2 === t);
const Today = () => { const t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); };

export function IsDoorChar(c) { return c === "D" || c === "H" || c === "m" || c === "G" || c === "J"; }
export function IsFieldKind(k) { return k === "cut" || k === "rock" || k === "boulder" || k === "gateA" || k === "gateB"; }

Object.assign(GameManager.prototype, {
  FieldState() {
    if (!this.clearedHere) { this.clearedHere = new Set(); this.movedHere = new Map(); this.fieldSprites = new Map(); }
  },

  FieldSprite(kind) {
    this.FieldState();
    let s = this.fieldSprites.get(kind);
    if (!s) { s = SpriteFactory.ToSprite(SpriteFactory.FieldObject(kind), new Vector2(0.5, 0.5)); this.fieldSprites.set(kind, s); }
    return s;
  },

  // a new map: everything cleared grows back, gates reset (like the games)
  FieldReset() {
    this.FieldState();
    this.clearedHere.clear(); this.movedHere.clear();
    this.switchOn = this.strengthOn = this.sliding = false;
    this.ClearFootprints();
    this.SafariLeftCheck();
    if (this.save && this.save.biking && !this.CanBikeHere()) this.save.biking = false;
    this.UpdateBike();
  },

  FieldNpcActive(d) {
    this.FieldState();
    switch (d.kind) {
      case "cut": case "rock": case "boulder": return !this.clearedHere.has(d.id);
      case "gateA": return !this.switchOn;
      case "gateB": return !!this.switchOn;
    }
    return true;
  },

  NpcStart(d) { this.FieldState(); return this.movedHere.get(d.id) || new Vector2Int(d.x, d.y); },

  // ---------------- field moves ----------------
  FieldUser(types) {
    for (const c of this.save.party) for (const t of types) if (hasType(c.Species, t)) return c;
    return null;
  },

  FieldTalk(n) {
    switch (n.D.kind) {
      case "cut": this.FieldMove(n, "Cut", 2, CutTypes, "This small tree looks like it could be cut down."); return true;
      case "rock": this.FieldMove(n, "Rock Smash", 3, SmashTypes, "This rock is cracked. A strong MonCub could smash it."); return true;
      case "boulder":
        if (this.strengthOn) this.ShowDialog("", ["Your MonCub is ready. Walk into the boulder to push it."], null);
        else this.FieldMove(n, "Strength", 4, StrengthTypes, "It's a big boulder. A strong MonCub could push it.");
        return true;
      case "gateA": case "gateB":
        this.ShowDialog("", ["A crackling " + (n.D.kind === "gateA" ? "red" : "blue") + " energy gate blocks the way.", "Maybe a floor switch turns it off..."], null);
        return true;
      case "fossil": this.FossilTalk(n); return true;
    }
    return this.ActivityTalk(n);   // trades, berries, the Safari Zone, the Tower, Showcases
  },

  FieldMove(n, move, badges, types, desc) {
    const who = this.FieldUser(types);
    if (this.BadgeCount < badges)
      this.ShowDialog("", [desc, "You'll need " + badges + " Gym badges before your MonCubs can use " + move + " out here."], null);
    else if (!who)
      this.ShowDialog("", [desc, "None of your MonCubs can use " + move + ". (" + types.map(TypeName).join(", ") + " types can.)"], null);
    else
      this.ShowYesNo("", [desc, "Would you like " + who.Name + " to use " + move + "?"], () => {
        if (move === "Strength") {
          this.strengthOn = true;
          this.ShowDialog("", [who.Name + " used Strength!", "Now you can push boulders by walking into them."], null);
        } else {
          this.clearedHere.add(n.D.id);
          if (this.Sfx) this.Sfx("break");
          this.SpawnNpcs();
          this.ShowDialog("", [who.Name + " used " + move + "!"], null);
        }
      }, null);
  },

  // walking into a boulder with Strength on pushes it one tile
  TryPushBoulder(at, dir) {
    if (!this.strengthOn) return false;
    for (const n of this.npcs) {
      if (!n.Pos.eq(at) || n.D.kind !== "boulder") continue;
      const to = at.add(dir);
      const c = World.TileAt(to.x, to.y);
      if (!World.Walkable(c) || c === "~" || World.WarpAt(to.x, to.y)) return false;
      for (const o of this.npcs) if (o.Pos.eq(to)) return false;
      if (this.followT && this.followT.gameObject.activeSelf && Vector3.Distance(this.followT.position, TileCenter(to)) < 0.3) return false;
      n.Pos = to;
      n.T.position = TileCenter(to);
      this.movedHere.set(n.D.id, to);
      if (this.Sfx) this.Sfx("drop");
      return true;
    }
    return false;
  },

  // ---------------- stepping on things ----------------
  // true: something took over (a warp pad, or you keep sliding on ice)
  FieldArrive(c) {
    if (this.SafariStep()) return true;   // time's up in the Safari Zone
    if (c === "&" && World.Cur.pads) {
      for (const p of World.Cur.pads)
        if (p.x === this.pos.x && p.y === this.pos.y) { StartCoroutine(this.PadWarp(new Vector2Int(p.tx, p.ty))); return true; }
    }
    if (c === "+") {
      this.switchOn = !this.switchOn;
      if (this.Sfx) this.Sfx("click");
      this.SpawnNpcs();
      this.Toast("Click! The " + (this.switchOn ? "red" : "blue") + " gates went down and the " + (this.switchOn ? "blue" : "red") + " gates went up.", 2.5);
    }
    if (c === "$" && !this.save.surfing) {
      const dir = FacingToDir(this.facing);
      if (this.CanStand(this.pos.add(dir))) { this.sliding = true; this.TryStep(dir, 0); return true; }
    }
    this.sliding = false;
    return false;
  },

  *PadWarp(to) {
    this.mode = Mode.Cutscene;
    if (this.Sfx) this.Sfx("pop");
    while (this.fade < 1) { this.fade = Mathf.MoveTowards(this.fade, 1, Time.deltaTime * 8); yield null; }
    this.pos = to;
    this.player.position = TileCenter(this.pos);
    this.SetPlayerSprite(0);
    if (this.PlaceFollower) this.PlaceFollower();
    this.FollowCamera();
    while (this.fade > 0) { this.fade = Mathf.MoveTowards(this.fade, 0, Time.deltaTime * 8); yield null; }
    this.mode = Mode.World;
  },

  // ---------------- hidden items and the Seek Lens ----------------
  HiddenKey(h) { return "hid:" + World.Cur.id + ":" + h.x + ":" + h.y; },

  HiddenAt(p) {
    if (!World.Cur.hidden) return null;
    for (const h of World.Cur.hidden) if (h.x === p.x && h.y === p.y && !this.save.flags.includes(this.HiddenKey(h))) return h;
    return null;
  },

  TryHiddenItem(p) {
    const h = this.HiddenAt(p);
    if (!h) return false;
    this.save.flags.push(this.HiddenKey(h));
    const n = Math.max(1, h.count);
    this.save.AddItem(h.item, n);
    this.Save();
    if (this.Sfx) this.Sfx("pop");
    this.ShowDialog("", ["You found " + (n > 1 ? n + " " : "") + ItemName(h.item) + " hidden on the ground!"], null);
    return true;
  },

  UseSeekLens() {
    let best = null, bd = 999;
    for (const h of World.Cur.hidden || []) {
      if (this.save.flags.includes(this.HiddenKey(h))) continue;
      const dd = Math.abs(h.x - this.pos.x) + Math.abs(h.y - this.pos.y);
      if (dd < bd) { bd = dd; best = h; }
    }
    if (!best || bd > 14) { this.ShowDialog("", ["The Seek Lens stays dark. Nothing is hidden close by."], null); return; }
    if (bd === 0) { this.ShowDialog("", ["The Seek Lens is flashing like mad! It's right under your feet. Press A!"], null); return; }
    const dx = best.x - this.pos.x, dy = best.y - this.pos.y, parts = [];
    if (dy !== 0) parts.push(Math.abs(dy) + (Math.abs(dy) === 1 ? " step " : " steps ") + (dy > 0 ? "north" : "south"));
    if (dx !== 0) parts.push(Math.abs(dx) + (Math.abs(dx) === 1 ? " step " : " steps ") + (dx > 0 ? "east" : "west"));
    if (this.Sfx) this.Sfx("click");
    this.ShowDialog("", ["The Seek Lens glints! Something is hidden " + parts.join(" and ") + " from here."], null);
  },

  // ---------------- the Bike ----------------
  CanBikeHere() { return !!World.Cur && (World.Cur.kind === "outdoor" || World.Cur.id.startsWith("cave")); },

  ToggleBike() {
    if (this.save.Count("bike") === 0) { this.Toast("You don't have a Bike yet. Someone in Meadowbrook might lend you one!"); return; }
    if (this.save.surfing) { this.Toast("You can't ride a Bike on the water!"); return; }
    if (!this.save.biking && !this.CanBikeHere()) { this.Toast("No riding indoors! Wait until you're outside."); return; }
    this.save.biking = !this.save.biking;
    if (this.Sfx) this.Sfx("click");
    this.UpdateBike();
    this.Toast(this.save.biking ? "You got on your Bike." : "You got off your Bike.", 1.5);
  },

  UpdateBike() {
    if (!this.player) return;
    if (!this.bikeSr) {
      const go = new GameObject("Bike");
      this.bikeSr = go.AddComponent(SpriteRenderer);
      go.transform.SetParent(this.player, false);
      this.bikeSprites = [0, 1, 2].map((f) => SpriteFactory.ToSprite(SpriteFactory.Bike(f), new Vector2(0.5, 0.5)));
    }
    const on = !!this.save && !!this.save.biking;
    this.bikeSr.gameObject.SetActive(on);
    if (!on) return;
    const f2 = this.facing === 0 ? 0 : this.facing === 1 ? 1 : 2;
    this.bikeSr.sprite = this.bikeSprites[f2];
    this.bikeSr.flipX = this.facing === 3;
    this.bikeSr.transform.localPosition = new Vector3(0, f2 === 2 ? -0.32 : -0.28, 0);
    this.bikeSr.sortingOrder = this.playerSr.sortingOrder + (this.facing === 0 ? 1 : -1);
  },

  // ---------------- doors that open, footprints in sand and snow (Gen 3-5 overworld touches) ----------------
  ShowOpenDoor(at, on) {
    if (!this.doorSr) {
      const go = new GameObject("Open door");
      this.doorSr = go.AddComponent(SpriteRenderer);
      this.doorSr.sprite = SpriteFactory.ToSprite(SpriteFactory.OpenDoor(), new Vector2(0.5, 0.5));
    }
    this.doorSr.gameObject.SetActive(on);
    if (!on) return;
    this.doorSr.transform.position = TileCenter(at);
    this.doorSr.sortingOrder = this.playerSr.sortingOrder - 2;
  },

  // walking into a building: the door swings open, you step in, then the screen fades
  *EnterDoor(warp) {
    this.mode = Mode.Cutscene;
    this.ShowOpenDoor(this.pos, true);
    if (this.Sfx) this.Sfx("door");
    let t = 0;
    const from = this.player.position;
    while (t < 0.22) { t += Time.deltaTime; this.player.position = from.add(new Vector3(0, 0.25 * Math.min(1, t / 0.22), 0)); yield null; }
    this.playerSr.enabled = false;
    yield this.Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face);
    this.playerSr.enabled = true;
    this.ShowOpenDoor(this.pos, false);
  },

  // coming out of a building: the door behind you shows open for a moment
  *LeftDoor() {
    const behind = this.pos.add(new Vector2Int(0, 1));
    if (!World.Cur || World.Cur.kind !== "outdoor" || !IsDoorChar(World.TileAt(behind.x, behind.y))) return;
    this.ShowOpenDoor(behind, true);
    let t = 0;
    while (t < 0.45) { t += Time.deltaTime; yield null; }
    this.ShowOpenDoor(behind, false);
  },

  LeaveFootprint(at, face) {
    if (!World.Cur || World.Cur.kind !== "outdoor" || this.save.surfing || this.save.biking) return;
    const c = World.TileAt(at.x, at.y);
    const snow = World.Cur.theme === "snow" && (c === "." || c === ",");
    const sand = c === "S" || (World.Cur.theme === "beach" && c === ".");
    if (!sand && !snow) return;
    if (!this.prints) { this.prints = []; this.printT = []; }
    if (!this.printSprites) this.printSprites = [false, true].map((s) => SpriteFactory.ToSprite(SpriteFactory.Footprints(s), new Vector2(0.5, 0.5)));
    let k = this.printT.findIndex((v) => v <= 0);
    if (k < 0) {
      if (this.prints.length >= 14) { k = 0; for (let i = 1; i < this.prints.length; i++) if (this.printT[i] < this.printT[k]) k = i; }
      else { const go = new GameObject("Footprints"); this.prints.push(go.AddComponent(SpriteRenderer)); this.printT.push(0); k = this.prints.length - 1; }
    }
    const sr = this.prints[k];
    sr.sprite = this.printSprites[snow ? 1 : 0];
    sr.transform.position = TileCenter(at);
    sr.transform.rotation = Quaternion.Euler(0, 0, face === 0 ? 0 : face === 1 ? 180 : face === 2 ? 90 : -90);
    sr.sortingOrder = -9;
    sr.color = new Color(1, 1, 1, 1);
    sr.gameObject.SetActive(true);
    this.printT[k] = 1.6;
  },

  UpdateFootprints() {
    if (!this.prints) return;
    for (let i = 0; i < this.prints.length; i++) {
      if (this.printT[i] <= 0) continue;
      this.printT[i] -= Time.deltaTime;
      this.prints[i].color = new Color(1, 1, 1, Mathf.Clamp01(this.printT[i] / 0.8));
      if (this.printT[i] <= 0) this.prints[i].gameObject.SetActive(false);
    }
  },

  ClearFootprints() {
    if (!this.prints) return;
    for (let i = 0; i < this.prints.length; i++) { this.printT[i] = 0; this.prints[i].gameObject.SetActive(false); }
  },

  // ---------------- fossils ----------------
  FossilTalk(n) {
    const have = [];
    FossilIds.forEach((id, i) => { if (this.save.Count(id) > 0) have.push(i); });
    if (have.length === 0) {
      this.ShowDialog(n.D.name, ["I'm Dr. Flint. I bring ancient MonCubs back to life from their fossils!",
        "Fossils turn up in caves and hidden in rocky places. Bring me one, and I'll revive it for you."], null);
      return;
    }
    const opts = have.map((i) => ItemName(FossilIds[i]));
    opts.push("Not now");
    this.ShowChoice(n.D.name, ["Oh! You have a fossil! Shall I bring it back to life?"], opts, (k) => {
      if (k >= have.length) return;
      const i = have[k];
      this.save.TakeItem(FossilIds[i]);
      const c = Creature.Create(FossilSpecies[i % FossilSpecies.length], 20);
      this.save.MarkSeen(c.speciesId); this.save.MarkCaught(c.speciesId);
      let where;
      if (this.save.party.length < 6) { this.save.party.push(c); where = c.Name + " joined your team!"; }
      else { this.save.box.push(c); where = "Your team is full, so " + c.Name + " went to your Storage Box."; }
      this.Save();
      if (this.Sfx) this.Sfx("heal");
      this.ShowDialog(n.D.name, ["Hmm... hm... There! The " + ItemName(FossilIds[i]) + " came back to life!",
        "It's " + c.Species.Name + ", a MonCub from long, long ago.", where], null);
    });
  },

  // ---------------- rematches ----------------
  TryOfferRematch(n) {
    const d = n.D;
    if (d.kind !== "trainer" || this.BadgeCount < 3 || !d.team || d.team.length === 0) return false;
    if (this.save.rematchDay !== Today()) { this.save.rematchDay = Today(); this.save.rematched = []; }
    if (this.save.rematched.includes(d.id)) return false;
    this.ShowYesNo(d.name, ["Hey, it's you! I've been training hard since you beat me.", "How about a rematch?"], () => {
      this.save.rematched.push(d.id);
      this.rematchBattle = true;
      this.StartTrainerBattle(n);
    }, () => this.ShowDialog(d.name, ["Aw. Come back tomorrow, then!"], null));
    return true;
  },

  // a rematch team keeps up with you: about your strongest MonCub's level
  RematchLevel(baseLevel) {
    let top = 1;
    for (const c of this.save.party) top = Math.max(top, c.level);
    return Mathf.Clamp(Math.max(baseLevel + 5, top - 2), 1, 100);
  },
});
