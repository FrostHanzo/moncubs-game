using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using Random = UnityEngine.Random;

namespace MonsterGame
{
    // Wild, trainer, Gym and Champion battles: moves, catching, items, switching, running, evolving.
    public partial class GameManager
    {
        enum Menu { Main, Fight, Swap, Bag, BagTarget }

        Menu menu = Menu.Main;
        readonly List<Creature> enemyTeam = new List<Creature>();
        int enemyIdx, activeIdx, turnCount;
        NpcRt trainer;                  // null in wild battles
        bool busy, forcedSwap, orbShown;
        string thrownOrb = "catch_orb";
        string battleText = "";
        float dispEnemyHp, dispPlayerHp, enemyShake, playerShake;
        float enemyIntro, playerIntro;
        bool playerHeld;   // your trainer is still on screen (before "Go, ...!")
        bool evolving;
        int evoFrom, evoTo;
        float evoT;
        int stAtk, stDef, stSpd, stCrit;   // your active MonCub's stat stages (reset on switch)
        int enAtk, enDef, enSpd, enCrit;   // the foe's stat stages (reset when a new foe comes out)
        bool aimOn, mistOn;                // Aim Tonic / Mist Spray, for the rest of the battle
        bool flinchP, flinchE;             // your MonCub / the foe flinched this turn
        bool turnStop;                     // set when someone faints and the turn can't go on
        string encounterMethod = "grass";  // grass, surf, rod1..rod3, trainer

        Creature Enemy { get { return enemyIdx < enemyTeam.Count ? enemyTeam[enemyIdx] : null; } }
        Creature Active { get { return save.party[activeIdx]; } }

        void UpdateBattle()
        {
            var e = Enemy;
            if (e == null) return;
            if (format != BattleFormat.Single) UpdateMulti();
            UpdateLowHp();
            dispEnemyHp = Mathf.MoveTowards(dispEnemyHp, e.hp, Time.deltaTime * 60f);
            dispPlayerHp = Mathf.MoveTowards(dispPlayerHp, Active.hp, Time.deltaTime * 60f);
            enemyShake = Mathf.Max(0, enemyShake - Time.deltaTime);
            playerShake = Mathf.Max(0, playerShake - Time.deltaTime);
            bool eIn = enemyIntro < 1f, pIn = playerIntro < 1f;
            enemyIntro = Mathf.MoveTowards(enemyIntro, 1f, Time.deltaTime * (trainer != null ? 1.5f : 2.2f));
            if (!playerHeld) playerIntro = Mathf.MoveTowards(playerIntro, 1f, Time.deltaTime * 1.5f);
            if (eIn && enemyIntro >= 1f) Cry(e);
            if (pIn && playerIntro >= 1f && !playerHeld) Cry(Active);
            // a shiny MonCub sparkles as it comes out
            if (eIn && enemyIntro >= 1f && e.shiny) { sparkE = 0f; Sfx("shiny"); }
            if (pIn && playerIntro >= 1f && Active.shiny) { sparkP = 0f; Sfx("shiny"); }
            if (sparkE >= 0f) sparkE += Time.deltaTime;
            if (sparkP >= 0f) sparkP += Time.deltaTime;
            if (catchPhase != CatchPhase.None) catchT += Time.deltaTime;
            if (evolving) evoT += Time.deltaTime;
        }

        static float Stage(int s) { return s >= 0 ? (2f + s) / 2f : 2f / (2f - s); }

        // A wild MonCub at a high level shows up already evolved.
        static bool forceShiny;   // F4 (testing): the next wild MonCub is shiny

        static Creature CreateWild(int id, int level)
        {
            int guard = 0;
            while (Dex.Species[id].EvolvesTo >= 0 && level >= Dex.Species[id].EvolveLevel && guard++ < 3) id = Dex.Species[id].EvolvesTo;
            var c = Creature.Create(id, level);
            c.shiny = Random.Range(0, Creature.ShinyOdds) == 0 || forceShiny;   // forceShiny: F4 cheat for testing
            forceShiny = false;
            return c;
        }

        // ---------------- starting battles ----------------
        bool TryWildBattle(char tile)
        {
            Zone z;
            if (!World.Cur.Zones.TryGetValue(tile, out z) || z.Pool.Count == 0) return false;
            int lvl = Random.Range(z.MinLevel, z.MaxLevel + 1);
            var lead = save.party.Find(c => !c.Fainted);
            if (save.repelSteps > 0 && lead != null && lvl < lead.level) return false;
            int id = z.Pool[Random.Range(0, z.Pool.Count)];
            enemyTeam.Clear();
            enemyTeam.Add(CreateWild(id, lvl));
            enemyIdx = 0;
            trainer = null;
            BeginBattle();
            encounterMethod = "grass";
            StartCoroutine(Intro("A wild " + Enemy.Name + " appeared!"));
            return true;
        }

        bool TryWaterBattle(string method)
        {
            if (method == "surf" && TryRoamer()) return true;
            Zone z;
            if (!World.Cur.WaterZones.TryGetValue(method, out z) || z.Pool.Count == 0) return false;
            int lvl = Random.Range(z.MinLevel, z.MaxLevel + 1);
            var lead = save.party.Find(c => !c.Fainted);
            if (method == "surf" && save.repelSteps > 0 && lead != null && lvl < lead.level) return false;
            int id = z.Pool[Random.Range(0, z.Pool.Count)];
            enemyTeam.Clear();
            enemyTeam.Add(CreateWild(id, lvl));
            enemyIdx = 0;
            trainer = null;
            BeginBattle();
            encounterMethod = method;
            StartCoroutine(Intro(method == "surf" ? "A wild " + Enemy.Name + " popped out of the water!" : "You hooked a wild " + Enemy.Name + "!"));
            return true;
        }

        void StartTrainerBattle(NpcRt n)
        {
            enemyTeam.Clear();
            foreach (var s in n.D.team) enemyTeam.Add(Creature.Create(RivalSpecies(s.id), rematchBattle ? RematchLevel(s.level) : s.level));   // the rival's partner depends on yours
            rematchBattle = false;
            if (enemyTeam.Count == 0) return;
            enemyIdx = 0;
            trainer = n;
            format = FormatFor(n.D);
            BeginBattle();
            encounterMethod = "trainer";
            if (format != BattleFormat.Single) { MultiBegin(); StartCoroutine(MultiIntro()); return; }
            StartCoroutine(Intro(n.D.name + " sent out " + Enemy.Name + "!"));
        }

        void BeginBattle()
        {
            activeIdx = save.party.FindIndex(c => !c.Fainted);
            if (activeIdx < 0) { foreach (var p in save.party) p.Heal(); activeIdx = 0; }
            fought.Clear(); fought.Add(activeIdx);
            save.MarkSeen(Enemy.speciesId);
            dispEnemyHp = Enemy.hp;
            dispPlayerHp = Active.hp;
            enemyIntro = trainer != null ? -1.2f : 0f;   // a trainer stands on the platform first, then throws
            playerIntro = -1f; playerHeld = true;          // you're on screen until "Go, ...!"
            faintE = 0; faintP = 0; fx = null;
            battleWeather = AreaWeather();
            foeHealed = false;
            safariCatch = safariFlee = 1f;
            ResetFoeBoosts();
            aimOn = mistOn = flinchP = flinchE = false;
            menu = Menu.Main;
            forcedSwap = false;
            orbShown = false;
            catchPhase = CatchPhase.None;
            sparkE = sparkP = -1f;
            musicOverride = "";
            Prepare("victory");
            evolving = false;
            turnCount = 0;
            ResetBoosts();
            busy = true;
            mode = Mode.Battle;
            StartTransition();
        }

