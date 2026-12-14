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
        bool evolving;
        int evoFrom, evoTo;
        float evoT;
        int stAtk, stDef, stSpd, stCrit;   // your active MonCub's boosts from tonics (reset on switch)

        Creature Enemy { get { return enemyIdx < enemyTeam.Count ? enemyTeam[enemyIdx] : null; } }
        Creature Active { get { return save.party[activeIdx]; } }

        void UpdateBattle()
        {
            var e = Enemy;
            if (e == null) return;
            dispEnemyHp = Mathf.MoveTowards(dispEnemyHp, e.hp, Time.deltaTime * 60f);
            dispPlayerHp = Mathf.MoveTowards(dispPlayerHp, Active.hp, Time.deltaTime * 60f);
            enemyShake = Mathf.Max(0, enemyShake - Time.deltaTime);
            playerShake = Mathf.Max(0, playerShake - Time.deltaTime);
            enemyIntro = Mathf.MoveTowards(enemyIntro, 1f, Time.deltaTime * 2.2f);
            playerIntro = Mathf.MoveTowards(playerIntro, 1f, Time.deltaTime * 2.2f);
            if (evolving) evoT += Time.deltaTime;
        }

        static float Stage(int s) { return s >= 0 ? (2f + s) / 2f : 2f / (2f - s); }

        // A wild MonCub at a high level shows up already evolved.
        static Creature CreateWild(int id, int level)
        {
            int guard = 0;
            while (Dex.Species[id].EvolvesTo >= 0 && level >= Dex.Species[id].EvolveLevel && guard++ < 3) id = Dex.Species[id].EvolvesTo;
            return Creature.Create(id, level);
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
            StartCoroutine(Intro("A wild " + Enemy.Name + " appeared!"));
            return true;
        }

        bool TryWaterBattle(string method)
        {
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
            StartCoroutine(Intro(method == "surf" ? "A wild " + Enemy.Name + " popped out of the water!" : "You hooked a wild " + Enemy.Name + "!"));
            return true;
        }

        void StartTrainerBattle(NpcRt n)
        {
            enemyTeam.Clear();
            foreach (var s in n.D.team) enemyTeam.Add(Creature.Create(s.id, s.level));
            if (enemyTeam.Count == 0) return;
            enemyIdx = 0;
            trainer = n;
            BeginBattle();
            StartCoroutine(Intro(n.D.name + " sent out " + Enemy.Name + "!"));
        }

        void BeginBattle()
        {
            activeIdx = save.party.FindIndex(c => !c.Fainted);
            if (activeIdx < 0) { foreach (var p in save.party) p.Heal(); activeIdx = 0; }
            save.MarkSeen(Enemy.speciesId);
            dispEnemyHp = Enemy.hp;
            dispPlayerHp = Active.hp;
            enemyIntro = 0; playerIntro = 0; faintE = 0; faintP = 0; fx = null;
            menu = Menu.Main;
            forcedSwap = false;
            orbShown = false;
            evolving = false;
            turnCount = 0;
            ResetBoosts();
            busy = true;
            mode = Mode.Battle;
        }

        void ResetBoosts() { stAtk = stDef = stSpd = stCrit = 0; }

        IEnumerator Intro(string first)
        {
            yield return Say(first);
            playerIntro = 0;
            yield return Say("Go, " + Active.Name + "!");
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
            busy = false;
            menu = Menu.Main;
            turnCount++;
            battleText = "What will " + Active.Name + " do?";
        }

        void EndBattle()
        {
            enemyTeam.Clear();
            trainer = null;
            orbShown = false;
            evolving = false;
            busy = false;
            ResetBoosts();
            mode = Mode.World;
            Save();
        }

        static string RandomMove(Creature c)
        {
            var moves = c.KnownMoves();
            return moves[Random.Range(0, moves.Count)];
        }

        string FoeName(Creature c) { return trainer == null ? "Wild " + c.Name : "Foe " + c.Name; }

        // ---------------- turns ----------------
        IEnumerator UseMove(string move)
        {
            busy = true;
            menu = Menu.Main;
            var me = Active;
            var foe = Enemy;
            string foeMove = RandomMove(foe);
            float mySpd = me.Spd * Stage(stSpd);
            bool meFirst = mySpd > foe.Spd || (Mathf.Approximately(mySpd, foe.Spd) && Random.value < 0.5f);

            if (meFirst)
            {
                yield return Attack(me, foe, move, true);
                if (foe.Fainted) { yield return EnemyFainted(); yield break; }
                yield return Attack(foe, me, foeMove, false);
                if (me.Fainted) { yield return PlayerFainted(); yield break; }
            }
            else
            {
                yield return Attack(foe, me, foeMove, false);
                if (me.Fainted) { yield return PlayerFainted(); yield break; }
                yield return Attack(me, foe, move, true);
                if (foe.Fainted) { yield return EnemyFainted(); yield break; }
            }
            EndTurn();
        }

        // The foe gets a free attack (after you use an item, switch, or fail to run).
        IEnumerator FoeTurn()
        {
            yield return Attack(Enemy, Active, RandomMove(Enemy), false);
            if (Active.Fainted) { yield return PlayerFainted(); yield break; }
            EndTurn();
        }

        IEnumerator Attack(Creature atk, Creature def, string moveName, bool playerSide)
        {
            var mv = Dex.Moves[moveName];
            battleText = (playerSide ? atk.Name : FoeName(atk)) + " used " + mv.Name + "!";
            yield return new WaitForSeconds(BattleAnimsOn ? 0.45f : 0f);
            if (!BattleAnimsOn) yield return Say(battleText);
            if (Random.Range(0, 100) >= mv.Accuracy) { yield return Say("But it missed!"); yield break; }
            yield return PlayFx(mv, playerSide);

            float mult = Dex.Effectiveness(mv.Type, def.Species);
            if (mult == 0f) { yield return Say("It doesn't affect " + def.Name + "..."); yield break; }

            float stab = (mv.Type == atk.Species.Type || (atk.Species.HasType2 && mv.Type == atk.Species.Type2)) ? 1.5f : 1f;
            float critChance = playerSide ? new[] { 0.0625f, 0.125f, 0.25f, 0.5f }[Mathf.Clamp(stCrit, 0, 3)] : 0.0625f;
            bool crit = Random.value < critChance;
            float a = atk.Atk * (playerSide ? Stage(stAtk) : 1f);
            float d = def.Def * (playerSide ? 1f : Stage(stDef));
            float baseDmg = ((2f * atk.level / 5f + 2f) * mv.Power * a / Mathf.Max(1f, d)) / 50f + 2f;
            int dmg = Mathf.Max(1, Mathf.RoundToInt(baseDmg * stab * mult * Random.Range(0.85f, 1f) * (crit ? 1.5f : 1f)));
            def.hp = Mathf.Max(0, def.hp - dmg);
            if (playerSide) enemyShake = 0.4f; else playerShake = 0.4f;
            yield return new WaitForSeconds(0.5f);
            if (def.Fainted && BattleAnimsOn) yield return Faint(playerSide);

            if (crit) yield return Say("A critical hit!");
            if (mult > 1f) yield return Say("It's super effective!");
            else if (mult < 1f) yield return Say("It's not very effective...");
            if (def.Fainted) yield return Say(playerSide ? FoeName(def) + " fainted!" : def.Name + " fainted!");
        }

        IEnumerator EnemyFainted()
        {
            var foe = Enemy;
            int gain = foe.level * (trainer != null ? 14 : 10) + 5;
            yield return Say(Active.Name + " gained " + gain + " XP!");
            foreach (var msg in Active.GainXp(gain))
            {
                dispPlayerHp = Active.hp;
                yield return Say(msg);
            }
            if (Active.CanEvolve) yield return Evolve(Active);

            if (trainer != null && enemyIdx + 1 < enemyTeam.Count)
            {
                enemyIdx++;
                save.MarkSeen(Enemy.speciesId);
                dispEnemyHp = Enemy.hp;
                enemyIntro = 0; faintE = 0;
                yield return Say(trainer.D.name + " sent out " + Enemy.Name + "!");
                EndTurn();
                yield break;
            }

            if (trainer != null)
            {
                var d = trainer.D;
                yield return Say("You defeated " + d.name + "!");
                yield return Say(d.name + ": \"" + d.defeat + "\"");
                if (!save.defeated.Contains(d.id)) save.defeated.Add(d.id);
                if (d.reward > 0)
                {
                    save.coins += d.reward;
                    yield return Say("You got " + d.reward + " Coins for winning!");
                }
                if (d.kind == "leader" && d.badge >= 0 && !save.badges.Contains(d.badge))
                {
                    save.badges.Add(d.badge);
                    yield return Say("You received the " + World.BadgeNames[d.badge] + "!");
                    if (save.badges.Count == 1) { save.AddItem("super_orb", 5); yield return Say("The Leader also gave you 5 Super Orbs!"); }
                    if (save.badges.Count == 4) { save.AddItem("ultra_orb", 3); yield return Say("The Leader also gave you 3 Ultra Orbs!"); }
                }
                if (d.kind == "champion")
                {
                    save.champion = true;
                    save.AddItem("prime_orb", 1);
                    yield return Say("You are the new MonCub Champion!");
                    yield return Say("Aurora gave you a Prime Orb. It never fails!");
                }
            }
            EndBattle();
        }

        IEnumerator Evolve(Creature c)
        {
            evoFrom = c.speciesId;
            evoTo = c.Species.EvolvesTo;
            string oldName = c.Name;
            yield return Say("What? " + oldName + " is evolving!");
            evolving = true;
            evoT = 0;
            battleText = "...";
            while (evoT < 3f) yield return null;
            c.Evolve();
            save.MarkCaught(c.speciesId);
            dispPlayerHp = c.hp;
            evolving = false;
            yield return Say("Congratulations! " + oldName + " evolved into " + c.Name + "!");
        }

        IEnumerator PlayerFainted()
        {
            ResetBoosts();
            if (save.party.Exists(c => !c.Fainted))
            {
                forcedSwap = true;
                menu = Menu.Swap;
                busy = false;
                battleText = "Choose your next MonCub!";
                yield break;
            }
            int lost = save.coins / 10;
            save.coins -= lost;
            yield return Say("You have no MonCubs left that can fight!");
            yield return Say("You dropped " + lost + " Coins and hurried back to the Rest Center...");
            foreach (var p in save.party) p.Heal();
            if (trainer != null)
            {
                trainer.Pos = new Vector2Int(trainer.D.x, trainer.D.y);
                trainer.T.position = TileCenter(trainer.Pos);
            }
            EndBattle();
            LoadMap(save.healMap, new Vector2Int(save.healX, save.healY), 0);
            Save();
            Toast("Your team was healed at the Rest Center.");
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
                default: return it.OrbBonus;
            }
        }

        IEnumerator ThrowOrb(string orbId)
        {
            busy = true;
            menu = Menu.Main;
            var it = Items.Get(orbId);
            if (trainer != null) { yield return Say("You can't catch another trainer's MonCub!"); EndTurn(); yield break; }
            if (!save.TakeItem(orbId)) { yield return Say("You don't have any " + it.Name + "s!"); EndTurn(); yield break; }

            var foe = Enemy;
            thrownOrb = orbId;
            yield return Say("You threw a " + it.Name + "!");
            orbShown = true;

            float hpFactor = 1f - 0.7f * foe.hp / (float)foe.MaxHp;
            float chance = Mathf.Clamp01(foe.Species.CatchRate * hpFactor * 1.6f * OrbMultiplier(it, foe) + 0.05f);
            bool caught = orbId == "prime_orb" || Random.value < chance;
            int wobbles = caught ? 3 : Random.Range(0, 3);
            for (int i = 0; i < wobbles; i++) yield return Say("The orb wobbles...");

            if (caught)
            {
                yield return Say("Gotcha! " + foe.Name + " was caught!");
                if (orbId == "heal_orb") foe.Heal();
                save.caught++;
                save.MarkCaught(foe.speciesId);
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

            orbShown = false;
            yield return Say("Oh no! It broke free!");
            yield return FoeTurn();
        }

        IEnumerator UseBattleItem(string id, int target)
        {
            busy = true;
            menu = Menu.Main;
            var it = Items.Get(id);
            var c = target >= 0 ? save.party[target] : Active;
            string msg;
            if (!ApplyItem(it, c, true, out msg)) { yield return Say(msg); EndTurn(); yield break; }
            save.TakeItem(id);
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
                    if (c.Fainted) { msg = c.Name + " has fainted. Use a Revive instead."; return false; }
                    if (c.hp >= c.MaxHp) { msg = c.Name + "'s HP is already full."; return false; }
                    int before = c.hp;
                    c.hp = Mathf.Min(c.MaxHp, c.hp + it.Heal);
                    msg = c.Name + " recovered " + (c.hp - before) + " HP!";
                    return true;
                case ItemKind.Revive:
                    if (!c.Fainted) { msg = c.Name + " hasn't fainted."; return false; }
                    c.hp = Mathf.Max(1, c.MaxHp * it.Heal / 100);
                    msg = c.Name + " was revived!";
                    return true;
                case ItemKind.Battle:
                    if (!inBattle) { msg = "Tonics can only be used in battle."; return false; }
                    if (it.Stat == "atk") { stAtk = Mathf.Min(6, stAtk + 2); msg = Active.Name + "'s Attack rose sharply!"; }
                    else if (it.Stat == "def") { stDef = Mathf.Min(6, stDef + 2); msg = Active.Name + "'s Defense rose sharply!"; }
                    else if (it.Stat == "spd") { stSpd = Mathf.Min(6, stSpd + 2); msg = Active.Name + "'s Speed rose sharply!"; }
                    else { stCrit = Mathf.Min(3, stCrit + 2); msg = Active.Name + " is getting pumped!"; }
                    return true;
                case ItemKind.Treat:
                    if (inBattle) { msg = "You can't use that in battle."; return false; }
                    if (c.level >= 100) { msg = c.Name + " is already at the top level."; return false; }
                    int oldMax = c.MaxHp;
                    c.level++;
                    c.xp = 0;
                    c.hp = Mathf.Min(c.MaxHp, c.hp + c.MaxHp - oldMax);
                    msg = c.Name + " grew to level " + c.level + "!";
                    for (int i = 0; i < c.Species.Moves.Length; i++)
                        if (c.Species.LearnAt[i] == c.level) msg += " It learned " + c.Species.Moves[i] + "!";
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
            bool wasForced = forcedSwap;
            forcedSwap = false;
            busy = true;
            menu = Menu.Main;
            if (!wasForced) yield return Say("Come back, " + Active.Name + "!");
            activeIdx = idx;
            ResetBoosts();
            dispPlayerHp = Active.hp;
            playerIntro = 0; faintP = 0;
            yield return Say("Go, " + Active.Name + "!");
            if (!wasForced) { yield return FoeTurn(); yield break; }
            EndTurn();
        }
    }
}
