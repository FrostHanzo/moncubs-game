// Port of GameManager.cs: start-up, maps, travel, people, dialogue, saving.
// Other parts of GameManager (UI, Battle, Fx, Follow, Catch, Center, Map, Audio) add their methods in their own files.
import {
  Mathf, Random, Time, Screen, Application, Debug, Vector2, Vector3, Vector2Int, Color, Rect,
  GameObject, SpriteRenderer, Destroy, Keyboard, Mouse, StartCoroutine, WaitForSeconds, PlayerPrefs, engine,
  GamePad,
} from "./engine.js";
import { Dex, Creature, SaveData } from "./GameData.js";
import { World } from "./WorldData.js";
import { Items } from "./Items.js";
import { SpriteFactory } from "./SpriteFactory.Overworld.js";

export const Mode = { Opening: "Opening", Nickname: "Nickname", Ending: "Ending", Summary: "Summary", PC: "PC", Title: "Title", Intro: "Intro", Name: "Name", Starter: "Starter", World: "World", Dialog: "Dialog", Cutscene: "Cutscene", Battle: "Battle",
  Party: "Party", Dex: "Dex", Bag: "Bag", Shop: "Shop", Menu: "Menu", Map: "Map" };

const EncounterChance = 0.12;
const WalkSpeed = 4, RunSpeed = 8, SurfSpeed = 5.5, TurnDelay = 0.066, BikeSpeed = 11;
const IsFieldKind = (k) => k === "cut" || k === "rock" || k === "boulder" || k === "gateA" || k === "gateB";   // see GameManager.Field.js
export const OverlayOrder = 5000;
const Dirs = [Vector2Int.up, Vector2Int.down, Vector2Int.left, Vector2Int.right];
const WebSaveKey = "moncubs_save";

export function TileCenter(p) { return new Vector3(p.x + 0.5, p.y + 0.5, 0); }
export function DirToFacing(d) { return d.eq(Vector2Int.down) ? 0 : d.eq(Vector2Int.up) ? 1 : d.eq(Vector2Int.right) ? 2 : 3; }
export function FacingToDir(f) { return f === 0 ? Vector2Int.down : f === 1 ? Vector2Int.up : f === 2 ? Vector2Int.right : Vector2Int.left; }
function DepthOrder(y) { return 1000 - Mathf.RoundToInt(y * 4); }

function DirHeld(kb, i) {
  switch (i) {
    case 0: return kb.upArrowKey.isPressed || kb.wKey.isPressed;
    case 1: return kb.downArrowKey.isPressed || kb.sKey.isPressed;
    case 2: return kb.leftArrowKey.isPressed || kb.aKey.isPressed;
    default: return kb.rightArrowKey.isPressed || kb.dKey.isPressed;
  }
}
function DirPressed(kb, i) {
  switch (i) {
    case 0: return kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame;
    case 1: return kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame;
    case 2: return kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame;
    default: return kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame;
  }
}
export function AdvancePressed() {
  const kb = Keyboard.current, m = Mouse.current;
  return kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame || m.leftButton.wasPressedThisFrame;
}
export function ItemName(id) { const it = Items.Get(id); return it ? it.Name : id; }

export class GameManager {
  constructor() {
    this.mode = Mode.Title; this.save = null; this.hasSave = false; this.confirmNew = false; this.continueInfo = ""; this.nameInput = "";
    this.cam = null; this.mapSr = null; this.mapFrames = null; this.mapAnimT = 0; this.mapFrame = 0; this.fade = 0;
    this.player = null; this.playerSr = null; this.grassOverSr = null; this.playerSprites = []; this.pos = new Vector2Int(); this.prevPos = new Vector2Int();
    this.moving = false; this.moveFrom = new Vector3(); this.moveTo = new Vector3(); this.moveT = 0; this.facing = 0; this.steps = 0;
    this.npcs = []; this.particles = []; this.flies = [];
    this.dialog = []; this.dialogSpeaker = ""; this.dialogLine = ""; this.dialogDone = null;
    this.toast = ""; this.toastUntil = 0; this.banner = ""; this.bannerUntil = 0;
    this.frontTex = new Map(); this.backTex = new Map(); this.shinyFront = new Map(); this.shinyBack = new Map(); this.orbTexById = new Map();
    this.turnLock = 0; this.bumpT = 0; this.showMoveDebug = false; this.heldOrder = []; this.tapDuringStep = Vector2Int.zero;
    this.storyChanged = false; this.legendFight = null; this.caughtThisBattle = false;
    this.grassOverByTheme = new Map();
    this.followSr = null; this.followT = null;
  }

  // ---------------- textures ----------------
  OrbTex(itemId) {
    const key = itemId || "";
    if (this.orbTexById.has(key)) return this.orbTexById.get(key);
    const it = Items.Get(itemId);
    const t = it && it.Kind === "Orb" ? SpriteFactory.Orb(Dex.Hex(it.Main), Dex.Hex(it.Light), it.Style) : this.orbTex;
    this.orbTexById.set(key, t);
    return t;
  }
  // Front(id) / Front(id, shiny) / Front(creature)
  Front(a, shiny) {
    if (a instanceof Creature) return this.Front(a.speciesId, a.shiny);
    if (shiny) { if (!this.shinyFront.has(a)) this.shinyFront.set(a, SpriteFactory.Shiny(this.Front(a), a)); return this.shinyFront.get(a); }
    if (!this.frontTex.has(a)) this.frontTex.set(a, SpriteFactory.Creature(Dex.Species[a], false));
    return this.frontTex.get(a);
  }
  Back(a, shiny) {
    if (a instanceof Creature) return this.Back(a.speciesId, a.shiny);
    if (shiny) { if (!this.shinyBack.has(a)) this.shinyBack.set(a, SpriteFactory.Shiny(this.Back(a), a)); return this.shinyBack.get(a); }
    if (!this.backTex.has(a)) this.backTex.set(a, SpriteFactory.Creature(Dex.Species[a], true));
    return this.backTex.get(a);
  }
  get BadgeCount() { return this.save ? this.save.badges.length : 0; }