        void ResetBoosts() { stAtk = stDef = stSpd = stCrit = 0; }
        void ResetFoeBoosts() { enAtk = enDef = enSpd = enCrit = 0; }

        IEnumerator Intro(string first)
        {
            yield return PlayTransition();
            yield return Say(first);
            playerHeld = false; playerIntro = -0.35f;   // you step away and throw the orb
            yield return Say("Go, " + Active.Name + "!");
            if (battleWeather != "") yield return Say(battleWeather == "rain" ? "Rain is falling." : battleWeather == "sun" ? "The sunlight is harsh." : "Hail is falling.");
            yield return EntryAbility(false);   // once both are out, like Intimidate
            yield return EntryAbility(true);
            EndTurn();
        }

        IEnumerator Say(string text)
        {
            battleText = text;
            float t = 0f, hold = save.textSpeed == 0 ? 2.3f : save.textSpeed == 2 ? 0.9f : 1.6f;
            while (t < hold)
            {
                t += Time.deltaTime;
                if (t > 0.25f && AdvancePressed()) break;
                yield return null;
            }
        }

        void EndTurn()
        {
            if (multiActing) return;           // a Double/Triple/Rotation turn carries on by itself
            if (format != BattleFormat.Single) { MultiCommandStart(); return; }
            busy = false;
            menu = Menu.Main;
            turnCount++;
            battleText = "What will " + Active.Name + " do?";
        }

        void EndBattle()
        {
            format = BattleFormat.Single; multiActing = false; multiReplace = -1; pairOf = null;
            // beating or catching a legendary moves the story on
            if (legendFight != null && ((Enemy != null && Enemy.Fainted) || caughtThisBattle)) SetFlag(legendFight.setFlag);
            legendFight = null;
            roaming = false;
            caughtThisBattle = false;
            enemyTeam.Clear();
            trainer = null;
            orbShown = false;
            catchPhase = CatchPhase.None;
            musicOverride = "";
            evolving = false;
            busy = false;
            ResetBoosts();
            mode = Mode.World;
            Save();
            RefreshStory();
            if (endingNext) { endingNext = false; StartEnding(); return; }
            AfterBattleChecks();   // e.g. "Give a nickname to the caught ...?"
        }
        bool endingNext;   // the Hall of Fame follows the Champion battle

        static string RandomMove(Creature c)
        {
            var moves = c.KnownMoves();
            return moves[Random.Range(0, moves.Count)];
        }

        // What the foe does. Wild MonCubs pick a sensible move at random. Trainers think, like Gen 3-5's trainer AI:
        // they usually pick the move that hurts most (type, STAB, their stronger attacking stat), and the big names
        // (Gym Leaders, the rival, the Elite Four, the Champion) heal once with a Hyper Potion when they're in trouble.
        const string FoeHealsAction = "*heal";
        bool foeHealed;
        readonly List<int> fought = new List<int>();   // party slots that have fought the current foe
        string FoeAction(Creature foe, Creature target)
        {
            if (trainer != null && !foeHealed && foe.hp > 0 && foe.hp <= foe.MaxHp / 4 && !InTowerOrSafari()
                && (trainer.D.kind == "leader" || trainer.D.kind == "champion" || IsRival(trainer.D)) && Random.value < 0.8f)
                return FoeHealsAction;
            if (trainer == null || Random.value < 0.2f) return FoeMove(foe, target);
            string best = null; float bestScore = -1f;
            foreach (var m in foe.KnownMoves())
            {
                var d = Dex.Moves[m];
                if (d.IsStatus) continue;
                float eff = Dex.Effectiveness(d.Type, target.Species);
                if (d.Type == ElementType.Ground && (target.held == "float_balloon" || target.Ability == "levitate")) eff = 0f;
                float stab = foe.Species.HasTypeOf(d.Type) ? 1.5f : 1f;
                float ratio = d.Special ? foe.SAtk / (float)Mathf.Max(1, target.SDef) : foe.Atk / (float)Mathf.Max(1, target.Def);
                float score = d.Power * eff * stab * ratio * (d.Accuracy / 100f);
                if (score > bestScore) { bestScore = score; best = m; }
            }
            // nothing hits well: a status move might still help
            if (best == null || bestScore <= 0f) return FoeMove(foe, target);
            return best;
        }
        bool InTowerOrSafari() { return towerRun || InSafari; }

        IEnumerator FoeHeals()
        {
            foeHealed = true;
            int before = Enemy.hp;
            Enemy.hp = Mathf.Min(Enemy.MaxHp, Enemy.hp + 120);
            Sfx("heal");
            yield return Say(trainer.D.name + " used a Hyper Potion!");
            yield return Say("Foe " + Enemy.Name + "'s HP was restored!");
        }

        // The foe mostly attacks, sometimes uses a status move when it makes sense.
        static string FoeMove(Creature foe, Creature target)
        {
            var moves = foe.KnownMoves();
            var good = new List<string>();
            foreach (var m in moves)
            {
                var d = Dex.Moves[m];
                if (d.IsStatus)
                {
                    if (d.Effect == "heal" && foe.hp > foe.MaxHp * 0.6f) continue;
                    if (IsStatusEffect(d.Effect) && target.status != "") continue;
                    if (Random.value < 0.6f) continue;
                }
                else if (Dex.Effectiveness(d.Type, target.Species) == 0f) continue;
                good.Add(m);
            }
            if (good.Count == 0) return moves[Random.Range(0, moves.Count)];
            return good[Random.Range(0, good.Count)];
        }

        static bool IsStatusEffect(string e) { return e == "brn" || e == "psn" || e == "par" || e == "slp" || e == "frz"; }

        string FoeName(Creature c) { return trainer == null ? "Wild " + c.Name : "Foe " + c.Name; }
        string SideName(bool player) { return player ? Active.Name : FoeName(Enemy); }

        // ---------------- stats in battle ----------------
        int GetStage(bool player, string stat)
        {
            switch (stat)
            {
                case "atk": return player ? stAtk : enAtk;
                case "def": return player ? stDef : enDef;
                case "spd": return player ? stSpd : enSpd;
                default: return player ? stCrit : enCrit;
            }
        }

        void SetStage(bool player, string stat, int v)
        {
            switch (stat)
            {
                case "atk": if (player) stAtk = v; else enAtk = v; break;
                case "def": if (player) stDef = v; else enDef = v; break;
                case "spd": if (player) stSpd = v; else enSpd = v; break;
                default: if (player) stCrit = v; else enCrit = v; break;
            }
        }

        static string StatLabel(string stat) { return stat == "atk" ? "Attack" : stat == "def" ? "Defense" : stat == "spd" ? "Speed" : "focus"; }

        IEnumerator ChangeStage(bool player, string stat, int delta)
        {
            if (delta < 0 && player && mistOn) { yield return Say("The mist protects " + Active.Name + "!"); yield break; }
            int cur = GetStage(player, stat);
            int lo = stat == "crit" ? 0 : -6, hi = stat == "crit" ? 3 : 6;
            int nv = Mathf.Clamp(cur + delta, lo, hi);
            string who = SideName(player);
            if (nv == cur) { yield return Say(who + "'s " + StatLabel(stat) + " won't go any " + (delta > 0 ? "higher" : "lower") + "!"); yield break; }
            SetStage(player, stat, nv);
            if (stat == "crit") yield return Say(who + " is getting pumped!");
            else yield return Say(who + "'s " + StatLabel(stat) + (delta > 0 ? (delta > 1 ? " rose sharply!" : " rose!") : (delta < -1 ? " harshly fell!" : " fell!")));
            var c = player ? Active : Enemy;
            if (nv < cur && c.held == "calming_herb")
            {
                foreach (var st in new[] { "atk", "def", "spd" }) if (GetStage(player, st) < 0) SetStage(player, st, 0);
                c.held = "";
                yield return Say(who + " used its Calming Herb to return its stats to normal!");
            }
        }

