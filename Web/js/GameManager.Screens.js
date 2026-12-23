// Port of GameManager.Screens.cs (Summary screen, Rest Center PC) and Fly from GameManager.Map.cs.
import { Mathf, Color, Rect, GUI, GUIStyle, TextAnchor, Vector2Int, StartCoroutine } from "./engine.js";
import { Dex, Creature, TypeName } from "./GameData.js";
import { World } from "./WorldData.js";
import { SpriteFactory } from "./SpriteFactory.RegionMap.js";
import { GameManager, Mode, ItemName } from "./GameManager.js";

const PcPerPage = 24;

Object.assign(GameManager.prototype, {
  // ---------------- Summary ----------------
  OpenSummary(list, idx, back) { this.sumList = list; this.sumIdx = idx; this.sumBack = back; this.mode = Mode.Summary; },
  UpdateSummary(kb) {
    const L = this.sumList;
    if (!L || !L.length) return;
    if (kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame) this.mode = this.sumBack;
    if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame || kb.downArrowKey.wasPressedThisFrame) this.sumIdx = (this.sumIdx + 1) % L.length;
    if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame) this.sumIdx = (this.sumIdx + L.length - 1) % L.length;
  },
  DrawSummary(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.05, 0.06, 0.13, 0.96));
    const L = this.sumList;
    if (!L || !L.length) { this.mode = this.sumBack; return; }
    this.sumIdx = Mathf.Clamp(this.sumIdx, 0, L.length - 1);
    const c = L[this.sumIdx], x0 = vw / 2 - 450;
    const left = new Rect(x0, 20, 330, 500);
    this.Panel(left);
    GUI.DrawTexture(new Rect(left.x + 45, left.y + 50, 240, 240), this.Front(c));
    GUI.Label(new Rect(left.x + 14, left.y + 10, 300, 32), "<size=24><b>" + c.Name + "</b></size>" + c.GenderTag + (c.shiny ? " <color=#FFD54F>★</color>" : ""), this.label);
    if (c.nickname) GUI.Label(new Rect(left.x + 14, left.y + 40, 300, 22), "<size=13>" + c.Species.Name + "</size>", this.small);
    GUI.Label(new Rect(left.x + 240, left.y + 14, 80, 28), "Lv " + c.level, this.label);
    this.TypeBadges(left.x + 16, left.y + 300, c.Species, 92, 22);
    GUI.Label(new Rect(left.x + 16, left.y + 332, 300, 22), "No. " + String(c.speciesId + 1).padStart(3, "0") + "   " + (c.Species.Legendary ? "Legendary MonCub" : "MonCub"), this.small);
    GUI.Label(new Rect(left.x + 16, left.y + 358, 300, 22), "Holds: " + (c.held ? ItemName(c.held) : "nothing"), this.small);
    GUI.Label(new Rect(left.x + 16, left.y + 384, 300, 22), "XP: " + c.xp + " / " + c.XpToNext + " to the next level", this.small);
    this.Fill(new Rect(left.x + 16, left.y + 410, 298, 8), new Color(0.2, 0.2, 0.25, 1));
    this.Fill(new Rect(left.x + 16, left.y + 410, 298 * Mathf.Clamp01(c.xp / c.XpToNext), 8), new Color(0.35, 0.65, 1, 1));
    if (c.Species.EvolvesTo >= 0) GUI.Label(new Rect(left.x + 16, left.y + 426, 300, 22), "Evolves at Lv " + c.Species.EvolveLevel, this.small);
    GUI.Label(new Rect(left.x + 16, left.y + 444, 300, 22), "Friendship: <color=#FF80AB>" + "♥".repeat(c.Hearts) + "</color><color=#555555>" + "♥".repeat(5 - c.Hearts) + "</color>", this.small);
    if (c.ribbons && c.ribbons.length) GUI.Label(new Rect(left.x + 16, left.y + 462, 300, 22), "Ribbons: <color=#FFD54F>" + c.ribbons.length + "</color> (" + c.ribbons.join(", ") + ")", this.small);
    GUI.Label(new Rect(left.x + 16, left.y + 462, 300, 22), "<size=12>" + (this.sumIdx + 1) + " / " + L.length + "    ← → to switch</size>", this.small);

    const right = new Rect(x0 + 345, 20, 555, 500);
    this.Panel(right);
    let y = right.y + 12;
    GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Nature:</b> " + c.NatureName + "   <size=13>(" + c.NatureText + ")</size>", this.label); y += 32;
    GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Ability:</b> " + c.AbilityName, this.label); y += 26;
    GUI.Label(new Rect(right.x + 32, y, 500, 22), "<size=13>" + c.AbilityDesc + "</size>", this.small); y += 32;
    const names = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"], vals = [c.MaxHp, c.Atk, c.Def, c.SAtk, c.SDef, c.Spd];
    const bases = [c.Species.BaseHp, c.Species.BaseAtk, c.Species.BaseDef, c.Species.BaseSAtk, c.Species.BaseSDef, c.Species.BaseSpd], nt = c.NatureText;
    for (let i = 0; i < 6; i++) {
      const col = i > 0 && nt.startsWith(names[i] + " up") ? "#FF8A80" : i > 0 && nt.includes(names[i] + " down") ? "#82B1FF" : "#FFFFFF";
      GUI.Label(new Rect(right.x + 16, y, 120, 24), "<color=" + col + ">" + names[i] + "</color>", this.label);
      GUI.Label(new Rect(right.x + 140, y, 110, 24), i === 0 ? c.hp + " / " + vals[0] : String(vals[i]), this.label);
      this.Fill(new Rect(right.x + 260, y + 8, 270, 8), new Color(0.2, 0.2, 0.25, 1));
      this.Fill(new Rect(right.x + 260, y + 8, 270 * Mathf.Clamp01(bases[i] / 150), 8), new Color(0.4, 0.8, 0.5, 1));
      y += 25;
    }
    y += 6;
    GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Moves</b>", this.label); y += 30;
    const mid = GUIStyle.from(this.small, { alignment: TextAnchor.MiddleCenter });
    for (const m of c.KnownMoves()) {
      const mv = Dex.Moves.get(m);
      if (!mv) continue;
      this.Fill(new Rect(right.x + 16, y + 2, 84, 20), Dex.TypeColor(mv.Type));
      GUI.Label(new Rect(right.x + 16, y, 84, 24), "<size=12><b>" + TypeName(mv.Type) + "</b></size>", mid);
      GUI.Label(new Rect(right.x + 110, y, 200, 24), mv.Name, this.label);
      GUI.Label(new Rect(right.x + 300, y, 240, 24), "<size=13>" + mv.CategoryName + (mv.IsStatus ? "" : " " + mv.Power) + "  ·  Acc " + mv.Accuracy + "  ·  PP " + c.PP(m) + "/" + Creature.MaxPP(m) + "</size>", this.small);
      if (mv.EffectText) GUI.Label(new Rect(right.x + 110, y + 22, 420, 20), "<size=11>" + mv.EffectText + "</size>", this.small);
      y += 46;
    }
    if (GUI.Button(new Rect(vw / 2 + 330, 482, 110, 32), "Close", this.button)) { this.mode = this.sumBack; return; }
    if (L.length > 1) {
      if (GUI.Button(new Rect(vw / 2 + 90, 482, 110, 32), "← Prev", this.button)) this.sumIdx = (this.sumIdx + L.length - 1) % L.length;
      if (GUI.Button(new Rect(vw / 2 + 210, 482, 110, 32), "Next →", this.button)) this.sumIdx = (this.sumIdx + 1) % L.length;
    }
  },

  // ---------------- PC: MonCub Storage System ----------------
  OpenPC() { this.pcTeamSel = -1; this.pcBoxSel = -1; this.pcPage = 0; this.pcMsg = "Pick a MonCub from your team or the box."; this.Sfx("click"); this.mode = Mode.PC; },
  UpdatePC(kb) { if (kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame) { this.mode = Mode.World; this.Save(); } },
  DrawPC(vw) {
    const save = this.save;
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.08, 0.16, 0.95));
    GUI.Label(new Rect(0, 6, vw, 36), "<size=26><b>MonCub Storage System</b></size>", this.labelCenter);
    const x0 = vw / 2 - 460, gold = new Color(0.95, 0.8, 0.3, 1), empty = new Color(1, 1, 1, 0.04);
    const tr = new Rect(x0, 50, 300, 430);
    this.Panel(tr);
    GUI.Label(new Rect(tr.x + 12, tr.y + 6, 280, 26), "<b>Your team</b> (" + save.party.length + "/6)", this.label);
    for (let i = 0; i < 6; i++) {
      const r = new Rect(tr.x + 10, tr.y + 38 + i * 64, 280, 60);
      if (i >= save.party.length) { this.Fill(r, empty); continue; }
      const c = save.party[i];
      if (this.pcTeamSel === i) this.Fill(new Rect(r.x - 2, r.y - 2, r.width + 4, r.height + 4), gold);
      if (GUI.Button(r, "", this.button)) { this.pcTeamSel = this.pcTeamSel === i ? -1 : i; this.pcMsg = ""; }
      GUI.DrawTexture(new Rect(r.x + 4, r.y + 2, 56, 56), this.Front(c));
      GUI.Label(new Rect(r.x + 66, r.y + 6, 210, 24), "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level, this.small);
      GUI.Label(new Rect(r.x + 66, r.y + 30, 210, 22), "<size=12>" + c.hp + "/" + c.MaxHp + " HP</size>", this.small);
    }
    const br = new Rect(x0 + 315, 50, 605, 430);
    this.Panel(br);
    const pages = Math.max(1, Math.ceil(save.box.length / PcPerPage));
    this.pcPage = Mathf.Clamp(this.pcPage, 0, pages - 1);
    GUI.Label(new Rect(br.x + 12, br.y + 6, 400, 26), "<b>Box " + (this.pcPage + 1) + "</b> of " + pages + "   (" + save.box.length + " MonCubs)", this.label);
    if (pages > 1) {
      if (GUI.Button(new Rect(br.xMax - 150, br.y + 6, 66, 26), "←", this.button)) this.pcPage = (this.pcPage + pages - 1) % pages;
      if (GUI.Button(new Rect(br.xMax - 78, br.y + 6, 66, 26), "→", this.button)) this.pcPage = (this.pcPage + 1) % pages;
    }
    const top = GUIStyle.from(this.small, { alignment: TextAnchor.UpperCenter, wordWrap: true });
    for (let k = 0; k < PcPerPage; k++) {
      const idx = this.pcPage * PcPerPage + k, r = new Rect(br.x + 12 + (k % 8) * 73, br.y + 40 + Math.floor(k / 8) * 128, 68, 122);
      if (idx >= save.box.length) { this.Fill(r, empty); continue; }
      const c = save.box[idx];
      if (this.pcBoxSel === idx) this.Fill(new Rect(r.x - 2, r.y - 2, r.width + 4, r.height + 4), gold);
      if (GUI.Button(r, "", this.button)) { this.pcBoxSel = this.pcBoxSel === idx ? -1 : idx; this.pcMsg = ""; }
      GUI.DrawTexture(new Rect(r.x + 4, r.y + 4, 60, 60), this.Front(c));
      GUI.Label(new Rect(r.x, r.y + 66, 68, 34), "<size=11>" + c.Name + "</size>", top);
      GUI.Label(new Rect(r.x, r.y + 98, 68, 20), "<size=11>Lv " + c.level + "</size>", top);
    }
    const bx = x0, by = 490;
    const canDeposit = this.pcTeamSel >= 0 && this.pcTeamSel < save.party.length, canWithdraw = this.pcBoxSel >= 0 && this.pcBoxSel < save.box.length;
    GUI.enabled = canDeposit && this.pcBoxSel < 0;
    if (GUI.Button(new Rect(bx, by, 130, 36), "Deposit", this.button)) {
      if (save.party.length <= 1) this.pcMsg = "You can't leave yourself with no MonCubs!";
      else { const c = save.party.splice(this.pcTeamSel, 1)[0]; c.following = false; c.Heal(); save.box.push(c); this.pcMsg = c.Name + " was stored in the box."; this.pcTeamSel = -1; this.PlaceFollower(); this.Sfx("click"); }
    }
    GUI.enabled = canWithdraw && this.pcTeamSel < 0;
    if (GUI.Button(new Rect(bx + 140, by, 130, 36), "Withdraw", this.button)) {
      if (save.party.length >= 6) this.pcMsg = "Your team is full. Deposit or swap one first.";
      else { const c = save.box.splice(this.pcBoxSel, 1)[0]; save.party.push(c); this.pcMsg = c.Name + " joined your team!"; this.pcBoxSel = -1; this.Sfx("click"); }
    }
    GUI.enabled = canDeposit && canWithdraw;
    if (GUI.Button(new Rect(bx + 280, by, 130, 36), "Swap", this.button)) {
      const a = save.party[this.pcTeamSel], b = save.box[this.pcBoxSel];
      a.following = false; a.Heal();
      save.party[this.pcTeamSel] = b; save.box[this.pcBoxSel] = a;
      this.pcMsg = b.Name + " joined your team, and " + a.Name + " went to the box.";
      this.pcTeamSel = this.pcBoxSel = -1; this.PlaceFollower(); this.Sfx("click");
    }
    GUI.enabled = canDeposit || canWithdraw;
    if (GUI.Button(new Rect(bx + 420, by, 130, 36), "Summary", this.button)) {
      GUI.enabled = true;
      if (canWithdraw) this.OpenSummary(save.box, this.pcBoxSel, Mode.PC); else this.OpenSummary(save.party, this.pcTeamSel, Mode.PC);
      return;
    }
    GUI.enabled = true;
    if (GUI.Button(new Rect(x0 + 800, by, 120, 36), "Close", this.button)) { this.mode = Mode.World; this.Save(); return; }
    GUI.Label(new Rect(bx + 560, by + 6, 240, 30), "<size=13>" + (this.pcMsg || "") + "</size>", this.small);
  },

  // ---------------- Fly (the Sky Whistle) ----------------
  CanFlyFromHere() { return !!World.Cur && World.Cur.kind === "outdoor"; },
  CanFlyTo(s) {
    if (!s || !s.IsTown || this.save.Count("sky_whistle") <= 0 || !this.CanFlyFromHere()) return false;
    const here = World.Cur ? this.MapAreaOf(World.Cur.id) : null;
    return this.save.visited.includes(s.Id) && s.Id !== here && World.Maps.has(s.Id);
  },
  FlyPoint(town) {
    if (town === World.StartMap) return new Vector2Int(World.StartX, World.StartY);
    const c = World.Maps.get("center_" + town);
    if (c) for (const w of c.warps) if (w.to === town) return new Vector2Int(w.tx, w.ty);
    const m = World.Maps.get(town);
    return m.warps.length ? new Vector2Int(m.warps[0].x, m.warps[0].y) : new Vector2Int(1, 1);
  },
  FlyTo(town) {
    this.fromMenu = false; this.mode = Mode.World; this.save.surfing = false;
    this.Sfx("throw");
    StartCoroutine(this.Travel(town, this.FlyPoint(town), 0));
  },
});
