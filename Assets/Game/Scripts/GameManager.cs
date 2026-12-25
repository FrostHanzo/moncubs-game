using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;
using Random = UnityEngine.Random;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // MonCubs game loop. Split into files:
    //   GameManager.cs         - start-up, maps, travel, people, dialogue, saving
    //   GameManager.Battle.cs  - wild/trainer/Gym battles, catching, items in battle, evolving
    //   GameManager.UI.cs      - every on-screen menu (title, HUD, battle, team, MonDex, Satchel, Mart)
    // It builds itself when you press Play in SampleScene.
    // ---------------------------------------------------------------
    public partial class GameManager : MonoBehaviour
    {
        // ======================= Boot =======================
        static bool booted;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        static void ResetStatics() { booted = false; }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (booted) return;
            if (SceneManager.GetActiveScene().name != "SampleScene") return;
            booted = true;
            new GameObject("MonCubsGame").AddComponent<GameManager>();
        }

        const float EncounterChance = 0.12f;   // per step in tall grass

        enum Mode { Opening, Title, Intro, Nickname, Ending, Summary, PC, Name, Starter, World, Dialog, Cutscene, Battle, Party, Dex, Bag, Shop, Menu, Map }

        Mode mode = Mode.Title;
        SaveData save;
        string savePath;
        bool hasSave, confirmNew;
        string continueInfo = "";      // shown under Continue on the title screen
        string nameInput = "";
        int nameGender;          // 0 boy, 1 girl (chosen on the name screen)

        Camera cam;
        SpriteRenderer mapSr;
        Sprite[] mapFrames;
        Texture2D[] mapTextures;
        float mapAnimT;
        int mapFrame;
        float fade;                   // 0 clear .. 1 black (map changes)

        // player
        Transform player;
        SpriteRenderer playerSr, grassOverSr;
        Sprite[] playerSprites;       // [facing(0 down,1 up,2 side) * 3 + frame]
        Sprite[] grassOverSprites;
        Vector2Int pos, prevPos;
        bool moving;
        Vector3 moveFrom, moveTo;
        float moveT;
        int facing, steps;

        // people on the current map
        class NpcRt
        {
            public NpcData D;
            public Transform T;
            public SpriteRenderer Sr;
            public Sprite[] Sprites;
            public Vector2Int Pos;
            public int Facing;
            public float IdleT;
        }
        readonly List<NpcRt> npcs = new List<NpcRt>();
        SpriteRenderer exclaimSr, boardSr, bobberSr;
        Sprite itemBallSprite;

        // ambient effects
        class Particle { public SpriteRenderer Sr; public Vector3 V; public float Life, MaxLife; }
        readonly List<Particle> particles = new List<Particle>();
        Sprite[] leafSprites;
        Sprite snowSprite, emberSprite;
        class Fly { public Transform T; public SpriteRenderer Sr; public Sprite[] Frames; public float Seed; public Vector3 Home; public int Kind; }
        readonly List<Fly> flies = new List<Fly>();

        // dialogue
        readonly Queue<string> dialog = new Queue<string>();
        string dialogSpeaker = "", dialogLine = "";
        Action dialogDone;

        string toast;
        float toastUntil;
        string banner;
        float bannerUntil;

        Texture2D white, orbTex;
        readonly Dictionary<int, Texture2D> frontTex = new Dictionary<int, Texture2D>();
        readonly Dictionary<int, Texture2D> backTex = new Dictionary<int, Texture2D>();

        readonly Dictionary<string, Texture2D> orbTexById = new Dictionary<string, Texture2D>();

        public Texture2D OrbTex(string itemId)
        {
            Texture2D t;
            if (orbTexById.TryGetValue(itemId ?? "", out t)) return t;
            var it = Items.Get(itemId);
            t = it != null && it.Kind == ItemKind.Orb ? SpriteFactory.Orb(Dex.Hex(it.Main), Dex.Hex(it.Light), it.Style) : orbTex;
            orbTexById[itemId ?? ""] = t;
            return t;
        }

        public Texture2D Front(int id)
        {
            Texture2D t;
            if (!frontTex.TryGetValue(id, out t)) { t = SpriteFactory.Creature(Dex.Species[id], false); frontTex[id] = t; }
            return t;
        }

        public Texture2D Back(int id)
        {
            Texture2D t;
            if (!backTex.TryGetValue(id, out t)) { t = SpriteFactory.Creature(Dex.Species[id], true); backTex[id] = t; }
            return t;
        }

        // Shiny MonCubs use the same art with a different colour scheme.
        readonly Dictionary<int, Texture2D> shinyFront = new Dictionary<int, Texture2D>();
        readonly Dictionary<int, Texture2D> shinyBack = new Dictionary<int, Texture2D>();
        public Texture2D Front(int id, bool shiny)
        {
            if (!shiny) return Front(id);
            Texture2D t;
            if (!shinyFront.TryGetValue(id, out t)) { t = SpriteFactory.Shiny(Front(id), id); shinyFront[id] = t; }
            return t;
        }
        public Texture2D Back(int id, bool shiny)
        {
            if (!shiny) return Back(id);
            Texture2D t;
            if (!shinyBack.TryGetValue(id, out t)) { t = SpriteFactory.Shiny(Back(id), id); shinyBack[id] = t; }
            return t;
        }
        public Texture2D Front(Creature c) { return Front(c.speciesId, c.shiny); }
        public Texture2D Back(Creature c) { return Back(c.speciesId, c.shiny); }

        int BadgeCount { get { return save == null ? 0 : save.badges.Count; } }

        // ======================= Setup =======================
        void Start()
        {
            savePath = Path.Combine(Application.persistentDataPath, "critter_save.json");
            MoveOldSave();
            hasSave = SaveExists();
            World.Load();
            ReadContinueInfo();

            white = SpriteFactory.Solid(Color.white);
            orbTex = SpriteFactory.Orb();
            itemBallSprite = SpriteFactory.ToSprite(SpriteFactory.ItemBall(), new Vector2(0.5f, 0.5f));
            snowSprite = SpriteFactory.ToSprite(SpriteFactory.Dot(Color.white, 2), new Vector2(0.5f, 0.5f));
            emberSprite = SpriteFactory.ToSprite(SpriteFactory.Dot(new Color(1f, 0.55f, 0.15f), 2), new Vector2(0.5f, 0.5f));

            var mapGo = new GameObject("Map");
            mapSr = mapGo.AddComponent<SpriteRenderer>();
            mapSr.sortingOrder = -10;

            BuildPlayerSprites(0);
            var pGo = new GameObject("Player");
            playerSr = pGo.AddComponent<SpriteRenderer>();
            playerSr.sortingOrder = 10;
            player = pGo.transform;
            pGo.SetActive(false);

            grassOverSprites = new Sprite[4];
            string[] blades = { "#2C6B20", "#1E4420", "#5D6E26", "#2F6B3A" };
            for (int i = 0; i < 4; i++) grassOverSprites[i] = SpriteFactory.ToSprite(GrassOver(Dex.Hex(blades[i])), new Vector2(0.5f, 0f));
            var gGo = new GameObject("GrassOver");
            grassOverSr = gGo.AddComponent<SpriteRenderer>();
            grassOverSr.sortingOrder = 11;
            gGo.transform.SetParent(player, false);
            gGo.transform.localPosition = new Vector3(0, -0.5f, 0);
            gGo.SetActive(false);

            leafSprites = new[]
            {
                SpriteFactory.ToSprite(SpriteFactory.Leaf(Dex.Hex("#7CCF55")), new Vector2(0.5f, 0.5f)),
                SpriteFactory.ToSprite(SpriteFactory.Leaf(Dex.Hex("#3F8A2E")), new Vector2(0.5f, 0.5f)),
            };

            var bGo = new GameObject("Surfboard");
            boardSr = bGo.AddComponent<SpriteRenderer>();
            boardSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Surfboard(), new Vector2(0.5f, 0.5f));
            boardSr.sortingOrder = 9;
            bGo.transform.SetParent(player, false);
            bGo.transform.localPosition = new Vector3(0, -0.2f, 0);
            bGo.SetActive(false);

            var boGo = new GameObject("Bobber");
            bobberSr = boGo.AddComponent<SpriteRenderer>();
            bobberSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Bobber(), new Vector2(0.5f, 0.5f));
            bobberSr.sortingOrder = OverlayOrder;
            boGo.SetActive(false);

            var exGo = new GameObject("Exclaim");
            exclaimSr = exGo.AddComponent<SpriteRenderer>();
            exclaimSr.sprite = SpriteFactory.ToSprite(SpriteFactory.Exclaim(), new Vector2(0.5f, 0f));
            exclaimSr.sortingOrder = OverlayOrder + 10;
            exGo.SetActive(false);

            cam = Camera.main;
            if (cam == null)
            {
                var cGo = new GameObject("Main Camera");
                cam = cGo.AddComponent<Camera>();
                cGo.tag = "MainCamera";
            }
            cam.orthographic = true;
            cam.orthographicSize = 5.5f;
            cam.backgroundColor = Color.black;
            SetupAudio();

            // show Pebble Town behind the title screen
            BuildMapVisuals(World.StartMap);
            cam.transform.position = new Vector3(World.StartX, World.StartY, -10f);
            StartOpening();   // the Gen 4-style opening, then the title (GameManager.Opening.cs)
        }

        static Texture2D GrassOver(Color c)
        {
            var t = new Texture2D(16, 7, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
            var px = new Color32[16 * 7];
            for (int x = 0; x < 16; x += 2)
                for (int y = 0; y < 5 + (x / 2) % 3; y++)
                    if (y < 7) px[y * 16 + x] = c;
            t.SetPixels32(px);
            t.Apply();
            return t;
        }

        // ======================= Maps =======================
        void BuildMapVisuals(string mapId)
        {
            World.Cur = World.Maps[mapId];
            FieldReset();
            if (mapTextures != null) foreach (var t in mapTextures) Destroy(t);
            mapTextures = new Texture2D[SpriteFactory.MapFrames];
            mapFrames = new Sprite[SpriteFactory.MapFrames];
            for (int f = 0; f < mapFrames.Length; f++)
            {
                mapTextures[f] = SpriteFactory.BuildMap(World.Rows, f, World.Cur.theme);
                mapFrames[f] = SpriteFactory.ToSprite(mapTextures[f], Vector2.zero);
            }
            mapFrame = 0;
            mapSr.sprite = mapFrames[0];
            SpawnNpcs();
            SpawnAmbient();
        }

        void LoadMap(string mapId, Vector2Int at, int face)
        {
            BuildMapVisuals(mapId);
            save.mapId = mapId;
            pos = at;
            if (!CanStand(pos)) pos = FindNearbyFree(pos);
            facing = face;
            moving = false;
            player.position = TileCenter(pos);
            SetPlayerSprite(0);
            save.surfing = World.TileAt(pos.x, pos.y) == '~' && CanSurf();
            UpdateBoard();
            UpdateGrassOver();
            MarkVisited();
            FollowCamera();
            PlaceFollower();
            banner = World.Cur.name;
            bannerUntil = Time.time + 2.2f;
        }

        Vector2Int FindNearbyFree(Vector2Int p)
        {
            for (int r = 1; r < 6; r++)
                for (int dx = -r; dx <= r; dx++)
                    for (int dy = -r; dy <= r; dy++)
                    {
                        var q = new Vector2Int(p.x + dx, p.y + dy);
                        if (CanStand(q)) return q;
                    }
            return new Vector2Int(World.StartX, World.StartY);
        }

        IEnumerator Travel(string mapId, Vector2Int at, int face)
        {
            mode = Mode.Cutscene;
            while (fade < 1f) { fade = Mathf.MoveTowards(fade, 1f, Time.deltaTime * 5f); yield return null; }
            LoadMap(mapId, at, face);
            Save();
            StartCoroutine(LeftDoor());
            while (fade > 0f) { fade = Mathf.MoveTowards(fade, 0f, Time.deltaTime * 5f); yield return null; }
            mode = Mode.World;
        }

        bool NpcActive(NpcData d)
        {
            if (save == null) return true;
            if (d.kind == "pickup" && save.defeated.Contains(d.id)) return false;
            if (d.kind == "gate" && BadgeCount >= d.needBadges) return false;
            // story conditions
            if (!string.IsNullOrEmpty(d.needFlag) && !save.HasFlag(d.needFlag)) return false;
            if (!string.IsNullOrEmpty(d.hideFlag) && save.HasFlag(d.hideFlag)) return false;
            if (BadgeCount < d.showBadges) return false;
            if (!TimeOk(d)) return false;   // some legendaries only by day or at night
            if (!FieldNpcActive(d)) return false;   // cleared trees and rocks, switch gates
            return true;
        }

        // ---- story flags ----
        bool storyChanged;   // a flag changed: refresh who's on the map at the next calm moment

        void SetFlag(string f)
        {
            if (string.IsNullOrEmpty(f) || save.flags.Contains(f)) return;
            save.flags.Add(f);
            storyChanged = true;
            Save();
        }

        void RefreshStory()
        {
            if (!storyChanged) return;
            storyChanged = false;
            SpawnNpcs();
        }

        NpcData legendFight;     // the legendary being battled (its setFlag is set when you win or catch it)
        bool caughtThisBattle;

        void StartLegendBattle(NpcRt n)
        {
            if (n.D.team == null || n.D.team.Length == 0) return;
            enemyTeam.Clear();
            enemyTeam.Add(Creature.Create(n.D.team[0].id, n.D.team[0].level));
            enemyIdx = 0;
            trainer = null;
            legendFight = n.D;
            BeginBattle();
            encounterMethod = "legend";
            StartCoroutine(Intro(Enemy.Name + " appeared!"));
        }

        void SpawnNpcs()
        {
            foreach (var n in npcs) Destroy(n.T.gameObject);
            npcs.Clear();
            foreach (var d in World.Npcs)
            {
                if (!NpcActive(d)) continue;
                var rt = new NpcRt { D = d, Pos = NpcStart(d), Facing = d.facing, IdleT = Random.Range(2f, 6f) };
                var go = new GameObject("NPC " + d.name);
                rt.Sr = go.AddComponent<SpriteRenderer>();
                rt.Sr.sortingOrder = 9;
                rt.T = go.transform;
                rt.T.position = TileCenter(rt.Pos);
                if (d.kind == "pickup")
                {
                    rt.Sr.sprite = itemBallSprite;
                    rt.Sprites = null;
                }
                else if (d.kind == "soil")
                {
                    rt.Sr.sprite = SoilSprite(d.id);   // soft soil, maybe with a berry growing
                    rt.Sprites = null;
                }
                else if (IsFieldKind(d.kind))
                {
                    rt.Sr.sprite = FieldSprite(d.kind);   // a small tree, cracked rock, boulder or gate
                    rt.Sprites = null;
                }
                else if (d.kind == "seal")
                {
                    // the League's sealed stairs: invisible, but in the way until you win
                    rt.Sr.sprite = null;
                    rt.Sprites = null;
                }
                else if (d.kind == "legend" && d.team != null && d.team.Length > 0)
                {
                    // a legendary MonCub waiting on the map, drawn big
                    rt.Sr.sprite = SpriteFactory.ToSprite(Front(d.team[0].id), new Vector2(0.5f, 0.12f));
                    rt.T.localScale = Vector3.one * 0.75f;
                    rt.Sprites = null;
                }
                else
                {
                    bool hasCap = !string.IsNullOrEmpty(d.cap);
                    Color cap = hasCap ? Dex.Hex(d.cap) : Color.white;
                    rt.Sprites = new Sprite[9];
                    for (int f = 0; f < 3; f++)
                        for (int fr = 0; fr < 3; fr++)
                            rt.Sprites[f * 3 + fr] = SpriteFactory.ToSprite(
                                SpriteFactory.Person(f, fr, cap, Dex.Hex(d.shirt), Dex.Hex(d.hair), hasCap), new Vector2(0.5f, 8f / SpriteFactory.PersonH));
                    SetNpcSprite(rt, 0);
                }
                go.SetActive(player != null && player.gameObject.activeSelf);
                npcs.Add(rt);
            }
        }

        void SetNpcSprite(NpcRt n, int frame)
        {
            if (n.Sprites == null) return;
            int f = n.Facing == 3 ? 2 : n.Facing;
            n.Sr.sprite = n.Sprites[f * 3 + frame];
            n.Sr.flipX = n.Facing == 3;
        }

        void SpawnAmbient()
        {
            foreach (var f in flies) Destroy(f.T.gameObject);
            flies.Clear();
            var th = World.Cur.theme;
            if (World.Cur.kind != "outdoor") return;
            int kind = th == "snow" ? 1 : th == "volcanic" ? 2 : (th == "beach" || th == "city") ? -1 : 0;
            if (kind < 0) return;
            string[] cols = { "#FFFFFF", "#FFEB3B", "#F48FB1", "#81D4FA", "#FFB74D" };
            int count = kind == 0 ? 10 : 40;
            for (int i = 0; i < count; i++)
            {
                var home = new Vector2Int(Random.Range(1, World.W - 1), Random.Range(1, World.H - 1));
                var fl = new Fly { Seed = Random.Range(0f, 100f), Home = TileCenter(home), Kind = kind };
                if (kind == 0)
                {
                    var c = Dex.Hex(cols[i % cols.Length]);
                    fl.Frames = new[]
                    {
                        SpriteFactory.ToSprite(SpriteFactory.Butterfly(c, 0), new Vector2(0.5f, 0.5f)),
                        SpriteFactory.ToSprite(SpriteFactory.Butterfly(c, 1), new Vector2(0.5f, 0.5f)),
                    };
                }
                else fl.Frames = new[] { kind == 1 ? snowSprite : emberSprite };
                var go = new GameObject(kind == 0 ? "Butterfly" : kind == 1 ? "Snowflake" : "Ember");
                fl.Sr = go.AddComponent<SpriteRenderer>();
                fl.Sr.sortingOrder = OverlayOrder;
                fl.Sr.sprite = fl.Frames[0];
                fl.T = go.transform;
                fl.T.position = fl.Home;
                flies.Add(fl);
            }
        }

        // ======================= Update =======================
        void Update()
        {
            GameKeys.Context = mode == Mode.World ? GameKeys.Ctx.World : mode == Mode.Dialog ? GameKeys.Ctx.Dialog : GameKeys.Ctx.Other;
            var kb = GameKeys.current;

            mapAnimT += Time.deltaTime;
            if (mapFrames != null && mapAnimT > 0.4f) { mapAnimT = 0; mapFrame = (mapFrame + 1) % mapFrames.Length; mapSr.sprite = mapFrames[mapFrame]; }

            if (save != null && mode != Mode.Title && mode != Mode.Name && mode != Mode.Intro) save.playSeconds += Time.deltaTime;
            TrackDirections(kb);
            if (kb != null && kb.f3Key.wasPressedThisFrame) showMoveDebug = !showMoveDebug;
            if (kb != null && kb.f4Key.wasPressedThisFrame && mode == Mode.World) { forceShiny = true; Toast("Testing: the next wild MonCub will be shiny!"); }
            if (kb != null && kb.f6Key.wasPressedThisFrame && mode == Mode.World) CycleTimeForTesting();
            UpdateMusic();
            if (save != null) UpdateFollower();
            if (save != null && player != null) UpdateDrawOrder();

            switch (mode)
            {
                case Mode.World: UpdateWorld(kb); break;
                case Mode.Intro: UpdateIntro(kb); break;
                case Mode.Opening: UpdateOpening(kb); break;
                case Mode.Ending: UpdateEnding(kb); break;
                case Mode.Summary: UpdateSummary(kb); break;
                case Mode.PC: UpdatePC(kb); break;
                case Mode.Title: UpdateTitle(kb); break;
                case Mode.Dialog: UpdateDialog(kb); break;
                case Mode.Party:
                    if (kb != null && (kb.pKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame)) CloseSub();
                    break;
                case Mode.Dex: UpdateDex(kb); break;
                case Mode.Map: UpdateMap(kb); break;
                case Mode.Bag: if (kb != null && (kb.bKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame)) CloseBag(); break;
                case Mode.Menu: UpdateMenu(kb); break;
                case Mode.Shop: if (kb != null && kb.escapeKey.wasPressedThisFrame) mode = Mode.World; break;
                case Mode.Battle: UpdateBattle(); break;
            }

            if (mode != Mode.Battle) UpdateNpcIdle();
            UpdateFootprints();
            UpdateParticles();
            UpdateAmbient();
            FollowCamera();
        }

        // ---- movement, tuned to feel like Gen 5 (Black/White) ----
        // Steps chain together with no pause while a direction is held; tapping a new direction
        // turns on the spot; walking into something plays a walk-in-place bump; everything is
        // snapped to the 16-pixel grid so the art never shimmers.
        const float WalkSpeed = 4f, RunSpeed = 8f, SurfSpeed = 5.5f;   // tiles per second
        const float TurnDelay = 0.066f;                                 // about 4 frames, like Gen 5: hold this long after turning before you walk
        float turnLock, bumpT;
        bool showMoveDebug;   // F3: shows what the game thinks you're pressing

        // People and MonCubs lower on the screen are drawn in front (heads overlap the tile above).
        const int OverlayOrder = 5000;
        static int DepthOrder(float y) { return 1000 - Mathf.RoundToInt(y * 4f); }

        void UpdateDrawOrder()
        {
            int p = DepthOrder(player.position.y);
            playerSr.sortingOrder = p;
            grassOverSr.sortingOrder = p + 1;
            boardSr.sortingOrder = p - 1;
            foreach (var n in npcs) n.Sr.sortingOrder = DepthOrder(n.T.position.y);
            if (followSr != null) followSr.sortingOrder = DepthOrder(followT.position.y - 0.05f);
        }

        // Snap to whole screen pixels: movement stays smooth (no 1px-then-2px judder) and the art doesn't shimmer.
        Vector3 SnapPx(Vector3 v)
        {
            float u = cam != null && cam.orthographicSize > 0f ? Screen.height / (cam.orthographicSize * 2f) : SpriteFactory.Tile;
            if (u <= 0f) return v;
            return new Vector3(Mathf.Round(v.x * u) / u, Mathf.Round(v.y * u) / u, v.z);
        }

        // Direction keys are tracked in the order you pressed them, and the newest one wins
        // (so holding Left and pressing Right goes right straight away, like the real games).
        static readonly Vector2Int[] Dirs = { Vector2Int.up, Vector2Int.down, Vector2Int.left, Vector2Int.right };
        readonly List<Vector2Int> heldOrder = new List<Vector2Int>();
        Vector2Int tapDuringStep;   // a direction tapped (and let go) in the middle of a step

        static bool DirHeld(GameKeys kb, int i)
        {
            switch (i)
            {
                case 0: return kb.upArrowKey.isPressed || kb.wKey.isPressed;
                case 1: return kb.downArrowKey.isPressed || kb.sKey.isPressed;
                case 2: return kb.leftArrowKey.isPressed || kb.aKey.isPressed;
                default: return kb.rightArrowKey.isPressed || kb.dKey.isPressed;
            }
        }

        static bool DirPressed(GameKeys kb, int i)
        {
            switch (i)
            {
                case 0: return kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame;
                case 1: return kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame;
                case 2: return kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame;
                default: return kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame;
            }
        }

        // Called every frame, in every mode, so the order is always right.
        void TrackDirections(GameKeys kb)
        {
            // If the window isn't focused we can't hear keys being let go (a Windows Sticky/Filter Keys
            // pop-up, alt-tab, or clicking out of Unity's Game view), so forget anything "held".
            if (kb == null || !Application.isFocused) { heldOrder.Clear(); tapDuringStep = Vector2Int.zero; return; }
            for (int i = 0; i < 4; i++)
            {
                if (DirPressed(kb, i))
                {
                    heldOrder.Remove(Dirs[i]);
                    heldOrder.Add(Dirs[i]);
                    if (moving) tapDuringStep = Dirs[i];
                }
                else if (!DirHeld(kb, i)) heldOrder.Remove(Dirs[i]);
            }
        }

        Vector2Int HeldDir(GameKeys kb)
        {
            // double-check against the keyboard right now, so a missed key-up can never keep you walking
            for (int i = heldOrder.Count - 1; i >= 0; i--)
                if (kb == null || !DirHeld(kb, System.Array.IndexOf(Dirs, heldOrder[i]))) heldOrder.RemoveAt(i);
            return heldOrder.Count > 0 ? heldOrder[heldOrder.Count - 1] : Vector2Int.zero;
        }

        void OnApplicationFocus(bool focused)
        {
            if (!focused) { heldOrder.Clear(); tapDuringStep = Vector2Int.zero; }
        }

        bool Running(GameKeys kb) { return (kb.leftShiftKey.isPressed || kb.rightShiftKey.isPressed) && !save.surfing && !save.biking && !sliding; }

        void UpdateWorld(GameKeys kb)
        {
            if (kb == null) return;

            if (moving)
            {
                // The newest key always wins, even mid-step: pressing the opposite way turns you
                // around on the spot and walks you straight back (no waiting for the tile to finish).
                var newest = HeldDir(kb);
                if (!hopping && !sliding && newest != Vector2Int.zero && newest == prevPos - pos) ReverseStep();

                float speed = sliding ? RunSpeed : save.surfing ? SurfSpeed : save.biking ? BikeSpeed : Running(kb) ? RunSpeed : WalkSpeed;
                if (hopping) speed = WalkSpeed * 0.75f;   // a hop over a ledge covers two tiles in one smooth arc
                moveT += Time.deltaTime * speed;
                if (moveT < 1f)
                {
                    player.position = SnapPx(Vector3.Lerp(moveFrom, moveTo, moveT) + (hopping ? Vector3.up * Mathf.Sin(moveT * Mathf.PI) * 0.6f : Vector3.zero));
                    // Gen 5 rhythm: the first half of each tile is a step (the body dips a pixel), the second half
                    // standing tall, feet alternating every tile, so you bob along instead of sliding. Running uses
                    // its own wide strides with the head leaning forward, then rolls through the walking step.
                    int step = steps % 2 == 0 ? 1 : 2;
                    SetPlayerSprite(sliding || save.biking ? 0 : Running(kb) && !hopping ? (moveT < 0.6f ? step + 2 : step) : (moveT < 0.5f ? step : 0));
                    return;
                }
                float carry = moveT - 1f;
                moving = false;
                if (hopping) { hopping = false; carry = 0f; }
                player.position = moveTo;
                OnArrive();
                if (mode != Mode.World || moving) return;          // a battle, warp or talk started
                // still holding a direction? keep walking (turning corners without stopping, like Gen 5)
                var keep = HeldDir(kb);
                var tapped = tapDuringStep;
                tapDuringStep = Vector2Int.zero;
                if (keep != Vector2Int.zero && TryStep(keep, carry)) return;
                if (keep == Vector2Int.zero)
                {
                    // a quick tap mid-step isn't lost: it's your next step
                    if (tapped != Vector2Int.zero && TryStep(tapped, carry)) return;
                    if (tapped != Vector2Int.zero) facing = DirToFacing(tapped);
                    SetPlayerSprite(0);
                    turnLock = 0f;
                }
                return;
            }

            if (kb.escapeKey.wasPressedThisFrame || kb.tabKey.wasPressedThisFrame) { OpenMenu(); return; }
            if (kb.pKey.wasPressedThisFrame) { fromMenu = false; mode = Mode.Party; return; }
            if (kb.mKey.wasPressedThisFrame) { fromMenu = false; OpenDex(); return; }
            if (kb.nKey.wasPressedThisFrame) { OpenMap(false); return; }
            if (kb.bKey.wasPressedThisFrame) { fromMenu = false; OpenBag(false); return; }
            if (kb.fKey.wasPressedThisFrame) { TryFish(null); return; }
            if (kb.rKey.wasPressedThisFrame) { ToggleBike(); return; }
            if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) { Interact(); return; }

            var dir = HeldDir(kb);
            if (dir == Vector2Int.zero) { turnLock = 0f; if (bumpT > 0f) { bumpT = 0f; SetPlayerSprite(0); } return; }

            if (DirToFacing(dir) != facing)
            {
                // a quick tap just turns you to face that way
                facing = DirToFacing(dir);
                SetPlayerSprite(0);
                turnLock = TurnDelay;
                bumpT = 0f;
                return;
            }
            if (turnLock > 0f) { turnLock -= Time.deltaTime; return; }
            TryStep(dir, 0f);
        }

        // Turn around mid-step: go back to the tile you just left, from exactly where you are now.
        void ReverseStep()
        {
            var t = moveFrom; moveFrom = moveTo; moveTo = t;
            var back = prevPos; prevPos = pos; pos = back;
            moveT = 1f - moveT;
            facing = DirToFacing(pos - prevPos);
            tapDuringStep = Vector2Int.zero;
            steps++;   // swap feet
            if (save.surfing != (World.TileAt(pos.x, pos.y) == '~')) { save.surfing = World.TileAt(pos.x, pos.y) == '~'; UpdateBoard(); }
            FollowerReverse();
            UpdateGrassOver();
        }

        // Starts a step in that direction. Returns false (and plays the bump) if the way is blocked.
        bool hopping;   // jumping down a ledge

        bool TryStep(Vector2Int dir, float carry)
        {
            facing = DirToFacing(dir);
            var target = pos + dir;
            // ledges: hop down over them (they can't be climbed from below)
            if (World.TileAt(target.x, target.y) == '_' && dir == Vector2Int.down)
            {
                var land = target + dir;
                if (CanStand(land) && World.TileAt(land.x, land.y) != '~')
                {
                    bumpT = 0f;
                    moveFrom = TileCenter(pos); moveTo = TileCenter(land);
                    prevPos = pos; pos = land;
                    moveT = 0f; moving = true; hopping = true;
                    FollowerStep(prevPos);
                    steps++;
                    UpdateGrassOver();
                    Sfx("drop");
                    return true;
                }
            }
            if (!CanStand(target) && TryPushBoulder(target, dir)) { }   // Strength: the boulder rolls on a tile
            if (!CanStand(target))
            {
                // walk in place against walls and people
                bumpT += Time.deltaTime;
                int ph = Mathf.FloorToInt(bumpT * 4f) % 4;
                SetPlayerSprite(ph == 0 ? 1 : ph == 2 ? 2 : 0);
                player.position = TileCenter(pos);
                return false;
            }
            bumpT = 0f;
            bool water = World.TileAt(target.x, target.y) == '~';
            if (water != save.surfing)
            {
                save.surfing = water;
                if (water && save.biking) { save.biking = false; UpdateBike(); }
                if (water) Toast("You hopped on your Surfboard!", 2f);
                UpdateBoard();
            }
            moveFrom = TileCenter(pos);
            moveTo = TileCenter(target);
            prevPos = pos;
            pos = target;
            moveT = Mathf.Min(carry, 0.5f);
            moving = true;
            FollowerStep(prevPos);
            steps++;
            UpdateGrassOver();
            player.position = SnapPx(Vector3.Lerp(moveFrom, moveTo, moveT));
            return true;
        }

        bool CanSurf() { return save != null && save.Count("surfboard") > 0 && !World.IsLava; }

        void UpdateBoard()
        {
            bool on = save != null && save.surfing;
            boardSr.gameObject.SetActive(on);
            if (on) grassOverSr.gameObject.SetActive(false);
        }

        // ======================= Fishing =======================
        static string RodMethod(string rod)
        {
            return rod == "expert_rod" ? "rod3" : rod == "better_rod" ? "rod2" : "rod1";
        }

        void TryFish(string rod)
        {
            if (rod == null)
            {
                if (save.Count("expert_rod") > 0) rod = "expert_rod";
                else if (save.Count("better_rod") > 0) rod = "better_rod";
                else if (save.Count("fishing_rod") > 0) rod = "fishing_rod";
            }
            if (rod == null) { Toast("You don't have a fishing rod yet. Old Fisher Ray in Pebble Town might help!"); return; }
            var front = pos + FacingToDir(facing);
            if (World.TileAt(front.x, front.y) != '~') { Toast("Face some water, then press F to fish."); return; }
            if (World.IsLava) { Toast("That's lava! Nothing could live in there."); return; }
            StartCoroutine(Fish(RodMethod(rod), front));
        }

        IEnumerator Fish(string method, Vector2Int at)
        {
            mode = Mode.Cutscene;
            bobberSr.gameObject.SetActive(true);
            var basePos = TileCenter(at);
            float wait = Random.Range(1.2f, 2.6f), t = 0f;
            while (t < wait)
            {
                t += Time.deltaTime;
                bobberSr.transform.position = basePos + new Vector3(0, Mathf.Sin(t * 3f) * 0.05f, 0);
                yield return null;
            }
            Zone z;
            bool bite = World.Cur.WaterZones.TryGetValue(method, out z) && Random.value < (method == "rod3" ? 0.8f : 0.7f);
            if (bite)
            {
                for (float j = 0; j < 0.5f; j += Time.deltaTime)
                {
                    bobberSr.transform.position = basePos + new Vector3(0, -0.15f + Mathf.Sin(j * 40f) * 0.08f, 0);
                    yield return null;
                }
            }
            bobberSr.gameObject.SetActive(false);
            mode = Mode.World;
            if (bite) ShowDialog("", new[] { "Oh! Something's biting!" }, () => { if (!TryWaterBattle(method)) Toast("It got away..."); });
            else ShowDialog("", new[] { "Not even a nibble..." }, null);
        }

        static int DirToFacing(Vector2Int d)
        {
            return d == Vector2Int.down ? 0 : d == Vector2Int.up ? 1 : d == Vector2Int.right ? 2 : 3;
        }

        static Vector2Int FacingToDir(int f)
        {
            return f == 0 ? Vector2Int.down : f == 1 ? Vector2Int.up : f == 2 ? Vector2Int.right : Vector2Int.left;
        }

        bool CanStand(Vector2Int p)
        {
            char c = World.TileAt(p.x, p.y);
            if (!World.Walkable(c) && !(c == '~' && CanSurf())) return false;
            foreach (var n in npcs) if (n.Pos == p) return false;
            return true;
        }

        void SetPlayerSprite(int frame)
        {
            int f = facing == 3 ? 2 : facing;
            playerSr.sprite = playerSprites[f * 5 + frame];
            playerSr.flipX = facing == 3;
            UpdateBike();
        }

        readonly Dictionary<string, Sprite> grassOverByTheme = new Dictionary<string, Sprite>();

        void UpdateGrassOver()
        {
            char c = World.TileAt(pos.x, pos.y);
            bool tall = SpriteFactory.IsTallGrass(c);
            grassOverSr.gameObject.SetActive(tall);
            if (!tall) return;
            string key = (World.Cur != null ? World.Cur.theme : "") + c;
            Sprite sp;
            if (!grassOverByTheme.TryGetValue(key, out sp))
            {
                sp = SpriteFactory.ToSprite(SpriteFactory.GrassOverlay(c, World.Cur != null ? World.Cur.theme : "meadow"), new Vector2(0.5f, 0f));
                grassOverByTheme[key] = sp;
            }
            grassOverSr.sprite = sp;
        }

        void OnArrive()
        {
            if (DaycareStep()) return;   // an Egg hatched
            char c = World.TileAt(pos.x, pos.y);
            if (SpriteFactory.IsTallGrass(c)) Rustle(TileCenter(pos));
            LeaveFootprint(prevPos, facing);   // sand and snow keep your steps for a moment

            // walking together makes your team fonder of you
            if (++save.friendSteps >= 128) { save.friendSteps = 0; foreach (var pm in save.party) pm.AddFriendship(1); }
            if (save.repelSteps > 0)
            {
                save.repelSteps--;
                if (save.repelSteps == 0) RepelWoreOff();
            }
            if (FieldArrive(c)) return;   // a warp pad, or sliding on along the ice

            var warp = World.WarpAt(pos.x, pos.y);
            if (warp != null && save.party.Count == 0 && warp.to.StartsWith("route"))
            {
                pos = prevPos;
                player.position = TileCenter(pos);
                facing = DirToFacing(-FacingToDir(facing));   // turn back around
                SetPlayerSprite(0);
                PlaceFollower();
                ShowDialog("Grandma Rose", new[] { "Wait, dear! It's dangerous to go out without a MonCub!",
                    "Go see Dr. Hazel at the MonCub Lab first. It's the green-roofed building in the north of town." }, null);
                return;
            }
            if (warp != null && SafariWarpCheck(warp)) return;   // the Safari Zone gate's doorways
            if (warp != null && warp.edge != 0)
            {
                // the edge of a town or route: walk straight on into the next area, like Gen 3-5
                LoadMap(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face);
                Save();
                return;
            }
            if (warp != null && World.Cur.kind == "outdoor" && IsDoorChar(c)) { StartCoroutine(EnterDoor(warp)); return; }   // the door opens and you step in
            if (warp != null) { StartCoroutine(Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face)); return; }

            if (c == 'H')
            {
                foreach (var p in save.party) p.Heal();
                save.healMap = World.Cur.id; save.healX = pos.x; save.healY = pos.y;
                Toast("Welcome to the Rest Center! Your team is fully healed.");
                Save();
                return;
            }
            if (c == 'm') { OpenShop("main", false); return; }   // only for a Mart without an inside
            if (CheckTrainerSight()) return;
            float rate = EncounterChance * (save.whistle == 1 ? 0.5f : save.whistle == 2 ? 1.5f : 1f);   // Black / White Whistle
            if ((SpriteFactory.IsTallGrass(c) || c == '%') && Random.value < rate && TryWildBattle(c)) return;   // tall grass, or anywhere on a cave floor
            if (save.surfing && c == '~' && Random.value < 0.08f && TryWaterBattle("surf")) return;
            if (steps % 20 == 0) Save();
        }

        void Interact()
        {
            var front = pos + FacingToDir(facing);
            foreach (var n in npcs)
            {
                if (n.Pos != front) continue;
                if (n.Sprites != null) { n.Facing = DirToFacing(pos - n.Pos); SetNpcSprite(n, 0); }
                TalkTo(n);
                return;
            }
            // talk across a counter (Rest Center front desk, Mart counter)
            char fc = World.TileAt(front.x, front.y);
            if (fc == 'v' || fc == 'K')
            {
                var beyond = front + FacingToDir(facing);
                foreach (var n in npcs)
                {
                    if (n.Pos != beyond) continue;
                    if (n.Sprites != null) { n.Facing = DirToFacing(pos - n.Pos); SetNpcSprite(n, 0); }
                    TalkTo(n);
                    return;
                }
            }
            if (TryTalkToFollower(front)) return;
            if (TryHiddenItem(front) || TryHiddenItem(pos)) return;   // something buried out of sight
            if (World.TileAt(front.x, front.y) == 'q') { OpenStarterChoice(); return; }
            if (World.TileAt(front.x, front.y) == 'p') { OpenPC(); return; }   // the Rest Center PC
            var sign = World.SignAt(front.x, front.y);
            if (sign != null) ShowDialog("", new[] { sign.text }, null);
        }

        void TalkTo(NpcRt n)
        {
            var d = n.D;
            if (FieldTalk(n)) return;
            switch (d.kind)
            {
                case "trainer":
                case "leader":
                case "champion":
                    if (save.defeated.Contains(d.id)) { if (!TryOfferRematch(n)) ShowDialog(d.name, new[] { d.after }, null); }
                    else if (PartnerOf(n) != null) ChallengeAsPair(n, PartnerOf(n));   // twins and pairs battle together
                    else ShowDialog(d.name, d.lines, () => StartTrainerBattle(n));
                    break;
                case "gift":
                    if (save.defeated.Contains(d.id)) ShowDialog(d.name, new[] { d.after }, null);
                    else if (BadgeCount < d.needBadges)
                        ShowDialog(d.name, new[] { "I've got something special for you, but you're not ready yet.",
                            "Come back once you've earned " + d.needBadges + " Gym badges!" }, null);
                    else
                    {
                        save.defeated.Add(d.id);
                        save.AddItem(d.item, d.count);
                        var lines = new List<string>(d.lines) { "You received " + d.count + " " + ItemName(d.item) + "!" };
                        Save();
                        ShowDialog(d.name, lines.ToArray(), null);
                    }
                    break;
                case "pickup":
                    save.defeated.Add(d.id);
                    save.AddItem(d.item, d.count);
                    npcs.Remove(n);
                    Destroy(n.T.gameObject);
                    Save();
                    ShowDialog("", new[] { "You found " + (d.count > 1 ? d.count + " " : "a ") + ItemName(d.item) + "!" }, null);
                    break;
                case "nurse":
                    TalkToNurse(n);
                    break;
                case "clerk":
                    TalkToClerk(n);
                    break;
                case "daycare": TalkToDaycareLady(n); break;
                case "daycareman": TalkToDaycareMan(n); break;
                case "tutor": TalkToTutor(n); break;
                case "healer":
                    foreach (var p in save.party) p.Heal();
                    Save();
                    ShowDialog(d.name, d.lines, null);
                    break;
                case "scientist":
                    if (save.party.Count == 0) ShowDialog(d.name, d.lines, null);
                    else if (d.name == "Dr. Hazel") ShowDialog(d.name, DexRating(d.name), null);   // like Professor Oak, she rates your MonDex
                    else ShowDialog(d.name, new[] { d.after }, null);
                    break;
                case "legend":
                    ShowDialog("", d.lines, () => StartLegendBattle(n));
                    break;
                default:
                    if (string.IsNullOrEmpty(d.setFlag)) { ShowDialog(d.name, d.lines, null); break; }
                    // story talkers set a flag when you've heard them out (and may leave right after)
                    ShowDialog(d.name, d.lines, () =>
                    {
                        SetFlag(d.setFlag);
                        RefreshStory();
                    });
                    break;
            }
        }

        static string ItemName(string id)
        {
            var it = Items.Get(id);
            return it != null ? it.Name : id;
        }

        bool CheckTrainerSight()
        {
            // everyone who can see you right now: two trainers at once team up for a Double Battle, like Gen 4-5
            var seen = new List<KeyValuePair<NpcRt, int>>();
            foreach (var n in npcs)
            {
                if (n.D.kind != "trainer" || save.defeated.Contains(n.D.id) || n.D.sight <= 0) continue;
                var dir = FacingToDir(n.Facing);
                for (int i = 1; i <= n.D.sight; i++)
                {
                    var t = n.Pos + dir * i;
                    if (t == pos) { seen.Add(new KeyValuePair<NpcRt, int>(n, i)); break; }
                    if (!World.Walkable(World.TileAt(t.x, t.y))) break;
                    bool blocked = false;
                    foreach (var o in npcs) if (o != n && o.Pos == t) blocked = true;
                    if (blocked) break;
                }
            }
            if (seen.Count == 0) return false;
            var a = seen[0];
            NpcRt b = PartnerOf(a.Key);
            int bd = 0;
            if (b == null && seen.Count > 1 && AbleCount() >= 2 && CanTeamUp(a.Key) && CanTeamUp(seen[1].Key)) { b = seen[1].Key; bd = seen[1].Value; }
            StartCoroutine(TrainerSpotted(a.Key, a.Value, b, bd));
            return true;
        }

        IEnumerator TrainerSpotted(NpcRt n, int dist, NpcRt partner = null, int partnerDist = 0)
        {
            mode = Mode.Cutscene;
            exclaimSr.gameObject.SetActive(true);
            exclaimSr.transform.position = n.T.position + new Vector3(0, 0.55f, 0);
            yield return new WaitForSeconds(0.8f);
            exclaimSr.gameObject.SetActive(false);
            yield return WalkUp(n, dist);
            if (partner != null && partnerDist > 0)
            {
                // the second trainer spots you too and comes over
                exclaimSr.gameObject.SetActive(true);
                exclaimSr.transform.position = partner.T.position + new Vector3(0, 0.55f, 0);
                yield return new WaitForSeconds(0.6f);
                exclaimSr.gameObject.SetActive(false);
                yield return WalkUp(partner, partnerDist);
            }
            facing = DirToFacing(-FacingToDir(n.Facing));
            SetPlayerSprite(0);
            if (partner != null) { ChallengeAsPair(n, partner); yield break; }
            ShowDialog(n.D.name, n.D.lines, () => StartTrainerBattle(n));
        }

        IEnumerator WalkUp(NpcRt n, int dist)
        {
            var dir = FacingToDir(n.Facing);
            for (int i = 1; i < dist; i++)
            {
                var from = TileCenter(n.Pos);
                n.Pos += dir;
                var to = TileCenter(n.Pos);
                float t = 0;
                while (t < 1f)
                {
                    t += Time.deltaTime * 5f;
                    n.T.position = Vector3.Lerp(from, to, Mathf.Min(t, 1f));
                    SetNpcSprite(n, t < 0.5f ? (i % 2 == 0 ? 1 : 2) : 0);
                    yield return null;
                }
            }
        }

        void UpdateNpcIdle()
        {
            if (save == null) return;
            foreach (var n in npcs)
            {
                if (n.Sprites == null || !n.T.gameObject.activeSelf) continue;
                if (n.D.kind != "talker" && n.D.kind != "gift" && !save.defeated.Contains(n.D.id)) continue;
                n.IdleT -= Time.deltaTime;
                if (n.IdleT <= 0)
                {
                    n.IdleT = Random.Range(2.5f, 6f);
                    n.Facing = Random.Range(0, 4);
                    SetNpcSprite(n, 0);
                }
            }
        }

        // ======================= Effects =======================
        void Rustle(Vector3 at)
        {
            for (int i = 0; i < 5; i++)
            {
                var go = new GameObject("Leaf");
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sprite = leafSprites[i % 2];
                sr.sortingOrder = OverlayOrder;
                go.transform.position = at + new Vector3(Random.Range(-0.3f, 0.3f), -0.2f, 0);
                particles.Add(new Particle { Sr = sr, V = new Vector3(Random.Range(-1.2f, 1.2f), Random.Range(1.5f, 2.6f), 0), Life = 0.5f, MaxLife = 0.5f });
            }
        }

        void UpdateParticles()
        {
            for (int i = particles.Count - 1; i >= 0; i--)
            {
                var p = particles[i];
                p.Life -= Time.deltaTime;
                if (p.Life <= 0) { Destroy(p.Sr.gameObject); particles.RemoveAt(i); continue; }
                p.V.y -= 7f * Time.deltaTime;
                p.Sr.transform.position += p.V * Time.deltaTime;
                var c = p.Sr.color;
                c.a = p.Life / p.MaxLife;
                p.Sr.color = c;
            }
        }

        void UpdateAmbient()
        {
            float t = Time.time;
            bool show = mode != Mode.Title && mode != Mode.Starter;
            foreach (var f in flies)
            {
                f.Sr.enabled = show;
                if (f.Kind == 0)
                {
                    float x = (Mathf.PerlinNoise(f.Seed, t * 0.25f) - 0.5f) * 6f;
                    float y = (Mathf.PerlinNoise(f.Seed + 50f, t * 0.25f) - 0.5f) * 4f + Mathf.Sin(t * 6f + f.Seed) * 0.08f;
                    f.T.position = f.Home + new Vector3(x, y, 0);
                    f.Sr.sprite = f.Frames[(int)((t + f.Seed) * 8f) % 2];
                }
                else
                {
                    // snow drifts down, embers float up; both loop over the map
                    float travel = Mathf.Repeat(f.Seed * 7f + t * (f.Kind == 1 ? 1.2f : 0.8f), World.H);
                    float y = f.Kind == 1 ? World.H - travel : travel;
                    float x = f.Home.x + Mathf.Sin(t * 1.3f + f.Seed) * 0.6f;
                    f.T.position = new Vector3(x, y, 0);
                }
            }
        }

        // ======================= Camera / helpers =======================
        static Vector3 TileCenter(Vector2Int p) { return new Vector3(p.x + 0.5f, p.y + 0.5f, 0f); }

        void FollowCamera()
        {
            if (cam == null || World.Cur == null) return;
            Vector3 target = player != null && player.gameObject.activeSelf ? player.position : new Vector3(World.StartX, World.StartY, 0);
            float halfH = cam.orthographicSize, halfW = halfH * cam.aspect;
            float x = World.W > halfW * 2 ? Mathf.Clamp(target.x, halfW, World.W - halfW) : World.W / 2f;
            float y = World.H > halfH * 2 ? Mathf.Clamp(target.y, halfH, World.H - halfH) : World.H / 2f;
            cam.transform.position = SnapPx(new Vector3(x, y, -10f));
        }

        void Toast(string msg, float secs = 3.5f)
        {
            toast = msg;
            toastUntil = Time.time + secs;
        }

        static bool AdvancePressed()
        {
            var kb = GameKeys.current;
            var m = Mouse.current;
            return (kb != null && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame))
                   || (m != null && m.leftButton.wasPressedThisFrame);
        }

        // ======================= Dialogue =======================
        void ShowDialog(string speaker, string[] lines, Action done)
        {
            dialog.Clear();
            if (lines != null) foreach (var l in lines) if (!string.IsNullOrEmpty(l)) dialog.Enqueue(l);
            dialogSpeaker = speaker;
            dialogDone = done;
            mode = Mode.Dialog;
            dialogLine = dialog.Count > 0 ? dialog.Dequeue() : "";
        }

        void NextDialog()
        {
            if (dialog.Count > 0) { dialogLine = dialog.Dequeue(); return; }
            mode = Mode.World;
            var done = dialogDone;
            dialogDone = null;
            if (done != null) done();
        }

        // ======================= Game start / save =======================
        void NewGame()
        {
            save = new SaveData
            {
                version = 3, mapId = World.StartMap, x = World.StartX, y = World.StartY, coins = 3000,
                healMap = World.StartMap, healX = World.StartX, healY = World.StartY
            };
            save.AddItem("potion", 5);
            save.trainerId = Random.Range(10000, 99999);
            nameInput = ""; nameGender = 0; BuildPlayerSprites(0);
            StartIntro();   // Dr. Hazel's welcome, then boy/girl and name (GameManager.Intro.cs)
        }

        // The player's look: a boy (red cap, blue top) or a girl (white hat, red top, long hair)
        void BuildPlayerSprites(int gender)
        {
            playerSprites = new Sprite[15];   // [facing * 5 + frame]: 0 stand, 1-2 walk, 3-4 run
            for (int f = 0; f < 3; f++)
                for (int fr = 0; fr < 5; fr++)
                    playerSprites[f * 5 + fr] = SpriteFactory.ToSprite(gender == 1
                        ? SpriteFactory.Person(f, fr, Dex.Hex("#F5F5F5"), Dex.Hex("#E53935"), Dex.Hex("#4E342E"), true, true)
                        : SpriteFactory.Person(f, fr, Dex.Hex("#D83A3A"), Dex.Hex("#3A6FD8"), Dex.Hex("#5A3A1A"), true), new Vector2(0.5f, 8f / SpriteFactory.PersonH));
            if (playerSr != null) SetPlayerSprite(0);
        }

        void ConfirmName()
        {
            string n = (nameInput ?? "").Trim();
            if (n.Length == 0) n = "Alex";
            if (n.Length > 12) n = n.Substring(0, 12);
            save.playerName = n;
            save.playerGender = nameGender;
            EnterWorld();
            ShowDialog("", new[]
            {
                "Welcome to the world of MonCubs, " + n + "!",
                "Dr. Hazel is waiting for you at her MonCub Lab. It's the building with the green roof, just up the path.",
                "She'll let you choose your very first MonCub!"
            }, null);
        }

        // Starter choice opens from the orbs on Dr. Hazel's table.
        void OpenStarterChoice()
        {
            if (save.party.Count > 0) { ShowDialog("", new[] { "The table is empty now. Your MonCub's orb came from here!" }, null); return; }
            mode = Mode.Starter;
        }

        void ChooseStarter(int id)
        {
            save.party.Add(Creature.Create(id, 5));
            save.starter = id;
            save.MarkCaught(id);
            save.AddItem("catch_orb", 10);
            mode = Mode.World;
            ShowDialog("Dr. Hazel", new[]
            {
                "So you chose " + Dex.Species[id].Name + "! A wonderful choice. I can tell you two will be great partners.",
                "Take these 10 Catch Orbs, too. Use them to catch wild MonCubs out on the routes.",
                "Wild MonCubs live in tall grass and in water. Press M for your MonDex, P for your team and B for your Satchel.",
                "Beat the 8 Gym Leaders across the land and you can challenge the MonCub League. Good luck!"
            }, null);
            Save();
        }

        void Continue()
        {
            if (!Load()) { Toast("Couldn't read the save file, starting fresh."); NewGame(); return; }
            EnterWorld();
            Toast("Welcome back!");
        }

        void EnterWorld()
        {
            BuildPlayerSprites(save.playerGender);
            player.gameObject.SetActive(true);
            LoadMap(save.mapId, new Vector2Int(save.x, save.y), Mathf.Clamp(save.facing, 0, 3));
            foreach (var n in npcs) n.T.gameObject.SetActive(true);
            mode = Mode.World;
        }

        void Save()
        {
            if (save == null || save.party.Count == 0) return;
            save.x = pos.x; save.y = pos.y; save.facing = facing;
            if (World.Cur != null) save.mapId = World.Cur.id;
            try
            {
                WriteSave(JsonUtility.ToJson(save, true));
                hasSave = true;
            }
            catch (Exception e) { Debug.LogWarning("Save failed: " + e.Message); }
        }

        void ReadContinueInfo()
        {
            continueInfo = "";
            if (!hasSave) return;
            try
            {
                var peek = JsonUtility.FromJson<SaveData>(ReadSave());
                if (peek == null) return;
                MapData m;
                string where = !string.IsNullOrEmpty(peek.mapId) && World.Maps.TryGetValue(peek.mapId, out m) ? m.name : "Pebble Town";
                string who = string.IsNullOrEmpty(peek.playerName) ? "" : peek.playerName + "  ·  ";
                continueInfo = who + where + "  ·  Badges " + (peek.badges != null ? peek.badges.Count : 0) +
                               "  ·  MonDex " + (peek.caughtIds != null ? peek.caughtIds.Count : 0) + "  ·  " + peek.PlayTimeText();
            }
            catch { continueInfo = ""; }
        }

        bool Load()
        {
            try
            {
                save = JsonUtility.FromJson<SaveData>(ReadSave());
                if (save == null) return false;
                save.FixUp();
                return save.party.Count > 0;
            }
            catch (Exception e) { Debug.LogWarning("Load failed: " + e.Message); return false; }
        }

        void OnApplicationQuit() { if (mode == Mode.World) Save(); }

        // ---- where the save lives: a file on PC, the browser's storage when played on the web ----
        const string WebSaveKey = "moncubs_save";
        bool SaveExists()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            return PlayerPrefs.HasKey(WebSaveKey);