        // ---- weather in battle (from the area: rain in marshes, harsh sun in volcanic places, hail in the snow) ----
        string battleWeather = "";
        string AreaWeather()
        {
            if (World.Cur == null || World.Cur.kind != "outdoor") return "";
            switch (World.Cur.theme) { case "marsh": return "rain"; case "volcanic": return "sun"; case "snow": return "hail"; }
            return "";
        }
        float WeatherPower(ElementType t)
        {
            if (battleWeather == "rain") return t == ElementType.Water ? 1.5f : t == ElementType.Fire ? 0.5f : 1f;
            if (battleWeather == "sun") return t == ElementType.Fire ? 1.5f : t == ElementType.Water ? 0.5f : 1f;
            return 1f;
        }

        // ---- abilities in battle ----
        static float AbilityPower(Creature atk, Creature def, MoveData mv, float mult)
        {
            float m = 1f;
            string a = atk.Ability, d = def.Ability;
            bool low = atk.hp * 3 <= atk.MaxHp;
            if (low && ((a == "blaze_heart" && mv.Type == ElementType.Fire) || (a == "tide_heart" && mv.Type == ElementType.Water) || (a == "leaf_heart" && mv.Type == ElementType.Grass))) m *= 1.5f;
            if (a == "iron_fist") m *= 1.2f;
            if (d == "thick_fur" && (mv.Type == ElementType.Fire || mv.Type == ElementType.Ice)) m *= 0.5f;
            if (d == "solid_rock" && mult > 1f) m *= 0.75f;
            if (d == "scales" && def.hp == def.MaxHp) m *= 0.5f;
            return m;
        }
        IEnumerator HitAbilities(Creature atk, Creature def, bool playerSide)
        {
            if (!atk.Fainted && atk.status == "")
            {
                string d = def.Ability;
                if (d == "static" && Random.value < 0.3f) { yield return Say(SideName(!playerSide) + "'s Static!"); yield return TryStatus(atk, "par", playerSide, false); }
                else if (d == "flame_body" && Random.value < 0.3f) { yield return Say(SideName(!playerSide) + "'s Flame Body!"); yield return TryStatus(atk, "brn", playerSide, false); }
                else if (d == "frost_body" && Random.value < 0.1f) { yield return Say(SideName(!playerSide) + "'s Frost Body!"); yield return TryStatus(atk, "frz", playerSide, false); }
            }
            if (!def.Fainted && def.status == "" && atk.Ability == "poison_touch" && Random.value < 0.3f)
            {
                yield return Say(SideName(playerSide) + "'s Poison Touch!");
                yield return TryStatus(def, "psn", !playerSide, false);
            }
        }
        // abilities that work as soon as a MonCub comes out
        IEnumerator EntryAbility(bool player)
        {
            var c = player ? Active : Enemy;
            if (c == null || c.Fainted) yield break;
            string a = c.Ability;
            if (a != "glare" && a != "eerie_aura" && a != "awe") yield break;
            yield return Say(SideName(player) + "'s " + c.AbilityName + "!");
            if (a == "glare" || a == "awe") yield return ChangeStage(!player, "atk", -1);
            if (a == "eerie_aura" || a == "awe") yield return ChangeStage(!player, "spd", -1);
        }

        float EffSpd(Creature c, bool player)
        {
            float s = c.Spd * Stage(GetStage(player, "spd"));
            if (c.status == "par") s *= 0.5f;
            if (c.held == "dash_scarf") s *= 1.5f;
            if (c.Ability == "swift") s *= 1.5f;
            return s;
        }

        // ---------------- turns ----------------
        IEnumerator UseMove(string move)
        {
            busy = true;
            menu = Menu.Main;
            var me = Active;
            var foe = Enemy;
            if (move != "Struggle") me.UsePP(move);
            string foeMove = FoeAction(foe, me);
            flinchP = flinchE = false;
            if (foeMove == FoeHealsAction)
            {
                // using an item comes before any move
                yield return FoeHeals();
                yield return Attack(me, foe, move, true);
                yield return ResolveFaints(); if (turnStop) yield break;
                yield return EndOfTurn();
                yield return ResolveFaints(); if (turnStop) yield break;
                EndTurn();
                yield break;
            }

            int pp = Dex.Moves[move].Priority, ep = Dex.Moves[foeMove].Priority;
            bool meFirst;
            if (pp != ep) meFirst = pp > ep;
            else
            {
                bool qp = me.held == "swift_charm" && Random.value < 0.2f, qe = foe.held == "swift_charm" && Random.value < 0.2f;
                float ms = EffSpd(me, true), fs = EffSpd(foe, false);
                meFirst = qp != qe ? qp : (ms > fs || (Mathf.Approximately(ms, fs) && Random.value < 0.5f));
            }

            if (meFirst)
            {
                yield return Attack(me, foe, move, true);
                yield return ResolveFaints(); if (turnStop) yield break;
                yield return Attack(foe, me, foeMove, false);
                yield return ResolveFaints(); if (turnStop) yield break;
            }
            else
            {
                yield return Attack(foe, me, foeMove, false);
                yield return ResolveFaints(); if (turnStop) yield break;
                yield return Attack(me, foe, move, true);
                yield return ResolveFaints(); if (turnStop) yield break;
            }
            yield return EndOfTurn();
            yield return ResolveFaints(); if (turnStop) yield break;
            EndTurn();
        }

        // The foe gets a free attack (after you use an item, switch, or fail to run).
        IEnumerator FoeTurn()
        {
            if (multiActing) yield break;      // in a Double/Triple/Rotation battle every foe acts in the turn order
            if (RoamerFlees()) { yield return RoamerRun(); yield break; }
            flinchP = flinchE = false;
            string act = FoeAction(Enemy, Active);
            if (act == FoeHealsAction) yield return FoeHeals();
            else yield return Attack(Enemy, Active, act, false);
            yield return ResolveFaints(); if (turnStop) yield break;
            yield return EndOfTurn();
            yield return ResolveFaints(); if (turnStop) yield break;
            EndTurn();
        }

        // If anyone fainted, handle it and tell the caller to stop the turn.
        IEnumerator ResolveFaints()
        {
            turnStop = false;
            if (Enemy != null && Enemy.Fainted)
            {
                turnStop = true;
                yield return EnemyFainted();
                if (mode == Mode.Battle && Enemy != null && Active.Fainted) yield return PlayerFainted();
                yield break;
            }
            if (Active.Fainted) { turnStop = true; yield return PlayerFainted(); }
        }

        // Burns, poison, Snack Pouches and berries, after both sides have moved.
        IEnumerator EndOfTurn()
        {
            for (int side = 0; side < 2; side++) yield return EndOfTurnSide(side == 0);
        }