  // ---------------- setup ----------------
  Start() {
    this.hasSave = this.SaveExists();
    World.Load();
    this.ReadContinueInfo();
    this.white = SpriteFactory.Solid(Color.white);
    this.orbTex = SpriteFactory.Orb();
    const P = (x, y) => new Vector2(x, y);
    this.itemBallSprite = SpriteFactory.ToSprite(SpriteFactory.ItemBall(), P(0.5, 0.5));
    this.snowSprite = SpriteFactory.ToSprite(SpriteFactory.Dot(Color.white, 2), P(0.5, 0.5));
    this.emberSprite = SpriteFactory.ToSprite(SpriteFactory.Dot(new Color(1, 0.55, 0.15, 1), 2), P(0.5, 0.5));

    this.mapSr = new GameObject("Map").AddComponent(SpriteRenderer);
    this.mapSr.sortingOrder = -10;

    this.BuildPlayerSprites(0);
    const pGo = new GameObject("Player");
    this.playerSr = pGo.AddComponent(SpriteRenderer); this.playerSr.sortingOrder = 10;
    this.player = pGo.transform; pGo.SetActive(false);

    const gGo = new GameObject("GrassOver");
    this.grassOverSr = gGo.AddComponent(SpriteRenderer); this.grassOverSr.sortingOrder = 11;
    gGo.transform.SetParent(this.player, false); gGo.transform.localPosition = new Vector3(0, -0.5, 0); gGo.SetActive(false);

    this.leafSprites = [SpriteFactory.ToSprite(SpriteFactory.Leaf(Dex.Hex("#7CCF55")), P(0.5, 0.5)), SpriteFactory.ToSprite(SpriteFactory.Leaf(Dex.Hex("#3F8A2E")), P(0.5, 0.5))];

    const bGo = new GameObject("Surfboard");
    this.boardSr = bGo.AddComponent(SpriteRenderer); this.boardSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Surfboard(), P(0.5, 0.5)); this.boardSr.sortingOrder = 9;
    bGo.transform.SetParent(this.player, false); bGo.transform.localPosition = new Vector3(0, -0.2, 0); bGo.SetActive(false);