#else
            return File.Exists(savePath);
#endif
        }
        string ReadSave()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            return PlayerPrefs.GetString(WebSaveKey, "");
#else
            return File.ReadAllText(savePath);
#endif
        }
        void WriteSave(string json)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            PlayerPrefs.SetString(WebSaveKey, json);
            PlayerPrefs.Save();   // writes it to the browser's storage right away
#else
            File.WriteAllText(savePath, json);
#endif
        }

        // The game used to be called "Pokemon remake" by "DefaultCompany", and Unity keeps saves in a
        // folder named after those. Bring an old save across so nobody loses their progress.
        void MoveOldSave()
        {
#if !UNITY_WEBGL || UNITY_EDITOR
            try
            {
                if (File.Exists(savePath)) return;
                var root = Path.GetDirectoryName(Path.GetDirectoryName(Application.persistentDataPath));
                var old = Path.Combine(Path.Combine(Path.Combine(root, "DefaultCompany"), "Pokemon remake"), "critter_save.json");
                if (!File.Exists(old)) return;
                Directory.CreateDirectory(Path.GetDirectoryName(savePath));
                File.Copy(old, savePath);
            }
            catch (Exception e) { Debug.LogWarning("Couldn't move the old save: " + e.Message); }
#endif
        }
    }
}