        // one side's end of turn: hail, burns and poison, Regrow, held items and berries
        IEnumerator EndOfTurnSide(bool player)
        {
            var c = player ? Active : Enemy;
            if (c == null || c.Fainted) yield break;
            string who = SideName(player);
            if (battleWeather == "hail" && !c.Species.HasTypeOf(ElementType.Ice))
            {
                c.hp = Mathf.Max(0, c.hp - Mathf.Max(1, c.MaxHp / 16)); Shake(player); yield return Say(who + " is buffeted by the hail!");
                if (c.Fainted) { if (BattleAnimsOn) yield return Faint(!player); yield return Say(who + " fainted!"); yield break; }
            }
            if (c.status == "brn") { c.hp = Mathf.Max(0, c.hp - Mathf.Max(1, c.MaxHp / 16)); Shake(player); yield return Say(who + " is hurt by its burn!"); }
            else if (c.status == "psn") { c.hp = Mathf.Max(0, c.hp - Mathf.Max(1, c.MaxHp / 8)); Shake(player); yield return Say(who + " is hurt by poison!"); }
            if (c.Fainted) { if (BattleAnimsOn) yield return Faint(!player); yield return Say(who + " fainted!"); yield break; }
            if (c.Ability == "regrow" && c.hp < c.MaxHp)
            {
                c.hp = Mathf.Min(c.MaxHp, c.hp + Mathf.Max(1, c.MaxHp / 16));
                yield return Say(who + " restored a little HP with Regrow!");
            }
            if (c.held == "snack_pouch" && c.hp < c.MaxHp)
            {
                c.hp = Mathf.Min(c.MaxHp, c.hp + Mathf.Max(1, c.MaxHp / 16));
                yield return Say(who + " restored a little HP with its Snack Pouch!");
            }
            yield return CheckBerry(c, player);
        }

        void Shake(bool player) { if (player) playerShake = 0.4f; else enemyShake = 0.4f; }

        // A held berry gets eaten when it's needed.
        IEnumerator CheckBerry(Creature c, bool player)
        {
            if (c == null || c.Fainted || string.IsNullOrEmpty(c.held)) yield break;
            var b = Items.Get(c.held);
            if (b == null || b.Kind != ItemKind.Berry) yield break;
            string who = SideName(player);
            if (b.Trigger == "status" && c.status != "" && (b.Cure == "all" || b.Cure == c.status))
            {
                string was = Creature.StatusName(c.status);
                c.status = ""; c.sleepTurns = 0; c.held = "";
                yield return Say(who + " ate its " + b.Name + " and is no longer " + was + "!");
            }
            else if ((b.Trigger == "half" && c.hp <= c.MaxHp / 2) || (b.Trigger == "pinch" && c.hp <= c.MaxHp / 4))
            {
                c.held = "";
                if (b.Heal != 0)
                {
                    int amt = b.Heal > 0 ? b.Heal : Mathf.Max(1, c.MaxHp * -b.Heal / 100);
                    c.hp = Mathf.Min(c.MaxHp, c.hp + amt);
                    yield return Say(who + " ate its " + b.Name + " and restored HP!");
                }
                else if (!string.IsNullOrEmpty(b.Stat))
                {
                    yield return Say(who + " ate its " + b.Name + "!");
                    if (b.Stat == "random") yield return ChangeStage(player, new[] { "atk", "def", "spd" }[Random.Range(0, 3)], 2);
                    else yield return ChangeStage(player, b.Stat, b.Stat == "crit" ? 2 : 1);
                }
            }
        }

        IEnumerator TryStatus(Creature target, string st, bool targetIsPlayer, bool fromStatusMove)
        {
            string who = SideName(targetIsPlayer);
            if (target.status != "") { if (fromStatusMove) yield return Say("But it failed! " + who + " is already " + Creature.StatusName(target.status) + "."); yield break; }
            var sp = target.Species;
            System.Func<ElementType, bool> has = t => sp.Type == t || (sp.HasType2 && sp.Type2 == t);
            bool immune = (st == "brn" && has(ElementType.Fire)) || (st == "psn" && (has(ElementType.Poison) || has(ElementType.Steel)))
                          || (st == "par" && has(ElementType.Electric)) || (st == "frz" && has(ElementType.Ice));
            if (immune) { if (fromStatusMove) yield return Say("It doesn't affect " + who + "..."); yield break; }
            if ((st == "slp" || st == "par") && target.Ability == "mind_guard") { if (fromStatusMove) yield return Say(who + "'s Mind Guard protects it!"); yield break; }
            target.status = st;
            if (st == "slp") target.sleepTurns = Random.Range(1, 4);
            switch (st)
            {
                case "brn": yield return Say(who + " was burned!"); break;
                case "psn": yield return Say(who + " was poisoned!"); break;
                case "par": yield return Say(who + " is paralyzed! It may be unable to move!"); break;
                case "slp": yield return Say(who + " fell asleep!"); break;
                case "frz": yield return Say(who + " was frozen solid!"); break;
            }
            yield return CheckBerry(target, targetIsPlayer);
        }

        IEnumerator ApplyEffect(MoveData mv, Creature atk, Creature def, bool playerSide, int dealt)
        {
            string e = mv.Effect;
            bool roll = mv.IsStatus || mv.Chance >= 100 || Random.Range(0, 100) < mv.Chance;
            string who = SideName(playerSide);
            switch (e)
            {
                case "brn": case "psn": case "par": case "slp": case "frz":
                    if (!def.Fainted && roll) yield return TryStatus(def, e, !playerSide, mv.IsStatus);
                    break;
                case "flinch":
                    if (!def.Fainted && roll) { if (playerSide) flinchE = true; else flinchP = true; }
                    break;
                case "atk+": case "def+": case "spd+": case "crit+":
                    if (roll) yield return ChangeStage(playerSide, e.Substring(0, e.Length - 1), Mathf.Max(1, mv.Amount));
                    break;
                case "bulk":
                    yield return ChangeStage(playerSide, "atk", Mathf.Max(1, mv.Amount));
                    yield return ChangeStage(playerSide, "def", Mathf.Max(1, mv.Amount));
                    break;
                case "dance":
                    yield return ChangeStage(playerSide, "atk", Mathf.Max(1, mv.Amount));
                    yield return ChangeStage(playerSide, "spd", Mathf.Max(1, mv.Amount));
                    break;
                case "foeatk-": case "foedef-": case "foespd-":
                    if (!def.Fainted && roll) yield return ChangeStage(!playerSide, e.Substring(3, 3), -Mathf.Max(1, mv.Amount));
                    break;
                case "heal":
                    if (atk.hp >= atk.MaxHp) { yield return Say("But " + who + "'s HP is already full!"); break; }
                    atk.hp = Mathf.Min(atk.MaxHp, atk.hp + atk.MaxHp / 2);
                    yield return Say(who + " restored its HP!");
                    break;
                case "drain":
                    if (dealt > 0 && atk.hp < atk.MaxHp) { atk.hp = Mathf.Min(atk.MaxHp, atk.hp + Mathf.Max(1, dealt / 2)); yield return Say(who + " drained the foe's energy!"); }
                    break;
                case "recoil":
                    if (dealt > 0) { atk.hp = Mathf.Max(0, atk.hp - Mathf.Max(1, dealt * mv.Chance / 100)); Shake(playerSide); yield return Say(who + " is hit with recoil!"); }
                    break;
            }
        }