    const boGo = new GameObject("Bobber");
    this.bobberSr = boGo.AddComponent(SpriteRenderer); this.bobberSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Bobber(), P(0.5, 0.5)); this.bobberSr.sortingOrder = OverlayOrder; boGo.SetActive(false);

    const exGo = new GameObject("Exclaim");
    this.exclaimSr = exGo.AddComponent(SpriteRenderer); this.exclaimSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Exclaim(), P(0.5, 0)); this.exclaimSr.sortingOrder = OverlayOrder + 10; exGo.SetActive(false);

    this.cam = engine.camera;
    this.cam.orthographic = true; this.cam.orthographicSize = 5.5; this.cam.backgroundColor = Color.black;
    if (this.SetupAudio) this.SetupAudio();
    this.BuildMapVisuals(World.StartMap);
    this.cam.transform.position = new Vector3(World.StartX, World.StartY, -10);
    this.StartOpening();   // the Gen 4-style opening, then the title (GameManager.Opening.js)
  }

  // ---------------- maps ----------------
  BuildMapVisuals(mapId) {
    World.Cur = World.Maps.get(mapId);
    this.FieldReset();
    this.mapFrames = [];
    for (let f = 0; f < SpriteFactory.MapFrames; f++) this.mapFrames.push(SpriteFactory.ToSprite(SpriteFactory.BuildMap(World.Rows, f, World.Cur.theme), Vector2.zero));
    this.mapFrame = 0;
    this.mapSr.sprite = this.mapFrames[0];
    this.SpawnNpcs();
    this.SpawnAmbient();
  }

  LoadMap(mapId, at, face) {
    this.BuildMapVisuals(mapId);
    this.save.mapId = mapId;
    this.pos = at;
    if (!this.CanStand(this.pos)) this.pos = this.FindNearbyFree(this.pos);
    this.facing = face; this.moving = false;
    this.player.position = TileCenter(this.pos);
    this.SetPlayerSprite(0);
    this.save.surfing = World.TileAt(this.pos.x, this.pos.y) === "~" && this.CanSurf();
    this.UpdateBoard(); this.UpdateGrassOver();
    if (this.MarkVisited) this.MarkVisited();
    this.FollowCamera();
    if (this.PlaceFollower) this.PlaceFollower();
    this.banner = World.Cur.name; this.bannerUntil = Time.time + 2.2;
  }

  FindNearbyFree(p) {
    for (let r = 1; r < 6; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) { const q = new Vector2Int(p.x + dx, p.y + dy); if (this.CanStand(q)) return q; }
    return new Vector2Int(World.StartX, World.StartY);
  }

  *Travel(mapId, at, face) {
    this.mode = Mode.Cutscene;
    while (this.fade < 1) { this.fade = Mathf.MoveTowards(this.fade, 1, Time.deltaTime * 5); yield null; }
    this.LoadMap(mapId, at, face);
    StartCoroutine(this.LeftDoor());
    this.Save();
    while (this.fade > 0) { this.fade = Mathf.MoveTowards(this.fade, 0, Time.deltaTime * 5); yield null; }
    this.mode = Mode.World;
  }

  NpcActive(d) {
    if (!this.save) return true;
    if (d.kind === "pickup" && this.save.defeated.includes(d.id)) return false;
    if (d.kind === "gate" && this.BadgeCount >= d.needBadges) return false;
    if (d.needFlag && !this.save.HasFlag(d.needFlag)) return false;
    if (d.hideFlag && this.save.HasFlag(d.hideFlag)) return false;
    if (this.BadgeCount < (d.showBadges | 0)) return false;
    if (this.TimeOk && !this.TimeOk(d)) return false;   // some legendaries only by day or at night
    if (!this.FieldNpcActive(d)) return false;   // cleared trees and rocks, switch gates
    return true;
  }
  SetFlag(f) { if (!f || this.save.flags.includes(f)) return; this.save.flags.push(f); this.storyChanged = true; this.Save(); }
  RefreshStory() { if (!this.storyChanged) return; this.storyChanged = false; this.SpawnNpcs(); }

  SpawnNpcs() {
    for (const n of this.npcs) Destroy(n.T.gameObject);
    this.npcs = [];
    for (const d of World.Npcs) {
      if (!this.NpcActive(d)) continue;
      const rt = { D: d, Pos: this.NpcStart(d), Facing: d.facing, IdleT: Random.RangeF(2, 6), Sprites: null };
      const go = new GameObject("NPC " + d.name);
      rt.Sr = go.AddComponent(SpriteRenderer); rt.Sr.sortingOrder = 9;
      rt.T = go.transform; rt.T.position = TileCenter(rt.Pos);
      if (d.kind === "pickup") rt.Sr.sprite = this.itemBallSprite;
      else if (d.kind === "soil") rt.Sr.sprite = this.SoilSprite(d.id);   // soft soil, maybe with a berry growing
      else if (IsFieldKind(d.kind)) rt.Sr.sprite = this.FieldSprite(d.kind);   // a small tree, cracked rock, boulder or gate
      else if (d.kind === "seal") { rt.Sr.sprite = null; rt.Sprites = null; }   // the League's sealed stairs: invisible, but in the way until you win
      else if (d.kind === "legend" && d.team && d.team.length) {
        rt.Sr.sprite = SpriteFactory.ToSprite(this.Front(d.team[0].id), new Vector2(0.5, 0.12));
        rt.T.localScale = Vector3.one.mul(0.75);
      } else {
        const hasCap = !!d.cap, cap = hasCap ? Dex.Hex(d.cap) : Color.white;
        rt.Sprites = [];
        for (let f = 0; f < 3; f++) for (let fr = 0; fr < 3; fr++)
          rt.Sprites[f * 3 + fr] = SpriteFactory.ToSprite(SpriteFactory.Person(f, fr, cap, Dex.Hex(d.shirt), Dex.Hex(d.hair), hasCap), new Vector2(0.5, 8 / SpriteFactory.PersonH));
        this.SetNpcSprite(rt, 0);
      }
      go.SetActive(this.player != null && this.player.gameObject.activeSelf);
      this.npcs.push(rt);
    }
  }
  SetNpcSprite(n, frame) { if (!n.Sprites) return; const f = n.Facing === 3 ? 2 : n.Facing; n.Sr.sprite = n.Sprites[f * 3 + frame]; n.Sr.flipX = n.Facing === 3; }

  SpawnAmbient() {
    for (const f of this.flies) Destroy(f.T.gameObject);
    this.flies = [];
    const th = World.Cur.theme;
    if (World.Cur.kind !== "outdoor") return;
    const kind = th === "snow" ? 1 : th === "volcanic" ? 2 : th === "beach" || th === "city" ? -1 : 0;
    if (kind < 0) return;
    const cols = ["#FFFFFF", "#FFEB3B", "#F48FB1", "#81D4FA", "#FFB74D"], count = kind === 0 ? 10 : 40;
    for (let i = 0; i < count; i++) {
      const home = new Vector2Int(Random.Range(1, World.W - 1), Random.Range(1, World.H - 1));
      const fl = { Seed: Random.RangeF(0, 100), Home: TileCenter(home), Kind: kind };
      if (kind === 0) { const c = Dex.Hex(cols[i % cols.length]); fl.Frames = [SpriteFactory.ToSprite(SpriteFactory.Butterfly(c, 0), new Vector2(0.5, 0.5)), SpriteFactory.ToSprite(SpriteFactory.Butterfly(c, 1), new Vector2(0.5, 0.5))]; }
      else fl.Frames = [kind === 1 ? this.snowSprite : this.emberSprite];
      const go = new GameObject("Fly");
      fl.Sr = go.AddComponent(SpriteRenderer); fl.Sr.sortingOrder = OverlayOrder; fl.Sr.sprite = fl.Frames[0];
      fl.T = go.transform; fl.T.position = fl.Home;
      this.flies.push(fl);
    }
  }

  // ---------------- update ----------------
  Update() {
    GamePad.context = this.mode === Mode.World ? "world" : this.mode === Mode.Dialog ? "dialog" : "other";
    const kb = Keyboard.current;
    this.mapAnimT += Time.deltaTime;
    if (this.mapFrames && this.mapAnimT > 0.4) { this.mapAnimT = 0; this.mapFrame = (this.mapFrame + 1) % this.mapFrames.length; this.mapSr.sprite = this.mapFrames[this.mapFrame]; }
    if (this.save && this.mode !== Mode.Title && this.mode !== Mode.Name && this.mode !== Mode.Intro) this.save.playSeconds += Time.deltaTime;
    this.TrackDirections(kb);
    if (kb.f3Key.wasPressedThisFrame) this.showMoveDebug = !this.showMoveDebug;
    if (kb.f6Key && kb.f6Key.wasPressedThisFrame && this.mode === Mode.World) this.CycleTimeForTesting();
    if (kb.f4Key && kb.f4Key.wasPressedThisFrame && this.mode === Mode.World && this.ForceShiny) { this.ForceShiny(); this.Toast("Testing: the next wild MonCub will be shiny!"); }
    if (this.UpdateMusic) this.UpdateMusic();
    if (this.save && this.UpdateFollower) this.UpdateFollower();
    if (this.save && this.player) this.UpdateDrawOrder();
    switch (this.mode) {
      case Mode.World: this.UpdateWorld(kb); break;
      case Mode.Intro: this.UpdateIntro(kb); break;
      case Mode.Ending: this.UpdateEnding(kb); break;
      case Mode.Summary: this.UpdateSummary(kb); break;
      case Mode.PC: this.UpdatePC(kb); break;
      case Mode.Opening: this.UpdateOpening(kb); break;
      case Mode.Title: this.UpdateTitle(kb); break;
      case Mode.Dialog: this.UpdateDialog(kb); break;
      case Mode.Party: if (kb.pKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame) this.CloseSub(); break;
      case Mode.Dex: if (this.UpdateDex) this.UpdateDex(kb); break;
      case Mode.Map: if (this.UpdateMap) this.UpdateMap(kb); break;
      case Mode.Bag: if (kb.bKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame) this.CloseBag(); break;
      case Mode.Menu: this.UpdateMenu(kb); break;
      case Mode.Shop: if (kb.escapeKey.wasPressedThisFrame) this.mode = Mode.World; break;
      case Mode.Battle: if (this.UpdateBattle) this.UpdateBattle(); break;
    }
    if (this.mode !== Mode.Battle) this.UpdateNpcIdle();
    this.UpdateFootprints();
    this.UpdateParticles();
    this.UpdateAmbient();
    this.FollowCamera();
  }

  UpdateDrawOrder() {
    const p = DepthOrder(this.player.position.y);
    this.playerSr.sortingOrder = p; this.grassOverSr.sortingOrder = p + 1; this.boardSr.sortingOrder = p - 1;
    for (const n of this.npcs) n.Sr.sortingOrder = DepthOrder(n.T.position.y);
    if (this.followSr) this.followSr.sortingOrder = DepthOrder(this.followT.position.y - 0.05);
  }

  SnapPx(v) {
    const u = this.cam && this.cam.orthographicSize > 0 ? Screen.height / (this.cam.orthographicSize * 2) : SpriteFactory.Tile;
    if (u <= 0) return v;
    return new Vector3(Mathf.Round(v.x * u) / u, Mathf.Round(v.y * u) / u, v.z);
  }

  TrackDirections(kb) {
    if (!Application.isFocused) { this.heldOrder = []; this.tapDuringStep = Vector2Int.zero; return; }
    for (let i = 0; i < 4; i++) {
      if (DirPressed(kb, i)) {
        this.heldOrder = this.heldOrder.filter((d) => !d.eq(Dirs[i])); this.heldOrder.push(Dirs[i]);
        if (this.moving) this.tapDuringStep = Dirs[i];
      } else if (!DirHeld(kb, i)) this.heldOrder = this.heldOrder.filter((d) => !d.eq(Dirs[i]));
    }
  }
  HeldDir(kb) {
    for (let i = this.heldOrder.length - 1; i >= 0; i--) if (!DirHeld(kb, Dirs.findIndex((d) => d.eq(this.heldOrder[i])))) this.heldOrder.splice(i, 1);
    return this.heldOrder.length ? this.heldOrder[this.heldOrder.length - 1] : Vector2Int.zero;
  }
  Running(kb) { return (kb.leftShiftKey.isPressed || kb.rightShiftKey.isPressed) && !this.save.surfing && !this.save.biking && !this.sliding; }

  UpdateWorld(kb) {
    if (this.moving) {
      const newest = this.HeldDir(kb);
      if (!this.hopping && !this.sliding && !newest.eq(Vector2Int.zero) && newest.eq(this.prevPos.sub(this.pos))) this.ReverseStep();
      let speed = this.sliding ? RunSpeed : this.save.surfing ? SurfSpeed : this.save.biking ? BikeSpeed : this.Running(kb) ? RunSpeed : WalkSpeed;
      if (this.hopping) speed = WalkSpeed * 0.75;   // a hop over a ledge covers two tiles in one smooth arc
      this.moveT += Time.deltaTime * speed;
      if (this.moveT < 1) {
        const lift = this.hopping ? Math.sin(this.moveT * Math.PI) * 0.6 : 0;
        this.player.position = this.SnapPx(Vector3.Lerp(this.moveFrom, this.moveTo, this.moveT).add(new Vector3(0, lift, 0)));
        // Gen 5 rhythm: step (body dips) for the first half of each tile, standing for the second, feet alternating;
        // running uses wide strides with the head leaning forward, then rolls through the walking step
        const step = this.steps % 2 === 0 ? 1 : 2;
        this.SetPlayerSprite(this.sliding || this.save.biking ? 0 : this.Running(kb) && !this.hopping ? (this.moveT < 0.6 ? step + 2 : step) : (this.moveT < 0.5 ? step : 0));
        return;
      }
      let carry = this.moveT - 1;
      this.moving = false;
      if (this.hopping) { this.hopping = false; carry = 0; }
      this.player.position = this.moveTo;
      this.OnArrive();
      if (this.mode !== Mode.World || this.moving) return;
      const keep = this.HeldDir(kb), tapped = this.tapDuringStep;
      this.tapDuringStep = Vector2Int.zero;
      if (!keep.eq(Vector2Int.zero) && this.TryStep(keep, carry)) return;
      if (keep.eq(Vector2Int.zero)) {
        if (!tapped.eq(Vector2Int.zero) && this.TryStep(tapped, carry)) return;
        if (!tapped.eq(Vector2Int.zero)) this.facing = DirToFacing(tapped);
        this.SetPlayerSprite(0);
        this.turnLock = 0;
      }
      return;
    }
    if (kb.escapeKey.wasPressedThisFrame || kb.tabKey.wasPressedThisFrame) { this.OpenMenu(); return; }
    if (kb.pKey.wasPressedThisFrame) { this.fromMenu = false; this.mode = Mode.Party; return; }
    if (kb.mKey.wasPressedThisFrame) { this.fromMenu = false; this.OpenDex(); return; }
    if (kb.nKey.wasPressedThisFrame) { this.OpenMap(false); return; }
    if (kb.bKey.wasPressedThisFrame) { this.fromMenu = false; this.OpenBag(false); return; }
    if (kb.fKey.wasPressedThisFrame) { this.TryFish(null); return; }
    if (kb.rKey.wasPressedThisFrame) { this.ToggleBike(); return; }
    if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) { this.Interact(); return; }
    const dir = this.HeldDir(kb);
    if (dir.eq(Vector2Int.zero)) { this.turnLock = 0; if (this.bumpT > 0) { this.bumpT = 0; this.SetPlayerSprite(0); } return; }
    if (DirToFacing(dir) !== this.facing) { this.facing = DirToFacing(dir); this.SetPlayerSprite(0); this.turnLock = TurnDelay; this.bumpT = 0; return; }
    if (this.turnLock > 0) { this.turnLock -= Time.deltaTime; return; }
    this.TryStep(dir, 0);
  }

  ReverseStep() {
    [this.moveFrom, this.moveTo] = [this.moveTo, this.moveFrom];
    [this.prevPos, this.pos] = [this.pos, this.prevPos];
    this.moveT = 1 - this.moveT;
    this.facing = DirToFacing(this.pos.sub(this.prevPos));
    this.tapDuringStep = Vector2Int.zero;
    this.steps++;
    const w = World.TileAt(this.pos.x, this.pos.y) === "~";
    if (this.save.surfing !== w) { this.save.surfing = w; this.UpdateBoard(); }
    if (this.FollowerReverse) this.FollowerReverse();
    this.UpdateGrassOver();
  }

  TryStep(dir, carry) {
    this.facing = DirToFacing(dir);
    const target = this.pos.add(dir);
    // ledges: hop down over them (they can't be climbed from below)
    if (World.TileAt(target.x, target.y) === "_" && dir.eq(Vector2Int.down)) {
      const land = target.add(dir);
      if (this.CanStand(land) && World.TileAt(land.x, land.y) !== "~") {
        this.bumpT = 0;
        this.moveFrom = TileCenter(this.pos); this.moveTo = TileCenter(land);
        this.prevPos = this.pos; this.pos = land;
        this.moveT = 0; this.moving = true; this.hopping = true;
        if (this.FollowerStep) this.FollowerStep(this.prevPos);
        this.steps++;
        this.UpdateGrassOver();
        if (this.Sfx) this.Sfx("drop");
        return true;
      }
    }
    if (!this.CanStand(target)) this.TryPushBoulder(target, dir);   // Strength: the boulder rolls on a tile
    if (!this.CanStand(target)) {
      this.bumpT += Time.deltaTime;
      const ph = Math.floor(this.bumpT * 4) % 4;
      this.SetPlayerSprite(ph === 0 ? 1 : ph === 2 ? 2 : 0);
      this.player.position = TileCenter(this.pos);
      return false;
    }
    this.bumpT = 0;
    const water = World.TileAt(target.x, target.y) === "~";
    if (water !== this.save.surfing) { this.save.surfing = water; if (water && this.save.biking) { this.save.biking = false; this.UpdateBike(); } if (water) this.Toast("You hopped on your Surfboard!", 2); this.UpdateBoard(); }
    this.moveFrom = TileCenter(this.pos); this.moveTo = TileCenter(target);
    this.prevPos = this.pos; this.pos = target;
    this.moveT = Math.min(carry, 0.5); this.moving = true;
    if (this.FollowerStep) this.FollowerStep(this.prevPos);
    this.steps++;
    this.UpdateGrassOver();
    this.player.position = this.SnapPx(Vector3.Lerp(this.moveFrom, this.moveTo, this.moveT));
    return true;
  }

  CanSurf() { return !!this.save && this.save.Count("surfboard") > 0 && !World.IsLava; }
  UpdateBoard() { const on = !!this.save && this.save.surfing; this.boardSr.gameObject.SetActive(on); if (on) this.grassOverSr.gameObject.SetActive(false); }

  // ---------------- fishing ----------------
  TryFish(rod) {
    if (rod == null) { if (this.save.Count("expert_rod") > 0) rod = "expert_rod"; else if (this.save.Count("better_rod") > 0) rod = "better_rod"; else if (this.save.Count("fishing_rod") > 0) rod = "fishing_rod"; }
    if (rod == null) { this.Toast("You don't have a fishing rod yet. Old Fisher Ray in Pebble Town might help!"); return; }
    const front = this.pos.add(FacingToDir(this.facing));
    if (World.TileAt(front.x, front.y) !== "~") { this.Toast("Face some water, then press F to fish."); return; }
    if (World.IsLava) { this.Toast("That's lava! Nothing could live in there."); return; }
    StartCoroutine(this.Fish(rod === "expert_rod" ? "rod3" : rod === "better_rod" ? "rod2" : "rod1", front));
  }
  *Fish(method, at) {
    this.mode = Mode.Cutscene;
    this.bobberSr.gameObject.SetActive(true);
    const basePos = TileCenter(at), wait = Random.RangeF(1.2, 2.6);
    let t = 0;
    while (t < wait) { t += Time.deltaTime; this.bobberSr.transform.position = basePos.add(new Vector3(0, Math.sin(t * 3) * 0.05, 0)); yield null; }
    const bite = World.Cur.WaterZones.has(method) && Random.value < (method === "rod3" ? 0.8 : 0.7);
    if (bite) for (let j = 0; j < 0.5; j += Time.deltaTime) { this.bobberSr.transform.position = basePos.add(new Vector3(0, -0.15 + Math.sin(j * 40) * 0.08, 0)); yield null; }
    this.bobberSr.gameObject.SetActive(false);
    this.mode = Mode.World;
    if (bite) this.ShowDialog("", ["Oh! Something's biting!"], () => { if (!this.TryWaterBattle(method)) this.Toast("It got away..."); });
    else this.ShowDialog("", ["Not even a nibble..."], null);
  }

  CanStand(p) {
    const c = World.TileAt(p.x, p.y);
    if (!World.Walkable(c) && !(c === "~" && this.CanSurf())) return false;
    for (const n of this.npcs) if (n.Pos.eq(p)) return false;
    return true;
  }
  SetPlayerSprite(frame) { const f = this.facing === 3 ? 2 : this.facing; this.playerSr.sprite = this.playerSprites[f * 5 + frame]; this.playerSr.flipX = this.facing === 3; this.UpdateBike(); }

  UpdateGrassOver() {
    const c = World.TileAt(this.pos.x, this.pos.y), tall = SpriteFactory.IsTallGrass(c);
    this.grassOverSr.gameObject.SetActive(tall);
    if (!tall) return;
    const key = (World.Cur ? World.Cur.theme : "") + c;
    if (!this.grassOverByTheme.has(key)) this.grassOverByTheme.set(key, SpriteFactory.ToSprite(SpriteFactory.GrassOverlay(c, World.Cur ? World.Cur.theme : "meadow"), new Vector2(0.5, 0)));
    this.grassOverSr.sprite = this.grassOverByTheme.get(key);
  }

  OnArrive() {
    if (this.DaycareStep()) return;   // an Egg hatched
    const c = World.TileAt(this.pos.x, this.pos.y);
    if (SpriteFactory.IsTallGrass(c)) this.Rustle(TileCenter(this.pos));
    this.LeaveFootprint(this.prevPos, this.facing);   // sand and snow keep your steps for a moment
    if (++this.save.friendSteps >= 128) { this.save.friendSteps = 0; for (const pm of this.save.party) pm.AddFriendship(1); }   // walking together makes your team fonder of you
    if (this.save.repelSteps > 0) { this.save.repelSteps--; if (this.save.repelSteps === 0) this.RepelWoreOff(); }
    if (this.FieldArrive(c)) return;   // a warp pad, or sliding on along the ice
    const warp = World.WarpAt(this.pos.x, this.pos.y);
    if (warp && this.save.party.length === 0 && warp.to.startsWith("route")) {
      this.pos = this.prevPos; this.player.position = TileCenter(this.pos);
      this.facing = DirToFacing(FacingToDir(this.facing).mul(-1)); this.SetPlayerSprite(0);
      if (this.PlaceFollower) this.PlaceFollower();
      this.ShowDialog("Grandma Rose", ["Wait, dear! It's dangerous to go out without a MonCub!", "Go see Dr. Hazel at the MonCub Lab first. It's the green-roofed building in the north of town."], null);
      return;
    }
    if (warp && this.SafariWarpCheck(warp)) return;   // the Safari Zone gate's doorways
    if (warp && warp.edge) {
      // the edge of a town or route: walk straight on into the next area, like Gen 3-5
      this.LoadMap(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face);
      this.Save();
      return;
    }
    if (warp && World.Cur.kind === "outdoor" && "DHmGJ".includes(c)) { StartCoroutine(this.EnterDoor(warp)); return; }   // the door opens and you step in
    if (warp) { StartCoroutine(this.Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face)); return; }
    if (c === "H") {
      for (const p of this.save.party) p.Heal();
      this.save.healMap = World.Cur.id; this.save.healX = this.pos.x; this.save.healY = this.pos.y;
      this.Toast("Welcome to the Rest Center! Your team is fully healed."); this.Save(); return;
    }
    if (c === "m") { this.OpenShop("main", false); return; }   // only for a Mart without an inside
    if (this.CheckTrainerSight()) return;
    const rate = EncounterChance * (this.save.whistle === 1 ? 0.5 : this.save.whistle === 2 ? 1.5 : 1);
    if ((SpriteFactory.IsTallGrass(c) || c === "%") && Random.value < rate && this.TryWildBattle(c)) return;   // tall grass, or anywhere on a cave floor
    if (this.save.surfing && c === "~" && Random.value < 0.08 && this.TryWaterBattle("surf")) return;
    if (this.steps % 20 === 0) this.Save();
  }

  Interact() {
    const front = this.pos.add(FacingToDir(this.facing));
    for (const n of this.npcs) {
      if (!n.Pos.eq(front)) continue;
      if (n.Sprites) { n.Facing = DirToFacing(this.pos.sub(n.Pos)); this.SetNpcSprite(n, 0); }
      this.TalkTo(n); return;
    }
    const fc = World.TileAt(front.x, front.y);
    if (fc === "v" || fc === "K") {
      const beyond = front.add(FacingToDir(this.facing));
      for (const n of this.npcs) {
        if (!n.Pos.eq(beyond)) continue;
        if (n.Sprites) { n.Facing = DirToFacing(this.pos.sub(n.Pos)); this.SetNpcSprite(n, 0); }
        this.TalkTo(n); return;
      }
    }
    if (this.TryTalkToFollower && this.TryTalkToFollower(front)) return;
    if (this.TryHiddenItem(front) || this.TryHiddenItem(this.pos)) return;   // something buried out of sight
    if (World.TileAt(front.x, front.y) === "q") { this.OpenStarterChoice(); return; }
    if (World.TileAt(front.x, front.y) === "p") { this.OpenPC(); return; }   // the Rest Center PC
    const sign = World.SignAt(front.x, front.y);
    if (sign) this.ShowDialog("", [sign.text], null);
  }

  TalkTo(n) {
    const d = n.D;
    if (this.FieldTalk(n)) return;
    switch (d.kind) {
      case "trainer": case "leader": case "champion":
        if (this.save.defeated.includes(d.id)) { if (!this.TryOfferRematch(n)) this.ShowDialog(d.name, [d.after], null); }
        else if (this.PartnerOf(n)) this.ChallengeAsPair(n, this.PartnerOf(n));   // twins and pairs battle together
        else this.ShowDialog(d.name, d.lines, () => this.StartTrainerBattle(n));
        break;
      case "gift":
        if (this.save.defeated.includes(d.id)) this.ShowDialog(d.name, [d.after], null);
        else if (this.BadgeCount < d.needBadges) this.ShowDialog(d.name, ["I've got something special for you, but you're not ready yet.", "Come back once you've earned " + d.needBadges + " Gym badges!"], null);
        else { this.save.defeated.push(d.id); this.save.AddItem(d.item, d.count); this.Save(); this.ShowDialog(d.name, [...d.lines, "You received " + d.count + " " + ItemName(d.item) + "!"], null); }
        break;
      case "pickup":
        this.save.defeated.push(d.id); this.save.AddItem(d.item, d.count);
        this.npcs.splice(this.npcs.indexOf(n), 1); Destroy(n.T.gameObject); this.Save();
        this.ShowDialog("", ["You found " + (d.count > 1 ? d.count + " " : "a ") + ItemName(d.item) + "!"], null);
        break;
      case "nurse": this.TalkToNurse(n); break;
      case "clerk": this.TalkToClerk(n); break;
      case "daycare": this.TalkToDaycareLady(n); break;
      case "daycareman": this.TalkToDaycareMan(n); break;
      case "tutor": this.TalkToTutor(n); break;
      case "healer": for (const p of this.save.party) p.Heal(); this.Save(); this.ShowDialog(d.name, d.lines, null); break;
      case "scientist": if (this.save.party.length === 0) this.ShowDialog(d.name, d.lines, null); else if (d.name === "Dr. Hazel") this.ShowDialog(d.name, this.DexRating(), null); else this.ShowDialog(d.name, [d.after], null); break;   // she rates your MonDex, like Professor Oak
      case "legend": this.ShowDialog("", d.lines, () => this.StartLegendBattle(n)); break;
      default:
        if (!d.setFlag) { this.ShowDialog(d.name, d.lines, null); break; }
        this.ShowDialog(d.name, d.lines, () => { this.SetFlag(d.setFlag); this.RefreshStory(); });
        break;
    }
  }

  CheckTrainerSight() {
    // everyone who can see you right now: two trainers at once team up for a Double Battle, like Gen 4-5
    const seen = [];
    for (const n of this.npcs) {
      if (n.D.kind !== "trainer" || this.save.defeated.includes(n.D.id) || n.D.sight <= 0) continue;
      const dir = FacingToDir(n.Facing);
      for (let i = 1; i <= n.D.sight; i++) {
        const t = n.Pos.add(dir.mul(i));
        if (t.eq(this.pos)) { seen.push([n, i]); break; }
        if (!World.Walkable(World.TileAt(t.x, t.y))) break;
        if (this.npcs.some((o) => o !== n && o.Pos.eq(t))) break;
      }
    }
    if (seen.length === 0) return false;
    const [a, ad] = seen[0];
    let b = this.PartnerOf(a), bd = 0;
    if (!b && seen.length > 1 && this.AbleCount() >= 2 && this.CanTeamUp(a) && this.CanTeamUp(seen[1][0])) { b = seen[1][0]; bd = seen[1][1]; }
    StartCoroutine(this.TrainerSpotted(a, ad, b, bd));
    return true;
  }
  *TrainerSpotted(n, dist, partner = null, partnerDist = 0) {
    this.mode = Mode.Cutscene;
    this.exclaimSr.gameObject.SetActive(true);
    this.exclaimSr.transform.position = n.T.position.add(new Vector3(0, 0.55, 0));
    yield new WaitForSeconds(0.8);
    this.exclaimSr.gameObject.SetActive(false);
    yield this.WalkUp(n, dist);
    if (partner && partnerDist > 0) {
      // the second trainer spots you too and comes over
      this.exclaimSr.gameObject.SetActive(true);
      this.exclaimSr.transform.position = partner.T.position.add(new Vector3(0, 0.55, 0));
      yield new WaitForSeconds(0.6);
      this.exclaimSr.gameObject.SetActive(false);
      yield this.WalkUp(partner, partnerDist);
    }
    this.facing = DirToFacing(FacingToDir(n.Facing).mul(-1)); this.SetPlayerSprite(0);
    if (partner) { this.ChallengeAsPair(n, partner); return; }
    this.ShowDialog(n.D.name, n.D.lines, () => this.StartTrainerBattle(n));
  }
  *WalkUp(n, dist) {
    const dir = FacingToDir(n.Facing);
    for (let i = 1; i < dist; i++) {
      const from = TileCenter(n.Pos); n.Pos = n.Pos.add(dir); const to = TileCenter(n.Pos);
      let t = 0;
      while (t < 1) { t += Time.deltaTime * 5; n.T.position = Vector3.Lerp(from, to, Math.min(t, 1)); this.SetNpcSprite(n, t < 0.5 ? (i % 2 === 0 ? 1 : 2) : 0); yield null; }
    }
  }

  UpdateNpcIdle() {
    if (!this.save) return;
    for (const n of this.npcs) {
      if (!n.Sprites || !n.T.gameObject.activeSelf) continue;
      if (n.D.kind !== "talker" && n.D.kind !== "gift" && !this.save.defeated.includes(n.D.id)) continue;
      n.IdleT -= Time.deltaTime;
      if (n.IdleT <= 0) { n.IdleT = Random.RangeF(2.5, 6); n.Facing = Random.Range(0, 4); this.SetNpcSprite(n, 0); }
    }
  }

  // ---------------- effects ----------------
  Rustle(at) {
    for (let i = 0; i < 5; i++) {
      const go = new GameObject("Leaf"), sr = go.AddComponent(SpriteRenderer);
      sr.sprite = this.leafSprites[i % 2]; sr.sortingOrder = OverlayOrder;
      go.transform.position = at.add(new Vector3(Random.RangeF(-0.3, 0.3), -0.2, 0));
      this.particles.push({ Sr: sr, V: new Vector3(Random.RangeF(-1.2, 1.2), Random.RangeF(1.5, 2.6), 0), Life: 0.5, MaxLife: 0.5 });
    }
  }
  UpdateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.Life -= Time.deltaTime;
      if (p.Life <= 0) { Destroy(p.Sr.gameObject); this.particles.splice(i, 1); continue; }
      p.V.y -= 7 * Time.deltaTime;
      p.Sr.transform.position = p.Sr.transform.position.add(p.V.mul(Time.deltaTime));
      const c = p.Sr.color; p.Sr.color = new Color(c.r, c.g, c.b, p.Life / p.MaxLife);
    }
  }
  UpdateAmbient() {
    const t = Time.time, show = this.mode !== Mode.Title && this.mode !== Mode.Starter;
    for (const f of this.flies) {
      f.Sr.enabled = show;
      if (f.Kind === 0) {
        const x = (Mathf.PerlinNoise(f.Seed, t * 0.25) - 0.5) * 6, y = (Mathf.PerlinNoise(f.Seed + 50, t * 0.25) - 0.5) * 4 + Math.sin(t * 6 + f.Seed) * 0.08;
        f.T.position = f.Home.add(new Vector3(x, y, 0));
        f.Sr.sprite = f.Frames[Math.trunc((t + f.Seed) * 8) % 2];
      } else {
        const travel = Mathf.Repeat(f.Seed * 7 + t * (f.Kind === 1 ? 1.2 : 0.8), World.H), y = f.Kind === 1 ? World.H - travel : travel;
        f.T.position = new Vector3(f.Home.x + Math.sin(t * 1.3 + f.Seed) * 0.6, y, 0);
      }
    }
  }

  // ---------------- camera / helpers ----------------
  FollowCamera() {
    if (!this.cam || !World.Cur) return;
    const target = this.player && this.player.gameObject.activeSelf ? this.player.position : new Vector3(World.StartX, World.StartY, 0);
    const halfH = this.cam.orthographicSize, halfW = halfH * this.cam.aspect;
    const x = World.W > halfW * 2 ? Mathf.Clamp(target.x, halfW, World.W - halfW) : World.W / 2;
    const y = World.H > halfH * 2 ? Mathf.Clamp(target.y, halfH, World.H - halfH) : World.H / 2;
    this.cam.transform.position = this.SnapPx(new Vector3(x, y, -10));
  }
  Toast(msg, secs = 3.5) { this.toast = msg; this.toastUntil = Time.time + secs; }

  // ---------------- dialogue ----------------
  ShowDialog(speaker, lines, done) {
    this.dialog = (lines || []).filter((l) => !!l);
    this.dialogSpeaker = speaker; this.dialogDone = done; this.mode = Mode.Dialog;
    this.dialogLine = this.dialog.length ? this.dialog.shift() : "";
  }
  NextDialog() {
    if (this.dialog.length) { this.dialogLine = this.dialog.shift(); return; }
    this.mode = Mode.World;
    const done = this.dialogDone; this.dialogDone = null;
    if (done) done();
  }

  // ---------------- game start / save ----------------
  NewGame() {
    this.save = Object.assign(new SaveData(), { version: 3, mapId: World.StartMap, x: World.StartX, y: World.StartY, coins: 3000, healMap: World.StartMap, healX: World.StartX, healY: World.StartY, mapVersion: World.MapVersion });
    this.save.AddItem("potion", 5);
    this.save.trainerId = Random.Range(10000, 99999);
    this.nameInput = ""; this.nameGender = 0; this.BuildPlayerSprites(0); this.StartIntro();
  }
  // The player's look: a boy (red cap, blue top) or a girl (white hat, red top, long hair)
  BuildPlayerSprites(gender) {
    for (let f = 0; f < 3; f++)   // [facing * 5 + frame]: 0 stand, 1-2 walk, 3-4 run
      for (let fr = 0; fr < 5; fr++)
        this.playerSprites[f * 5 + fr] = SpriteFactory.ToSprite(gender === 1
          ? SpriteFactory.Person(f, fr, Dex.Hex("#F5F5F5"), Dex.Hex("#E53935"), Dex.Hex("#4E342E"), true, true)
          : SpriteFactory.Person(f, fr, Dex.Hex("#D83A3A"), Dex.Hex("#3A6FD8"), Dex.Hex("#5A3A1A"), true), new Vector2(0.5, 8 / SpriteFactory.PersonH));
    if (this.playerSr) this.SetPlayerSprite(0);
  }
  ConfirmName() {
    let n = (this.nameInput || "").trim();
    if (!n.length) n = "Alex";
    if (n.length > 12) n = n.substring(0, 12);
    this.save.playerName = n;
    this.save.playerGender = this.nameGender | 0;
    this.EnterWorld();
    this.ShowDialog("", ["Welcome to the world of MonCubs, " + n + "!", "Dr. Hazel is waiting for you at her MonCub Lab. It's the building with the green roof, just up the path.", "She'll let you choose your very first MonCub!"], null);
  }
  OpenStarterChoice() { if (this.save.party.length > 0) { this.ShowDialog("", ["The table is empty now. Your MonCub's orb came from here!"], null); return; } this.mode = Mode.Starter; }
  ChooseStarter(id) {
    this.save.party.push(Creature.Create(id, 5));
    this.save.starter = id;
    this.save.MarkCaught(id);
    this.save.AddItem("catch_orb", 10);
    this.mode = Mode.World;
    this.ShowDialog("Dr. Hazel", ["So you chose " + Dex.Species[id].Name + "! A wonderful choice. I can tell you two will be great partners.", "Take these 10 Catch Orbs, too. Use them to catch wild MonCubs out on the routes.",
      "Wild MonCubs live in tall grass and in water. Press M for your MonDex, P for your team and B for your Satchel.", "Beat the 8 Gym Leaders across the land and you can challenge the MonCub League. Good luck!"], null);
    this.Save();
  }
  Continue() { if (!this.Load()) { this.Toast("Couldn't read the save, starting fresh."); this.NewGame(); return; } this.EnterWorld(); this.Toast("Welcome back!"); }
  EnterWorld() {
    this.BuildPlayerSprites(this.save.playerGender | 0);
    this.player.gameObject.SetActive(true);
    this.LoadMap(this.save.mapId, new Vector2Int(this.save.x, this.save.y), Mathf.Clamp(this.save.facing, 0, 3));
    for (const n of this.npcs) n.T.gameObject.SetActive(true);
    this.mode = Mode.World;
  }
  Save() {
    if (!this.save || this.save.party.length === 0) return;
    this.save.x = this.pos.x; this.save.y = this.pos.y; this.save.facing = this.facing;
    if (World.Cur) this.save.mapId = World.Cur.id;
    try { PlayerPrefs.SetString(WebSaveKey, JSON.stringify(this.save)); this.hasSave = true; } catch (e) { Debug.LogWarning("Save failed: " + e.message); }
  }
  ReadContinueInfo() {
    this.continueInfo = "";
    if (!this.hasSave) return;
    try {
      const peek = SaveData.fromJson(PlayerPrefs.GetString(WebSaveKey, ""));
      const m = peek.mapId && World.Maps.get(peek.mapId);
      const where = m ? m.name : "Pebble Town", who = peek.playerName ? peek.playerName + "  ·  " : "";
      this.continueInfo = who + where + "  ·  Badges " + (peek.badges || []).length + "  ·  MonDex " + (peek.caughtIds || []).length + "  ·  " + peek.PlayTimeText();
    } catch (e) { this.continueInfo = ""; }
  }
  Load() {
    try { this.save = SaveData.fromJson(PlayerPrefs.GetString(WebSaveKey, "")); this.save.FixUp(); return this.save.party.length > 0; }
    catch (e) { Debug.LogWarning("Load failed: " + e.message); return false; }
  }
  SaveExists() { return PlayerPrefs.HasKey(WebSaveKey); }

}