        IEnumerator Attack(Creature atk, Creature def, string moveName, bool playerSide)
        {
            var mv = Dex.Moves[moveName];
            string an = SideName(playerSide), dn = SideName(!playerSide);

            // can it act this turn?
            if (atk.status == "slp")
            {
                if (atk.sleepTurns > 0) { atk.sleepTurns--; yield return Say(an + " is fast asleep."); yield break; }
                atk.status = "";
                yield return Say(an + " woke up!");
            }
            if (atk.status == "frz")
            {
                if (Random.value < 0.2f || mv.Type == ElementType.Fire) { atk.status = ""; yield return Say(an + " thawed out!"); }
                else { yield return Say(an + " is frozen solid!"); yield break; }
            }
            if (playerSide ? flinchP : flinchE) { yield return Say(an + " flinched and couldn't move!"); yield break; }
            if (atk.status == "par" && Random.value < 0.25f) { yield return Say(an + " is paralyzed! It can't move!"); yield break; }

            if (!quietUse)
            {
                battleText = an + " used " + mv.Name + "!";
                yield return new WaitForSeconds(BattleAnimsOn ? 0.45f : 0f);
                if (!BattleAnimsOn) yield return Say(battleText);
            }

            if (!mv.TargetsSelf)
            {
                int acc = mv.Accuracy + (atk.held == "wide_lens" ? 10 : 0) - (def.held == "haze_dust" ? 10 : 0);
                if (!(playerSide && aimOn) && Random.Range(0, 100) >= acc) { yield return Say("But it missed!"); yield break; }
            }
            if (!quietUse) yield return PlayFx(mv, playerSide);

            if (mv.IsStatus) { yield return ApplyEffect(mv, atk, def, playerSide, 0); yield break; }

            float mult = Dex.Effectiveness(mv.Type, def.Species);
            if (mv.Type == ElementType.Ground && (def.held == "float_balloon" || def.Ability == "levitate")) mult = 0f;
            if (mult == 0f) { yield return Say("It doesn't affect " + dn + "..."); yield break; }

            var held = Items.Get(atk.held);
            var dheld = Items.Get(def.held);
            var notes = new List<string>();
            int hits = mv.Effect == "twice" ? 2 : 1, total = 0, landed = 0;
            bool anyCrit = false;
            for (int h = 0; h < hits && !def.Fainted; h++)
            {
                float stab = (mv.Type == atk.Species.Type || (atk.Species.HasType2 && mv.Type == atk.Species.Type2)) ? (atk.Ability == "adaptable" ? 2f : 1.5f) : 1f;
                int critStage = Mathf.Clamp(GetStage(playerSide, "crit") + (mv.Effect == "highcrit" ? 1 : 0) + (atk.held == "keen_lens" ? 1 : 0) + (atk.Ability == "sharp_eye" ? 1 : 0), 0, 3);
                bool crit = Random.value < new[] { 0.0625f, 0.125f, 0.25f, 0.5f }[critStage];
                anyCrit |= crit;
                // physical moves: Attack vs Defense (and a burn halves them); special moves: Sp. Atk vs Sp. Def
                float a = (mv.Special ? atk.SAtk : atk.Atk) * Stage(GetStage(playerSide, "atk"));
                if (atk.status == "brn" && !mv.Special) a *= 0.5f;
                float d = (mv.Special ? def.SDef : def.Def) * Stage(GetStage(!playerSide, "def"));
                if (def.held == "growth_vest" && def.CanEvolveAtAll) d *= 1.5f;
                float baseDmg = ((2f * atk.level / 5f + 2f) * mv.Power * a / Mathf.Max(1f, d)) / 50f + 2f;
                float mod = stab * mult * Random.Range(0.85f, 1f) * (crit ? 1.5f : 1f) * AbilityPower(atk, def, mv, mult) * WeatherPower(mv.Type) * spreadMult;
                if (held != null)
                {
                    if (held.Boost == mv.Type.ToString()) mod *= 1.2f;
                    if (held.Gem == mv.Type.ToString()) { mod *= 1.5f; atk.held = ""; held = null; notes.Add("The " + mv.Type + " Gem strengthened " + an + "'s power!"); }
                    else if (held.Effect == "lifeorb") mod *= 1.3f;
                    else if (held.Effect == "power") mod *= 1.2f;
                    else if (held.Effect == "expert" && mult > 1f) mod *= 1.2f;
                }
                if (dheld != null && dheld.Kind == ItemKind.Berry && dheld.Resist == mv.Type.ToString() && (mult > 1f || mv.Type == ElementType.Normal))
                {
                    mod *= 0.5f; def.held = ""; notes.Add(dn + " ate its " + dheld.Name + " to weaken the hit!"); dheld = null;
                }
                int dmg = Mathf.Max(1, Mathf.RoundToInt(baseDmg * mod));
                if (dmg >= def.hp)
                {
                    if (def.Ability == "sturdy" && def.hp == def.MaxHp && def.hp > 1) { dmg = def.hp - 1; notes.Add(dn + " endured the hit with Sturdy!"); }
                    else if (!playerSide && def.friendship >= 220 && def.hp > 1 && Random.value < 0.1f) { dmg = def.hp - 1; notes.Add(def.Name + " hung on so you wouldn't feel sad!"); }
                    else if (def.held == "grit_ribbon" && def.hp == def.MaxHp) { dmg = def.hp - 1; def.held = ""; notes.Add(dn + " held on using its Grit Ribbon!"); }
                    else if (def.held == "tough_headband" && Random.value < 0.1f) { dmg = def.hp - 1; notes.Add(dn + " hung on using its Tough Headband!"); }
                }
                def.hp = Mathf.Max(0, def.hp - dmg);
                total += dmg;
                landed++;
                if (def.held == "float_balloon") { def.held = ""; notes.Add(dn + "'s Float Balloon popped!"); }
                Shake(!playerSide);
                yield return new WaitForSeconds(hits > 1 ? 0.35f : 0.5f);
            }
            if (def.Fainted && BattleAnimsOn) yield return Faint(playerSide);

            if (hits > 1) yield return Say("Hit " + landed + " time" + (landed == 1 ? "" : "s") + "!");
            if (anyCrit) yield return Say("A critical hit!");
            if (mult > 1f) yield return Say("It's super effective!");
            else if (mult < 1f) yield return Say("It's not very effective...");
            foreach (var n in notes) yield return Say(n);

            // the move's extra effect, abilities that react to a hit, then held items
            yield return ApplyEffect(mv, atk, def, playerSide, total);
            if (landed > 0) yield return HitAbilities(atk, def, playerSide);
            if (!def.Fainted && atk.held == "daunt_crown" && Random.value < 0.1f) { if (playerSide) flinchE = true; else flinchP = true; }
            if (atk.held == "echo_shell" && !atk.Fainted && atk.hp < atk.MaxHp) { atk.hp = Mathf.Min(atk.MaxHp, atk.hp + Mathf.Max(1, total / 8)); yield return Say(an + " restored a little HP with its Echo Shell!"); }
            if (atk.held == "power_charm" && !atk.Fainted) { atk.hp = Mathf.Max(0, atk.hp - Mathf.Max(1, atk.MaxHp / 10)); Shake(playerSide); yield return Say(an + " lost some HP to its Power Charm!"); }
            if (def.held == "spike_helmet" && !atk.Fainted) { atk.hp = Mathf.Max(0, atk.hp - Mathf.Max(1, atk.MaxHp / 8)); Shake(playerSide); yield return Say(an + " was hurt by " + dn + "'s Spike Helmet!"); }

            if (def.Fainted) yield return Say(dn + " fainted!");
            else yield return CheckBerry(def, !playerSide);
            if (atk.Fainted) { if (BattleAnimsOn) yield return Faint(!playerSide); yield return Say(an + " fainted!"); }
            else yield return CheckBerry(atk, playerSide);
        }

        IEnumerator EnemyFainted()
        {
            var foe = Enemy;
            yield return GiveXp(foe);
            if (trainer != null && enemyIdx + 1 < enemyTeam.Count)
            {
                enemyIdx++;
                fought.Clear(); fought.Add(activeIdx);   // a new foe: only who fights it shares its XP
                save.MarkSeen(Enemy.speciesId);
                dispEnemyHp = Enemy.hp;
                enemyIntro = 0; faintE = 0;
                ResetFoeBoosts();
                yield return Say(trainer.D.name + " sent out " + Enemy.Name + "!");
                yield return EntryAbility(false);
                EndTurn();
                yield break;
            }
            yield return BattleWon();
        }

        // XP for beating a foe: the one out now, everyone else who fought it, and Share Ribbon holders
        IEnumerator GiveXp(Creature foe)
        {
            int gain = foe.level * (trainer != null ? 14 : 10) + 5;
            if (!Active.Fainted)
            {
                int g = Active.held == "lucky_charm" ? gain * 3 / 2 : gain;
                yield return Say(Active.Name + " gained " + g + " XP!");
                int lvBefore = Active.level;
                var before = StatsOf(Active);
                foreach (var msg in Active.GainXp(g))
                {
                    dispPlayerHp = Active.hp;
                    yield return Say(msg);
                    if (msg.Contains(" grew to level ")) { Active.AddFriendship(2); yield return ShowStatBox(before, Active); before = StatsOf(Active); }
                }
                // like the games, a MonCub only tries to evolve when it levels up (so stopping it with B sticks)
                if (Active.level > lvBefore && Active.CanEvolve) yield return Evolve(Active);
            }
            // like Gen 5: every MonCub that fought this foe gets the XP too
            for (int i = 0; i < save.party.Count; i++)
            {
                var c = save.party[i];
                if (i == activeIdx || c.Fainted || !fought.Contains(i)) continue;
                int g = c.held == "lucky_charm" ? gain * 3 / 2 : gain;
                yield return Say(c.Name + " gained " + g + " XP!");
                int lv0 = c.level;
                foreach (var msg in c.GainXp(g)) { yield return Say(msg); if (msg.Contains(" grew to level ")) c.AddFriendship(2); }
                if (c.level > lv0 && c.CanEvolve) yield return Evolve(c);
            }
            // MonCubs holding a Share Ribbon learn from watching
            for (int i = 0; i < save.party.Count; i++)
            {
                var c = save.party[i];
                if (i == activeIdx || c.Fainted || c.held != "share_ribbon" || fought.Contains(i)) continue;
                yield return Say(c.Name + " gained " + gain / 2 + " XP from its Share Ribbon!");
                foreach (var msg in c.GainXp(gain / 2)) yield return Say(msg);
            }

        }

        // the last foe is down: rewards, badges, the Champion's title, then back to the world
        IEnumerator BattleWon()
        {
            musicOverride = "victory";
            if (trainer != null)
            {
                var d = trainer.D;
                yield return Say("You defeated " + d.name + "!");
                yield return Say(d.name + ": \"" + d.defeat + "\"");
                if (!save.defeated.Contains(d.id)) save.defeated.Add(d.id);
                if (pairOf != null) foreach (var pn in pairOf) if (!save.defeated.Contains(pn.D.id)) save.defeated.Add(pn.D.id);
                if (!string.IsNullOrEmpty(d.setFlag)) SetFlag(d.setFlag);
                if (d.reward > 0)
                {
                    int r = save.party.Exists(c => c.held == "coin_charm") ? d.reward * 2 : d.reward;
                    save.coins += r;
                    yield return Say("You got " + r + " Coins for winning!");
                }
                if (d.kind == "leader" && d.badge >= 0 && !save.badges.Contains(d.badge))
                {
                    save.badges.Add(d.badge);
                    yield return Say("You received the " + World.BadgeNames[d.badge] + "!");
                    if (save.badges.Count == 1) { save.AddItem("super_orb", 5); yield return Say("The Leader also gave you 5 Super Orbs!"); }
                    if (save.badges.Count == 4) { save.AddItem("ultra_orb", 3); yield return Say("The Leader also gave you 3 Ultra Orbs!"); }
                    if (save.badges.Count == 5 && save.Count("sky_whistle") == 0)
                    {
                        save.AddItem("sky_whistle", 1);
                        yield return Say("The Leader also gave you the Sky Whistle!");
                        yield return Say("Blow it outdoors to fly to any town you've been to. Open the Town Map (N) and pick a town!");
                    }
                    // like Gen 5, every Gym Leader hands over an LM of their type
                    var lm = GymLM(World.Cur.theme);
                    if (lm != null && save.Count(lm.Id) == 0) { save.AddItem(lm.Id, 1); yield return Say("The Leader also gave you " + lm.Name + "!"); }
                }
                if (d.kind == "champion")
                {
                    save.champion = true;
                    SetFlag("champion");
                    endingNext = true;
                    save.AddItem("prime_orb", 1);
                    yield return Say("You are the new MonCub Champion!");
                    yield return Say("Aurora gave you a Prime Orb. It never fails!");
                }
            }
            bool tower = towerRun && trainer == towerFoe;
            EndBattle();
            if (tower) TowerNext();   // the Battle Tower: on to the next opponent
        }

        static ItemData GymLM(string theme)
        {
            if (string.IsNullOrEmpty(theme) || !theme.StartsWith("gym_")) return null;
            string ty = theme.Substring(4);
            ItemData best = null;
            foreach (var d in Items.All)
            {
                if (d.Kind != ItemKind.LM || !Dex.Moves.ContainsKey(d.Move)) continue;
                var m = Dex.Moves[d.Move];
                if (!string.Equals(m.Type.ToString(), ty, System.StringComparison.OrdinalIgnoreCase)) continue;
                if (best == null || m.Power > Dex.Moves[best.Move].Power) best = d;
            }
            return best;
        }

        IEnumerator Evolve(Creature c)
        {
            evoFrom = c.speciesId;
            evoTo = c.Species.EvolvesTo;
            string oldName = c.Name;
            yield return Say("What? " + oldName + " is evolving!");
            evolving = true;
            evoT = 0;
            battleText = "...  (B to stop it)";
            while (evoT < 3f)
            {
                if (CancelPressed())   // like Gen 1-5, B stops the evolution
                {
                    evolving = false;
                    yield return Say("Huh? " + oldName + " stopped evolving!");
                    yield break;
                }
                yield return null;
            }
            c.Evolve();
            save.MarkCaught(c.speciesId);
            dispPlayerHp = c.hp;
            evolving = false;
            yield return Say("Congratulations! " + oldName + " evolved into " + c.Species.Name + "!");
        }

        IEnumerator PlayerFainted()
        {
            ResetBoosts();
            if (Active != null) Active.AddFriendship(-2);
            if (save.party.Exists(c => !c.Fainted))
            {
                forcedSwap = true;
                menu = Menu.Swap;
                busy = false;
                battleText = "Choose your next MonCub!";
                yield break;
            }
            if (towerRun) { yield return TowerLost(); yield break; }   // the Battle Tower costs nothing to lose
            if (trainer != null && trainer.D.setFlag == "rival1_done")
            {
                // like Gen 3-5: losing the very first rival battle doesn't send you home, and the story carries on
                yield return Say("Rook: Ha! I won! ...But that was close. Next time it's for real!");
                SetFlag("rival1_done");
                foreach (var p in save.party) p.Heal();
                EndBattle();
                Toast("Your MonCub was healed. Rook ran on ahead toward Route 2!");
                yield break;
            }
            int lost = save.coins / 10;
            save.coins -= lost;
            yield return Say("You have no MonCubs left that can fight!");
            bool home = !save.healMap.StartsWith("center_");   // before your first Rest Center, Mom looks after you, like Gen 3-5
            yield return Say("You dropped " + lost + " Coins and hurried back " + (home ? "home" : "to the Rest Center") + "...");
            foreach (var p in save.party) p.Heal();
            if (trainer != null)
            {
                trainer.Pos = new Vector2Int(trainer.D.x, trainer.D.y);
                trainer.T.position = TileCenter(trainer.Pos);
            }
            EndBattle();
            LoadMap(save.healMap, new Vector2Int(save.healX, save.healY), 0);
            Save();
            Toast(home ? "Mom took care of your team. Everyone feels better!" : "Your team was healed at the Rest Center.");
        }

        // ---------------- items in battle ----------------
        float OrbMultiplier(ItemData it, Creature foe)
        {
            switch (it.Id)
            {
                case "swift_orb": return turnCount <= 1 ? 4f : 1f;
                case "dusk_orb": return World.IsDark ? 3f : 1f;
                case "net_orb":
                    return (foe.Species.Type == ElementType.Water || foe.Species.Type == ElementType.Bug ||
                            (foe.Species.HasType2 && (foe.Species.Type2 == ElementType.Water || foe.Species.Type2 == ElementType.Bug))) ? 3f : 1f;
                case "nest_orb": return Mathf.Max(1f, (41f - foe.level) / 10f);
                case "timer_orb": return Mathf.Min(4f, 1f + turnCount * 0.3f);
                case "repeat_orb": return save.Caught(foe.speciesId) ? 3f : 1f;
                case "deep_orb": return encounterMethod == "surf" || encounterMethod.StartsWith("rod") ? 3.5f : 1f;
                case "lure_orb": return encounterMethod.StartsWith("rod") ? 3f : 1f;
                case "rank_orb":
                    if (Active.level >= foe.level * 4) return 8f;
                    if (Active.level >= foe.level * 2) return 4f;
                    return Active.level > foe.level ? 2f : 1f;
                case "dash_orb": return foe.Species.BaseSpd >= 100 ? 4f : 1f;
                case "weight_orb": return foe.Species.Size >= 1.2f ? 2.5f : 1f;
                case "charm_orb":
                {
                    var a = Active.Species; var f = foe.Species;
                    bool share = a.Type == f.Type || (f.HasType2 && a.Type == f.Type2) || (a.HasType2 && (a.Type2 == f.Type || (f.HasType2 && a.Type2 == f.Type2)));
                    return share ? 3f : 1f;
                }
                case "lunar_orb": return HasType(foe, ElementType.Fairy) || HasType(foe, ElementType.Psychic) ? 3.5f : 1f;
                case "field_orb": return HasType(foe, ElementType.Bug) ? 2f : 1f;
                case "wild_orb": return 1.5f;
                case "dream_orb": return foe.status == "slp" ? 4f : 1f;
                default: return it.OrbBonus;
            }
        }

        static bool HasType(Creature c, ElementType t) { return c.Species.Type == t || (c.Species.HasType2 && c.Species.Type2 == t); }

        IEnumerator ThrowOrb(string orbId)
        {
            busy = true;
            menu = Menu.Main;
            var it = Items.Get(orbId);
            if (trainer != null) { yield return Say("You can't catch another trainer's MonCub!"); EndTurn(); yield break; }
            if (orbId == "safari_orb" && !InSafari) { yield return Say("Safari Orbs only work in the Safari Zone!"); EndTurn(); yield break; }
            if (!save.TakeItem(orbId)) { yield return Say("You don't have any " + it.Name + "s!"); EndTurn(); yield break; }

            var foe = Enemy;
            thrownOrb = orbId;
            battleText = "You threw a " + it.Name + "!";

            float hpFactor = 1f - 0.7f * foe.hp / (float)foe.MaxHp;
            float statusBonus = foe.status == "slp" || foe.status == "frz" ? 2f : foe.status != "" ? 1.5f : 1f;
            float chance = Mathf.Clamp01(foe.Species.CatchRate * hpFactor * 1.6f * OrbMultiplier(it, foe) * statusBonus * (InSafari ? safariCatch : 1f) + 0.05f);
            bool caught = orbId == "prime_orb" || Random.value < chance;
            int wobbles = caught ? 3 : Random.Range(0, 3);

            // like Gen 5: the orb flies in an arc, pops open, pulls the MonCub in as red light,
            // drops and bounces, then wobbles up to three times before it clicks shut or bursts open
            Sfx("throw");
            yield return CatchStep(CatchPhase.Throw, 0.65f);
            Sfx("pop");
            yield return CatchStep(CatchPhase.Absorb, 0.7f);
            Sfx("drop");
            yield return CatchStep(CatchPhase.Drop, 0.8f);
            yield return CatchStep(CatchPhase.Rest, 0.35f);
            for (int i = 0; i < wobbles; i++)
            {
                Sfx("wobble");
                yield return CatchStep(CatchPhase.Wobble, 1.0f);
            }

            if (caught)
            {
                Sfx("click");
                yield return CatchStep(CatchPhase.Click, 1.3f);
                catchPhase = CatchPhase.Caught;
                musicOverride = "victory";
                yield return Say("Gotcha! " + foe.Name + " was caught!");
                if (foe.shiny) yield return Say("Wow! It's a shiny " + foe.Name + "!");
                caughtThisBattle = true;
                if (orbId == "heal_orb") foe.Heal();
                save.caught++;
                bool newEntry = !save.Caught(foe.speciesId);
                save.MarkCaught(foe.speciesId);
                if (newEntry) { Sfx("shiny"); yield return Say(foe.Species.Name + "'s data was added to the MonDex!"); }
                pendingNick = foe;
                if (save.party.Count < 6)
                {
                    save.party.Add(foe);
                    yield return Say(foe.Name + " joined your team!");
                }
                else
                {
                    save.box.Add(foe);
                    yield return Say("Your team is full, so " + foe.Name + " went to your Storage Box.");
                }
                EndBattle();
                yield break;
            }

            Sfx("break");
            yield return CatchStep(CatchPhase.Burst, 0.55f);
            catchPhase = CatchPhase.None;
            yield return Say(wobbles == 0 ? "Oh no! The MonCub broke free!" : wobbles == 1 ? "Aww! It appeared to be caught!" : wobbles == 2 ? "Aargh! Almost had it!" : "Shoot! It was so close, too!");
            if (InSafari) { yield return SafariFoeAct(); yield break; }
            yield return FoeTurn();
        }

        IEnumerator UseBattleItem(string id, int target)
        {
            if (MultiItemPicked(id, target)) yield break;   // in a multi-battle it becomes this MonCub's action
            busy = true;
            menu = Menu.Main;
            var it = Items.Get(id);
            var c = target >= 0 ? save.party[target] : Active;
            if (it.Kind == ItemKind.Battle && it.Stat == "escape")
            {
                if (trainer != null) { yield return Say("You can't run from a trainer battle!"); EndTurn(); yield break; }
                save.TakeItem(id);
                yield return Say("You used the " + it.Name + " and got away safely!");
                EndBattle();
                yield break;
            }
            string msg;
            if (!ApplyItem(it, c, true, out msg)) { yield return Say(msg); EndTurn(); yield break; }
            if (!it.Reusable) save.TakeItem(id);
            if (c == Active) dispPlayerHp = Active.hp;
            yield return Say("You used a " + it.Name + ". " + msg);
            yield return FoeTurn();
        }

        // Shared by battle and the Satchel screen. Returns false (with a reason) if it would do nothing.
        bool ApplyItem(ItemData it, Creature c, bool inBattle, out string msg)
        {
            msg = "";
            switch (it.Kind)
            {
                case ItemKind.Medicine:
                case ItemKind.Berry:
                {
                    if (it.Id == "elixir")
                    {
                        if (c.AllPPFull()) { msg = c.Name + "'s moves already have full PP."; return false; }
                        c.RestorePP(); msg = c.Name + "'s PP was restored!"; return true;
                    }
                    if (c.Fainted) { msg = c.Name + " has fainted. Use a Revive instead."; return false; }
                    bool cures = !string.IsNullOrEmpty(it.Cure) && c.status != "" && (it.Cure == "all" || it.Cure == c.status);
                    bool heals = it.Heal != 0 && c.hp < c.MaxHp;
                    if (!cures && !heals)
                    {
                        msg = it.Heal != 0 ? c.Name + "'s HP is already full." : c.status == "" ? c.Name + " is perfectly healthy." : "That won't help " + c.Name + " right now.";
                        return false;
                    }
                    var parts = new List<string>();
                    if (heals)
                    {
                        int before = c.hp;
                        int amt = it.Heal > 0 ? it.Heal : Mathf.Max(1, c.MaxHp * -it.Heal / 100);
                        c.hp = Mathf.Min(c.MaxHp, c.hp + amt);
                        parts.Add(c.Name + " recovered " + (c.hp - before) + " HP!");
                    }
                    if (cures) { parts.Add(c.Name + " is no longer " + Creature.StatusName(c.status) + "!"); c.status = ""; c.sleepTurns = 0; }
                    msg = string.Join(" ", parts.ToArray());
                    return true;
                }
                case ItemKind.Revive:
                    if (it.AllParty)
                    {
                        bool any = false;
                        foreach (var p in save.party) if (p.Fainted) { p.Heal(); any = true; }
                        msg = any ? "All your fainted MonCubs were revived!" : "None of your MonCubs have fainted.";
                        return any;
                    }
                    if (!c.Fainted) { msg = c.Name + " hasn't fainted."; return false; }
                    c.hp = Mathf.Max(1, c.MaxHp * it.Heal / 100);
                    c.status = "";
                    msg = c.Name + " was revived!";
                    return true;
                case ItemKind.Battle:
                    if (!inBattle) { msg = "That can only be used in battle."; return false; }
                    if (it.Stat == "atk") { stAtk = Mathf.Min(6, stAtk + 2); msg = Active.Name + "'s Attack rose sharply!"; }
                    else if (it.Stat == "def") { stDef = Mathf.Min(6, stDef + 2); msg = Active.Name + "'s Defense rose sharply!"; }
                    else if (it.Stat == "spd") { stSpd = Mathf.Min(6, stSpd + 2); msg = Active.Name + "'s Speed rose sharply!"; }
                    else if (it.Stat == "aim") { aimOn = true; msg = Active.Name + "'s moves won't miss now!"; }
                    else if (it.Stat == "guard") { mistOn = true; msg = "A mist protects your team from stat drops!"; }
                    else { stCrit = Mathf.Min(3, stCrit + 2); msg = Active.Name + " is getting pumped!"; }
                    return true;
                case ItemKind.Vitamin:
                {
                    if (inBattle) { msg = "You can't use that in battle."; return false; }
                    int cur = it.Stat == "hp" ? c.evHp : it.Stat == "atk" ? c.evAtk : it.Stat == "def" ? c.evDef : c.evSpd;
                    if (cur >= 100) { msg = "It won't have any effect on " + c.Name + "."; return false; }
                    int nv = Mathf.Min(100, cur + it.Amount), oldMax = c.MaxHp;
                    if (it.Stat == "hp") c.evHp = nv; else if (it.Stat == "atk") c.evAtk = nv; else if (it.Stat == "def") c.evDef = nv; else c.evSpd = nv;
                    if (!c.Fainted) c.hp = Mathf.Min(c.MaxHp, c.hp + c.MaxHp - oldMax);
                    msg = c.Name + "'s " + (it.Stat == "hp" ? "HP" : StatLabel(it.Stat)) + " went up!";
                    return true;
                }
                case ItemKind.Evolution:
                {
                    if (inBattle) { msg = "You can't use that in battle."; return false; }
                    bool fits = it.Types.Length == 0;
                    foreach (var t in it.Types)
                        if (t == c.Species.Type.ToString() || (c.Species.HasType2 && t == c.Species.Type2.ToString())) fits = true;
                    if (!fits || !c.CanEvolveAtAll || c.Fainted) { msg = "It won't have any effect on " + c.Name + "."; return false; }
                    if (c.held == "still_stone") { msg = c.Name + " is holding a Still Stone, so it won't evolve."; return false; }
                    string oldName = c.Name;
                    c.Evolve();
                    save.MarkCaught(c.speciesId);
                    msg = "What? " + oldName + " evolved into " + c.Name + "!";
                    return true;
                }
                case ItemKind.Treat:
                    if (inBattle) { msg = "You can't use that in battle."; return false; }
                    if (c.level >= 100) { msg = c.Name + " is already at the top level."; return false; }
                    int oldMax2 = c.MaxHp;
                    c.level++;
                    c.xp = 0;
                    c.hp = Mathf.Min(c.MaxHp, c.hp + c.MaxHp - oldMax2);
                    msg = c.Name + " grew to level " + c.level + "!";
                    foreach (var l in c.LearnLevelMoves()) msg += " " + l;
                    if (c.CanEvolve)
                    {
                        string oldName = c.Name;
                        c.Evolve();
                        save.MarkCaught(c.speciesId);
                        msg += " " + oldName + " evolved into " + c.Name + "!";
                    }
                    return true;
                default:
                    msg = "That can't be used right now.";
                    return false;
            }
        }

        IEnumerator TryRun()
        {
            busy = true;
            menu = Menu.Main;
            if (trainer != null) { yield return Say("You can't run from a trainer battle!"); EndTurn(); yield break; }
            var foe = Enemy;
            float chance = Mathf.Clamp(0.7f + 0.02f * (Active.Spd * Stage(stSpd) - foe.Spd), 0.3f, 0.95f);
            if (Active.held == "smoke_bell") chance = 1f;
            if (Random.value < chance)
            {
                yield return Say("You got away safely!");
                EndBattle();
                yield break;
            }
            yield return Say("Couldn't get away!");
            yield return FoeTurn();
        }

        IEnumerator SwapTo(int idx)
        {
            if (format != BattleFormat.Single) { yield return MultiSwapPicked(idx); yield break; }
            bool wasForced = forcedSwap;
            forcedSwap = false;
            busy = true;
            menu = Menu.Main;
            if (!wasForced) yield return Say("Come back, " + Active.Name + "!");
            activeIdx = idx;
            if (!fought.Contains(idx)) fought.Add(idx);
            ResetBoosts();
            dispPlayerHp = Active.hp;
            playerIntro = 0; faintP = 0;
            yield return Say("Go, " + Active.Name + "!");
            yield return EntryAbility(true);
            if (!wasForced) { yield return FoeTurn(); yield break; }
            EndTurn();
        }
    }
}
