using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using Random = UnityEngine.Random;

namespace MonsterGame
{
    // Double, Triple and Rotation Battles, like Gen 5.
    //  - Double: two MonCubs a side. Pick a move and a target for each; "wave"/"storm"/"quake" moves hit every foe for 75%.
    //  - Triple: three a side in a row. The ones on the ends can only reach the foes in front of them and the middle;
    //    "Shift" swaps an end MonCub into the middle.
    //  - Rotation: three a side on a wheel, but only the one at the front fights. Before choosing a move you may rotate
    //    the wheel left or right for free, bringing another MonCub to the front.
    // Each move is played through the same Attack() as a single battle: the attacker and its target are "bound" to the
    // single-battle slots (Active/Enemy), with each MonCub keeping its own stat stages.
    public partial class GameManager
    {
        enum BattleFormat { Single, Double, Triple, Rotation }
        BattleFormat format = BattleFormat.Single;
        bool multiActing;          // a multi-battle turn is running: EndTurn/FoeTurn leave it alone
        bool quietUse;             // the same move hitting a second target: no second "used ..." or animation
        float spreadMult = 1f;     // 0.75 when a move hits more than one foe

        int[] pField = new int[0], eField = new int[0];    // party / enemyTeam index in each field slot (-1: empty)
        int rotP, rotE;                                     // Rotation: which slot is at the front
        float rotAnimP, rotAnimE;                           // the wheel turning (in slots)
        readonly Dictionary<Creature, int[]> mStages = new Dictionary<Creature, int[]>();   // atk, def, spd, crit
        readonly Dictionary<Creature, float> mDisp = new Dictionary<Creature, float>();     // the HP bar, catching up
        readonly HashSet<Creature> mFlinch = new HashSet<Creature>();
        int boundP = -1, boundE = -1;                       // the field slots bound to Active/Enemy right now

        class Command { public string kind; public string move; public int target = -1; public int swapTo = -1; public string item; public int itemTarget = -1; }
        Command[] cmds = new Command[0];
        int cmdSlot;               // whose command is being picked
        int multiReplace = -1;     // a field slot waiting for a replacement after a faint
        bool rotatedThisTurn;
        enum MultiMenu { Main, Fight, Target }
        MultiMenu mMenu = MultiMenu.Main;
        string pickedMove;

        int Slots { get { return format == BattleFormat.Double ? 2 : 3; } }

        static BattleFormat FormatFor(NpcData d)
        {
            switch (d.format)
            {
                case "double": return BattleFormat.Double;
                case "triple": return BattleFormat.Triple;
                case "rotation": return BattleFormat.Rotation;
                default: return BattleFormat.Single;
            }
        }


        // ---------------- two trainers as a team (twins, or two who spot you at once) ----------------
        NpcRt[] pairOf;                                   // the two real trainers, while a pair battle runs
        readonly List<int> eOwner = new List<int>();      // which of the two each foe MonCub belongs to

        NpcRt PartnerOf(NpcRt n)
        {
            if (n.D.partner == 0) return null;
            foreach (var o in npcs) if (o.D.id == n.D.partner && !save.defeated.Contains(o.D.id)) return o;
            return null;
        }

        int AbleCount() { return save.party.FindAll(c => !c.Fainted).Count; }

        // only ordinary trainers team up on the spot (not ones who already fight Triples or Rotations)
        static bool CanTeamUp(NpcRt n) { return n.D.partner == 0 && (string.IsNullOrEmpty(n.D.format) || n.D.format == "double") && n.D.team != null && n.D.team.Length > 0; }

        static string PairName(NpcData a, NpcData b)
        {
            if (a.name.StartsWith("Twins ") && b.name.StartsWith("Twins ")) return "Twins " + a.name.Substring(6) + " & " + b.name.Substring(6);
            return a.name + " & " + b.name;
        }

        void ChallengeAsPair(NpcRt a, NpcRt b)
        {
            if (AbleCount() < 2)
            {
                // like Gen 5's twins: they won't battle you with just one MonCub
                ShowDialog(a.D.name, new[] { "Huh? You've only got one MonCub that can battle?", "We battle two at a time! Come back when you have two." }, null);
                return;
            }
            ShowDialog(a.D.name, a.D.lines, () => ShowDialog(b.D.name, b.D.lines, () => StartPairBattle(a, b)));
        }

        void StartPairBattle(NpcRt a, NpcRt b)
        {
            var team = new List<TeamSlot>(a.D.team); team.AddRange(b.D.team);
            var d = new NpcData { id = a.D.id, name = PairName(a.D, b.D), kind = "trainer", team = team.ToArray(), format = "double",
                reward = a.D.reward + b.D.reward, badge = -1, lines = new string[0], defeat = a.D.defeat, after = a.D.after,
                cap = a.D.cap, shirt = a.D.shirt, hair = a.D.hair };
            pairOf = new[] { a, b };
            eOwner.Clear();
            for (int k = 0; k < a.D.team.Length; k++) eOwner.Add(0);
            for (int k = 0; k < b.D.team.Length; k++) eOwner.Add(1);
            StartTrainerBattle(new NpcRt { D = d, T = a.T, Sr = a.Sr, Pos = a.Pos, Facing = a.Facing, Sprites = a.Sprites });
        }

        string OwnerName(int k) { return pairOf != null && k >= 0 && k < eOwner.Count ? pairOf[eOwner[k]].D.name : trainer.D.name; }

        // ---------------- setting up ----------------
        void MultiBegin()
        {
            int n = Slots;
            // Gen 5: a trainer won't start a Double/Triple/Rotation battle if you have only one MonCub that can fight
            int able = save.party.FindAll(c => !c.Fainted).Count;
            if (able < 2 || enemyTeam.Count < 2) { format = BattleFormat.Single; StartCoroutine(Intro(trainer.D.name + " sent out " + Enemy.Name + "!")); return; }
            pField = new int[n]; eField = new int[n];
            int k = 0;
            for (int i = 0; i < save.party.Count && k < n; i++) if (!save.party[i].Fainted) pField[k++] = i;
            for (; k < n; k++) pField[k] = -1;
            for (int i = 0; i < n; i++) eField[i] = i < enemyTeam.Count ? i : -1;
            if (pairOf != null) { eField[0] = 0; eField[1] = pairOf[0].D.team.Length; }   // one MonCub from each of the pair
            if (format == BattleFormat.Double) { /* two each */ }
            rotP = rotE = 0; rotAnimP = rotAnimE = 0f;
            mStages.Clear(); mDisp.Clear(); mFlinch.Clear();
            fought.Clear();
            foreach (int pi in pField) if (pi >= 0) fought.Add(pi);
            foreach (var c in save.party) mDisp[c] = c.hp;
            foreach (var c in enemyTeam) mDisp[c] = c.hp;
            boundP = boundE = -1;
            Bind(FirstLiving(true), FirstLiving(false));
        }

        IEnumerator MultiIntro()
        {
            if (format == BattleFormat.Single) yield break;   // fell back to a single battle
            multiActing = true;
            yield return PlayTransition();
            string kind = format == BattleFormat.Double ? "a Double Battle" : format == BattleFormat.Triple ? "a Triple Battle" : "a Rotation Battle";
            if (pairOf != null)
            {
                yield return Say(pairOf[0].D.name + " and " + pairOf[1].D.name + " want to battle!");
                yield return Say(pairOf[0].D.name + " sent out " + FieldMon(false, 0).Name + "!");
                yield return Say(pairOf[1].D.name + " sent out " + FieldMon(false, 1).Name + "!");
            }
            else
            {
                yield return Say(trainer.D.name + " challenges you to " + kind + "!");
                yield return Say(trainer.D.name + " sent out " + Names(false) + "!");
            }
            playerHeld = false; playerIntro = -0.35f;
            yield return Say("Go! " + Names(true) + "!");
            if (battleWeather != "") yield return Say(battleWeather == "rain" ? "Rain is falling." : battleWeather == "sun" ? "The sunlight is harsh." : "Hail is falling.");
            yield return EntryAbilities();
            multiActing = false;
            MultiCommandStart();
        }

        string Names(bool player)
        {
            var names = new List<string>();
            var f = player ? pField : eField;
            for (int i = 0; i < f.Length; i++) { var c = FieldMon(player, i); if (c != null) names.Add(c.Name); }
            if (names.Count <= 1) return names.Count == 1 ? names[0] : "";
            return string.Join(", ", names.GetRange(0, names.Count - 1).ToArray()) + " and " + names[names.Count - 1];
        }

        Creature FieldMon(bool player, int slot)
        {
            var f = player ? pField : eField;
            if (slot < 0 || slot >= f.Length || f[slot] < 0) return null;
            return player ? save.party[f[slot]] : enemyTeam[f[slot]];
        }

        int FirstLiving(bool player)
        {
            var f = player ? pField : eField;
            if (format == BattleFormat.Rotation) { var c = FieldMon(player, player ? rotP : rotE); if (c != null && !c.Fainted) return player ? rotP : rotE; }
            for (int i = 0; i < f.Length; i++) { var c = FieldMon(player, i); if (c != null && !c.Fainted) return i; }
            return -1;
        }

        // Only these can fight this turn: everyone on the field, or in a Rotation Battle the one at the front
        bool CanAct(bool player, int slot)
        {
            var c = FieldMon(player, slot);
            if (c == null || c.Fainted) return false;
            return format != BattleFormat.Rotation || slot == (player ? rotP : rotE);
        }

        // Triple Battles: the ends can't reach the far end. Rotation: only the front ones face each other.
        bool Reaches(int fromSlot, int toSlot, bool fromPlayer)
        {
            if (format == BattleFormat.Double) return true;
            if (format == BattleFormat.Rotation) return toSlot == (fromPlayer ? rotE : rotP);
            return Mathf.Abs(fromSlot - toSlot) <= 1;
        }

        List<int> Targets(bool attackerPlayer, int fromSlot)
        {
            var list = new List<int>();
            for (int i = 0; i < Slots; i++)
            {
                var c = FieldMon(!attackerPlayer, i);
                if (c != null && !c.Fainted && Reaches(fromSlot, i, attackerPlayer)) list.Add(i);
            }
            return list;
        }

        // moves that sweep the whole field: hit every foe it can reach, for 75%
        static readonly string[] SpreadWords = { "Wave", "Storm", "Rumble", "Landslide", "Howl", "Gale", "Torrent", "Miasma", "Rockfall", "Roar", "Mudslide" };
        static bool IsSpread(MoveData mv)
        {
            if (mv.IsStatus) return false;
            var w = mv.Name.Split(' ');
            return Array.IndexOf(SpreadWords, w[w.Length - 1]) >= 0;
        }

        // ---------------- binding a pair to the single-battle slots ----------------
        int[] StagesOf(Creature c)
        {
            int[] st;
            if (!mStages.TryGetValue(c, out st)) mStages[c] = st = new int[4];
            return st;
        }

        void StoreBound()
        {
            var p = FieldMon(true, boundP); var e = FieldMon(false, boundE);
            if (p != null) { var st = StagesOf(p); st[0] = stAtk; st[1] = stDef; st[2] = stSpd; st[3] = stCrit; if (flinchP) mFlinch.Add(p); }
            if (e != null) { var st = StagesOf(e); st[0] = enAtk; st[1] = enDef; st[2] = enSpd; st[3] = enCrit; if (flinchE) mFlinch.Add(e); }
        }

        void Bind(int pSlot, int eSlot)
        {
            StoreBound();
            if (pSlot >= 0 && pField[pSlot] >= 0) { boundP = pSlot; activeIdx = pField[pSlot]; }
            if (eSlot >= 0 && eField[eSlot] >= 0) { boundE = eSlot; enemyIdx = eField[eSlot]; }
            var p = FieldMon(true, boundP); var e = FieldMon(false, boundE);
            if (p != null) { var st = StagesOf(p); stAtk = st[0]; stDef = st[1]; stSpd = st[2]; stCrit = st[3]; flinchP = mFlinch.Contains(p); dispPlayerHp = p.hp; }
            if (e != null) { var st = StagesOf(e); enAtk = st[0]; enDef = st[1]; enSpd = st[2]; enCrit = st[3]; flinchE = mFlinch.Contains(e); dispEnemyHp = e.hp; }
        }

        float SpeedOf(Creature c)
        {
            float s = c.Spd * Stage(StagesOf(c)[2]);
            if (c.status == "par") s *= 0.5f;
            if (c.Ability == "swift") s *= 1.2f;
            return s;
        }

        // ---------------- choosing commands ----------------
        void MultiCommandStart()
        {
            if (cmds.Length != Slots) cmds = new Command[Slots];
            for (int i = 0; i < cmds.Length; i++) cmds[i] = null;
            rotatedThisTurn = false;
            mFlinch.Clear();
            turnCount++;
            cmdSlot = -1;
            NextCommandSlot(0);
        }

        void NextCommandSlot(int from)
        {
            for (int i = from; i < Slots; i++)
                if (CanAct(true, i)) { cmdSlot = i; Bind(i, -1); mMenu = MultiMenu.Main; menu = Menu.Main; busy = false; battleText = "What will " + FieldMon(true, i).Name + " do?"; return; }
            busy = true;
            StartCoroutine(MultiTurn());
        }

        void PrevCommandSlot()
        {
            for (int i = cmdSlot - 1; i >= 0; i--)
                if (CanAct(true, i)) { cmds[i] = null; cmdSlot = i; Bind(i, -1); mMenu = MultiMenu.Main; menu = Menu.Main; battleText = "What will " + FieldMon(true, i).Name + " do?"; return; }
        }

        void ChooseMove(string move)
        {
            var mv = Dex.Moves[move];
            var t = Targets(true, cmdSlot);
            if (mv.TargetsSelf || IsSpread(mv) || t.Count <= 1 || format == BattleFormat.Rotation)
            {
                cmds[cmdSlot] = new Command { kind = "move", move = move, target = t.Count > 0 ? t[0] : -1 };
                NextCommandSlot(cmdSlot + 1);
                return;
            }
            pickedMove = move;
            mMenu = MultiMenu.Target;
        }

        // Rotation: turn the wheel (free, once a turn) before choosing a move
        void Rotate(int dir)
        {
            if (rotatedThisTurn) return;
            int next = rotP;
            for (int k = 0; k < 3; k++)
            {
                next = (next + dir + 3) % 3;
                var c = FieldMon(true, next);
                if (c != null && !c.Fainted) break;
            }
            if (next == rotP) return;
            rotAnimP += dir;
            rotP = next;
            rotatedThisTurn = true;
            cmdSlot = rotP; Bind(rotP, -1);
            Sfx("click");
            battleText = "The wheel turned! What will " + FieldMon(true, rotP).Name + " do?";
        }

        // Triple: an end MonCub swaps places with the middle one (it uses up its turn)
        bool CanShift(int slot) { return format == BattleFormat.Triple && slot != 1; }

        // the Team menu: switch the MonCub choosing right now for one from the bench
        IEnumerator MultiSwapPicked(int idx)
        {
            if (multiReplace >= 0)
            {
                // replacing a fainted MonCub between turns
                int slot = multiReplace;
                multiReplace = -1;
                forcedSwap = false;
                busy = true; menu = Menu.Main;
                pField[slot] = idx;
                if (!fought.Contains(idx)) fought.Add(idx);
                mStages.Remove(save.party[idx]);
                mDisp[save.party[idx]] = save.party[idx].hp;
                Bind(slot, -1);
                yield return Say("Go, " + save.party[idx].Name + "!");
                yield return ReplaceFainted();
                yield break;
            }
            cmds[cmdSlot] = new Command { kind = "switch", swapTo = idx };
            menu = Menu.Main;
            NextCommandSlot(cmdSlot + 1);
        }

        bool OnField(int partyIdx) { return Array.IndexOf(pField, partyIdx) >= 0; }

        // ---------------- the turn ----------------
        class Act { public bool player; public int slot; public Command c; public int prio; public float spd; }

        IEnumerator MultiTurn()
        {
            multiActing = true;
            busy = true;
            var acts = new List<Act>();
            for (int i = 0; i < Slots; i++) if (cmds[i] != null && CanAct(true, i))
                {
                    var cm = cmds[i];
                    int pr = cm.kind == "move" ? Dex.Moves[cm.move].Priority : 6;
                    acts.Add(new Act { player = true, slot = i, c = cm, prio = pr, spd = SpeedOf(FieldMon(true, i)) });
                }
            // the foes decide: a Rotation trainer sometimes turns its wheel to a better matchup first
            if (format == BattleFormat.Rotation && Random.value < 0.3f) yield return FoeRotate();
            for (int j = 0; j < Slots; j++)
            {
                if (!CanAct(false, j)) continue;
                var foe = FieldMon(false, j);
                var reach = Targets(false, j);
                if (reach.Count == 0) continue;
                int tgt = reach[Random.Range(0, reach.Count)];
                Bind(-1, j);
                string act = FoeAction(foe, FieldMon(true, tgt));
                var cm = act == FoeHealsAction ? new Command { kind = "heal" } : new Command { kind = "move", move = act, target = tgt };
                int pr = cm.kind == "move" ? Dex.Moves[cm.move].Priority : 6;
                acts.Add(new Act { player = false, slot = j, c = cm, prio = pr, spd = SpeedOf(foe) });
            }
            acts.Sort((a, b) => a.prio != b.prio ? b.prio.CompareTo(a.prio) : (Mathf.Approximately(a.spd, b.spd) ? (Random.value < 0.5f ? -1 : 1) : b.spd.CompareTo(a.spd)));

            foreach (var a in acts)
            {
                if (!CanActNow(a)) continue;
                yield return DoAct(a);
                bool over = false;
                yield return HandleFaints(r => over = r);
                if (over) { multiActing = false; yield break; }
            }
            // end of turn: hail, burns, poison, Regrow, held items, berries, for everyone on the field
            for (int side = 0; side < 2; side++)
                for (int i = 0; i < Slots; i++)
                {
                    bool player = side == 0;
                    var c = FieldMon(player, i);
                    if (c == null || c.Fainted) continue;
                    if (player) Bind(i, -1); else Bind(-1, i);
                    yield return EndOfTurnSide(player);
                    StoreBound();
                    bool over = false;
                    yield return HandleFaints(r => over = r);
                    if (over) { multiActing = false; yield break; }
                }
            multiActing = false;
            yield return ReplaceFainted();
        }

        bool CanActNow(Act a)
        {
            var c = FieldMon(a.player, a.slot);
            if (c == null || c.Fainted) return false;
            // in a Rotation Battle the wheel may have turned: only the front one still acts
            if (format == BattleFormat.Rotation && a.slot != (a.player ? rotP : rotE)) return false;
            return true;
        }

        IEnumerator DoAct(Act a)
        {
            var c = a.c;
            if (c.kind == "switch")
            {
                var old = FieldMon(true, a.slot);
                yield return Say("Come back, " + old.Name + "!");
                pField[a.slot] = c.swapTo;
                var nw = save.party[c.swapTo];
                if (!fought.Contains(c.swapTo)) fought.Add(c.swapTo);
                mStages.Remove(nw); mDisp[nw] = nw.hp;
                Bind(a.slot, -1);
                yield return Say("Go, " + nw.Name + "!");
                yield break;
            }
            if (c.kind == "shift")
            {
                int t = pField[1]; pField[1] = pField[a.slot]; pField[a.slot] = t;
                yield return Say(save.party[pField[1]].Name + " moved to the center!");
                yield break;
            }
            if (c.kind == "item")
            {
                Bind(a.slot, -1);
                yield return UseBattleItem(c.item, c.itemTarget);
                yield break;
            }
            if (c.kind == "heal")
            {
                Bind(-1, a.slot);
                yield return FoeHeals();
                StoreBound();
                yield break;
            }
            // a move
            var mv = Dex.Moves[c.move];
            var me = FieldMon(a.player, a.slot);
            if (a.player && c.move != "Struggle") me.UsePP(c.move);
            List<int> targets;
            var reach = Targets(a.player, a.slot);
            if (mv.TargetsSelf || mv.IsStatus && reach.Count == 0) targets = new List<int> { reach.Count > 0 ? reach[0] : -1 };
            else if (IsSpread(mv)) targets = reach;
            else
            {
                int t = c.target;
                var tc = FieldMon(!a.player, t);
                if (tc == null || tc.Fainted || !reach.Contains(t)) t = reach.Count > 0 ? reach[Random.Range(0, reach.Count)] : -1;
                targets = new List<int> { t };
            }
            if (targets.Count == 0 || (targets[0] < 0 && !mv.TargetsSelf)) { yield return Say(me.Name + " used " + mv.Name + "!"); yield return Say("But there was no target..."); yield break; }
            spreadMult = targets.Count > 1 ? 0.75f : 1f;
            for (int k = 0; k < targets.Count; k++)
            {
                if (a.player) Bind(a.slot, targets[k]); else Bind(targets[k], a.slot);
                var def = a.player ? Enemy : Active;
                if (k > 0 && (def == null || def.Fainted)) continue;
                quietUse = k > 0;
                yield return Attack(a.player ? Active : Enemy, a.player ? Enemy : Active, c.move, a.player);
                quietUse = false;
                StoreBound();
                if (me.Fainted) break;
            }
            spreadMult = 1f;
        }

        IEnumerator FoeRotate()
        {
            int dir = Random.value < 0.5f ? 1 : -1;
            int next = rotE;
            for (int k = 0; k < 3; k++)
            {
                next = (next + dir + 3) % 3;
                var c = FieldMon(false, next);
                if (c != null && !c.Fainted) break;
            }
            if (next == rotE) yield break;
            rotAnimE += dir; rotE = next;
            Sfx("click");
            yield return Say(trainer.D.name + " turned the wheel! " + FieldMon(false, rotE).Name + " is at the front!");
        }

        // after every action: anyone who fainted leaves the field. The foe sends in its next one straight away;
        // you pick yours once the turn is over. Reports whether the battle has ended.
        IEnumerator HandleFaints(Action<bool> over)
        {
            for (int j = 0; j < Slots; j++)
            {
                var foe = FieldMon(false, j);
                if (foe == null || !foe.Fainted) continue;
                Bind(FirstLiving(true), j);
                if (Active != null && !Active.Fainted) yield return GiveXp(foe);
                int owner = pairOf != null ? eOwner[eField[j]] : 0;
                eField[j] = -1;
                faintE = 0;
                // the next one from the trainer's bench (in a pair battle, from the same trainer)
                int next = -1;
                for (int k = 0; k < enemyTeam.Count; k++)
                    if (!enemyTeam[k].Fainted && Array.IndexOf(eField, k) < 0 && (pairOf == null || eOwner[k] == owner)) { next = k; break; }
                if (next >= 0)
                {
                    eField[j] = next;
                    mDisp[enemyTeam[next]] = enemyTeam[next].hp;
                    save.MarkSeen(enemyTeam[next].speciesId);
                    Bind(-1, j);
                    yield return Say(OwnerName(next) + " sent out " + enemyTeam[next].Name + "!");
                    fought.Clear(); for (int i = 0; i < Slots; i++) if (pField[i] >= 0 && !save.party[pField[i]].Fainted) fought.Add(pField[i]);
                }
                else if (format == BattleFormat.Rotation && j == rotE)
                {
                    int alive = FirstLivingAny(false);
                    if (alive >= 0) { rotE = alive; rotAnimE += 1; }
                }
            }
            if (enemyTeam.TrueForAll(c => c.Fainted))
            {
                Bind(FirstLiving(true) >= 0 ? FirstLiving(true) : 0, -1);
                enemyIdx = enemyTeam.Count - 1;
                multiActing = false;
                yield return BattleWon();
                over(true);
                yield break;
            }
            for (int i = 0; i < Slots; i++)
            {
                var c = FieldMon(true, i);
                if (c == null || !c.Fainted || mGone.Contains(c)) continue;
                mGone.Add(c);
                c.AddFriendship(-2);
                faintP = 0;
            }
            if (!save.party.Exists(c => !c.Fainted))
            {
                multiActing = false;
                yield return PlayerFainted();   // no one left: back to the Rest Center
                over(true);
                yield break;
            }
            over(false);
        }
        readonly HashSet<Creature> mGone = new HashSet<Creature>();

        int FirstLivingAny(bool player)
        {
            for (int i = 0; i < Slots; i++) { var c = FieldMon(player, i); if (c != null && !c.Fainted) return i; }
            return -1;
        }

        // between turns: fill each empty slot from the bench (you choose), then the next turn starts
        IEnumerator ReplaceFainted()
        {
            for (int i = 0; i < Slots; i++)
            {
                var c = FieldMon(true, i);
                bool empty = c == null || c.Fainted;
                if (!empty) continue;
                bool bench = false;
                for (int k = 0; k < save.party.Count; k++) if (!save.party[k].Fainted && !OnField(k)) bench = true;
                if (!bench)
                {
                    if (c != null) pField[i] = -1;
                    continue;
                }
                multiReplace = i;
                forcedSwap = true;
                menu = Menu.Swap;
                busy = false;
                battleText = "Choose a MonCub to send out!";
                yield break;   // MultiSwapPicked carries on from here
            }
            // Rotation: if the front one is down, the wheel turns to someone who can fight
            if (format == BattleFormat.Rotation && (FieldMon(true, rotP) == null || FieldMon(true, rotP).Fainted))
            {
                int alive = FirstLivingAny(true);
                if (alive >= 0) { rotAnimP += 1; rotP = alive; }
            }
            mGone.Clear();
            MultiCommandStart();
        }

        IEnumerator EntryAbilities()
        {
            for (int side = 0; side < 2; side++)
                for (int i = 0; i < Slots; i++)
                {
                    bool player = side == 1;
                    var c = FieldMon(player, i);
                    if (c == null || c.Fainted) continue;
                    string a = c.Ability;
                    if (a != "glare" && a != "eerie_aura" && a != "awe") continue;
                    // like Intimidate in Gen 5 doubles: it hits every foe on the field
                    bool first = true;
                    for (int j = 0; j < Slots; j++)
                    {
                        var o = FieldMon(!player, j);
                        if (o == null || o.Fainted) continue;
                        if (player) Bind(i, j); else Bind(j, i);
                        if (first) { yield return Say(SideName(player) + "'s " + c.AbilityName + "!"); first = false; }
                        if (a == "glare" || a == "awe") yield return ChangeStage(!player, "atk", -1);
                        if (a == "eerie_aura" || a == "awe") yield return ChangeStage(!player, "spd", -1);
                        StoreBound();
                    }
                }
        }

        void UpdateMulti()
        {
            foreach (var c in save.party) { float d; if (!mDisp.TryGetValue(c, out d)) d = c.hp; mDisp[c] = Mathf.MoveTowards(d, c.hp, Time.deltaTime * 60f); }
            foreach (var c in enemyTeam) { float d; if (!mDisp.TryGetValue(c, out d)) d = c.hp; mDisp[c] = Mathf.MoveTowards(d, c.hp, Time.deltaTime * 60f); }
            rotAnimP = Mathf.MoveTowards(rotAnimP, 0f, Time.deltaTime * 3f);
            rotAnimE = Mathf.MoveTowards(rotAnimE, 0f, Time.deltaTime * 3f);
            var kb = Keyboard.current;
            if (!busy && format == BattleFormat.Rotation && kb != null && mMenu == MultiMenu.Main && menu == Menu.Main)
            {
                if (kb.qKey.wasPressedThisFrame) Rotate(-1);
                if (kb.eKey.wasPressedThisFrame) Rotate(1);
            }
        }

        // ---------------- drawing (Gen 5 layouts) ----------------
        // where each slot stands: centre x, ground y, size
        Vector3 SlotSpot(bool player, int slot, float ox)
        {
            if (format == BattleFormat.Rotation)
            {
                // a wheel of three: the front one big and bright, the two behind smaller
                int front = player ? rotP : rotE;
                float anim = player ? rotAnimP : rotAnimE;
                float ang = (90f + 120f * (slot - front + anim)) * Mathf.Deg2Rad;
                float cx = player ? ox + 250 : ox + 710, cy = player ? 372 : 228, rx = player ? 120 : 95, ry = player ? 34 : 26;
                float x = cx + Mathf.Cos(ang) * rx, y = cy + Mathf.Sin(ang) * ry;
                float depth = (Mathf.Sin(ang) + 1f) / 2f;      // 1 at the front, 0 at the back
                float size = (player ? 210f : 180f) * Mathf.Lerp(0.55f, 1f, depth);
                return new Vector3(x, y + (player ? 30 : 22), size);
            }
            if (format == BattleFormat.Double)
            {
                return player ? new Vector3(ox + (slot == 0 ? 160 : 340), 410, 190) : new Vector3(ox + (slot == 0 ? 620 : 800), 252, 165);
            }
            return player ? new Vector3(ox + 110 + slot * 140, 412 - (slot == 1 ? 8 : 0), 160) : new Vector3(ox + 580 + slot * 125, 252 - (slot == 1 ? 6 : 0), 135);
        }

        void DrawMultiBattle(float vw)
        {
            float ox = (vw - 960) / 2f;
            DrawBattleScene(vw, ox);
            if (format == BattleFormat.Rotation) { DrawWheel(false, ox); DrawWheel(true, ox); }
            // the back row first so the front overlaps it
            var order = new List<KeyValuePair<bool, int>>();
            for (int i = 0; i < Slots; i++) order.Add(new KeyValuePair<bool, int>(false, i));
            for (int i = 0; i < Slots; i++) order.Add(new KeyValuePair<bool, int>(true, i));
            order.Sort((a, b) => SlotSpot(a.Key, a.Value, ox).y.CompareTo(SlotSpot(b.Key, b.Value, ox).y));
            foreach (var kv in order) DrawSlot(kv.Key, kv.Value, ox, vw);
            DrawFx(vw);
            DrawStatBox(ox);
            // info boxes: foes along the top left, yours along the right, like Gen 5
            for (int j = 0; j < Slots; j++) DrawMiniBox(false, j, new Rect(ox + 14, 14 + j * 54, 300, 50));
            for (int i = 0; i < Slots; i++) DrawMiniBox(true, i, Slots == 2 ? new Rect(ox + 666, 300 + i * 54, 280, 50) : new Rect(ox + 666, 262 + i * 46, 280, 44));
            if (trainer != null)
            {
                GUI.Label(new Rect(ox + 330, 14, 300, 24), "<b>" + trainer.D.name + "</b>  <size=12>" + FormatName() + "</size>", small);
                for (int i = 0; i < enemyTeam.Count; i++)
                {
                    var old = GUI.color;
                    if (enemyTeam[i].Fainted) GUI.color = new Color(0.4f, 0.4f, 0.4f, 1f);
                    GUI.DrawTexture(new Rect(ox + 332 + i * 20, 38, 16, 16), orbTex);
                    GUI.color = old;
                }
            }

            var tb = new Rect(ox + 15, 410, busy ? 930 : 560, 115);
            Panel(tb);
            GUI.Label(new Rect(tb.x + 16, tb.y + 12, tb.width - 32, tb.height - 24), battleText, label);
            if (busy) return;
            DrawMultiMenu(ox, vw);
        }

        string FormatName() { return format == BattleFormat.Double ? "Double Battle" : format == BattleFormat.Triple ? "Triple Battle" : "Rotation Battle"; }

        void DrawWheel(bool player, float ox)
        {
            // the turntable the three stand on
            float cx = player ? ox + 250 : ox + 710, cy = player ? 402 : 250, rx = player ? 160 : 125, ry = player ? 44 : 34;
            var old = GUI.color;
            GUI.color = new Color(1f, 1f, 1f, 0.22f);
            for (int k = 0; k < 24; k++)
            {
                float a = k / 24f * Mathf.PI * 2f + Time.time * 0.2f;
                Dot(new Vector2(cx + Mathf.Cos(a) * rx, cy + Mathf.Sin(a) * ry), 3f, Color.white);
            }
            GUI.color = old;
        }

        void DrawSlot(bool player, int slot, float ox, float vw)
        {
            var c = FieldMon(player, slot);
            if (c == null) return;
            bool bound = player ? slot == boundP : slot == boundE;
            float sink = bound ? (player ? faintP : faintE) : 0f;
            if (c.Fainted && !(sink > 0f && sink < 1f)) return;   // gone, or still sinking out of sight
            var sp = SlotSpot(player, slot, ox);
            float size = sp.z * SizeOf(c) * (player ? SendOutScale(playerIntro) : (trainer != null ? SendOutScale(enemyIntro) : 1f));
            if (size <= 1f) return;
            float bob = Mathf.Sin(Time.time * 2.4f + slot + (player ? 1.5f : 0f)) * 3f;
            float shake = bound && (player ? playerShake : enemyShake) > 0 ? Mathf.Sin(Time.time * 70f) * 6f : 0f;
            var r = new Rect(sp.x - size / 2 + shake, sp.y - size + bob, size, size);
            // a soft shadow on the ground
            var old = GUI.color;
            GUI.color = new Color(0f, 0f, 0f, 0.18f);
            EnsureFxTextures();
            GUI.DrawTexture(new Rect(sp.x - size * 0.32f, sp.y - size * 0.06f, size * 0.64f, size * 0.12f), softDotTex);
            GUI.color = old;
            bool dim = format == BattleFormat.Rotation && slot != (player ? rotP : rotE);
            var tex = player ? Back(c) : Front(c);
            if (bound)
            {
                if (player) { cP = new Vector2(sp.x, sp.y - size / 2); sizePDraw = size; } else { cE = new Vector2(sp.x, sp.y - size / 2); sizeEDraw = size; }
                if (!((player ? playerShake : enemyShake) > 0 && Mathf.Repeat(Time.time * 12f, 1f) < 0.3f))
                {
                    if (dim) GUI.color = new Color(0.7f, 0.7f, 0.8f, 1f);
                    DrawMon(r, tex, !player, sp.y + 4, vw);
                    GUI.color = old;
                }
            }
            else
            {
                GUI.color = dim ? new Color(0.62f, 0.62f, 0.72f, 0.9f) : Color.white;
                GUI.DrawTexture(r, tex);
                GUI.color = old;
            }
            // whose turn it is to choose
            if (player && !busy && slot == cmdSlot)
            {
                float t = Mathf.Repeat(Time.time * 2f, 1f);
                GUI.Label(new Rect(sp.x - 10, r.y - 26 - t * 4, 20, 20), "<color=#FFD54F>▼</color>", label);
            }
        }

        void DrawMiniBox(bool player, int slot, Rect r)
        {
            var c = FieldMon(player, slot);
            if (c == null || c.Fainted) return;
            bool front = format != BattleFormat.Rotation || slot == (player ? rotP : rotE);
            Panel(r);
            if (player && !busy && slot == cmdSlot) Fill(new Rect(r.x, r.y, 4, r.height), new Color(1f, 0.84f, 0.3f));
            var old = GUI.color;
            if (!front) GUI.color = new Color(1f, 1f, 1f, 0.6f);
            GUI.Label(new Rect(r.x + 10, r.y + 2, 200, 24), "<b>" + c.Name + "</b>" + c.GenderTag + "<size=12>" + StatusTag(c.status) + "</size>", small);
            GUI.Label(new Rect(r.x + 225, r.y + 2, 70, 24), "Lv " + c.level, small);
            float d; if (!mDisp.TryGetValue(c, out d)) d = c.hp;
            HpBar(new Rect(r.x + 10, r.yMax - 18, r.width - (player ? 90 : 20), 12), d, c.MaxHp);
            if (player) GUI.Label(new Rect(r.xMax - 78, r.yMax - 24, 74, 24), "<size=12>" + Mathf.CeilToInt(d) + "/" + c.MaxHp + "</size>", small);
            GUI.color = old;
        }

        void DrawMultiMenu(float ox, float vw)
        {
            var me = FieldMon(true, cmdSlot);
            if (me == null) return;
            var mb = new Rect(ox + 590, 410, 355, 115);
            Panel(mb);
            float bwid = 168, bh = 50, x1 = mb.x + 6, x2 = mb.x + 181, y1 = mb.y + 6, y2 = mb.y + 59;
            bool firstSlot = true;
            for (int i = 0; i < cmdSlot; i++) if (CanAct(true, i)) firstSlot = false;
            if (menu == Menu.Swap)
            {
                DrawSwapList(new Rect(ox + 590, 40, 355, 360), false);
                if (!forcedSwap && GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) menu = Menu.Main;
                return;
            }
            if (menu == Menu.Bag)
            {
                DrawBag(vw, new Rect(ox + 20, 20, 920, 375));
                if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) { menu = Menu.Main; bagPickTarget = false; }
                return;
            }
            if (menu == Menu.BagTarget)
            {
                DrawSwapList(new Rect(ox + 590, 40, 355, 360), true);
                if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) menu = Menu.Bag;
                return;
            }
            if (mMenu == MultiMenu.Main)
            {
                if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Fight</b>", button))
                {
                    if (me.NoPPLeft()) ChooseMove("Struggle"); else mMenu = MultiMenu.Fight;
                }
                if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Satchel</b>", button)) { OpenBag(true); menu = Menu.Bag; }
                if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Team</b>", button)) menu = Menu.Swap;
                if (CanShift(cmdSlot))
                {
                    if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Shift</b>", button)) { cmds[cmdSlot] = new Command { kind = "shift" }; NextCommandSlot(cmdSlot + 1); }
                }
                else
                {
                    GUI.enabled = !firstSlot;
                    if (GUI.Button(new Rect(x2, y2, bwid, bh), firstSlot ? "<color=#888888>Run</color>" : "<b>Back</b>", button)) PrevCommandSlot();
                    GUI.enabled = true;
                }
                if (format == BattleFormat.Rotation)
                {
                    GUI.enabled = !rotatedThisTurn;
                    // in the message box, under "What will ... do?"
                    if (GUI.Button(new Rect(ox + 31, 470, 170, 42), "\u21BA Rotate (Q)", button)) Rotate(-1);
                    if (GUI.Button(new Rect(ox + 211, 470, 170, 42), "Rotate (E) \u21BB", button)) Rotate(1);
                    GUI.enabled = true;
                }
            }
            else if (mMenu == MultiMenu.Fight)
            {
                var moves = me.KnownMoves();
                Rect[] slots = { new Rect(x1, y1, bwid, bh), new Rect(x2, y1, bwid, bh), new Rect(x1, y2, bwid, bh), new Rect(x2, y2, bwid, bh) };
                for (int i = 0; i < moves.Count; i++)
                {
                    var mv = Dex.Moves[moves[i]];
                    int ppNow = me.PP(moves[i]), ppMax = Creature.MaxPP(moves[i]);
                    string tag = IsSpread(mv) ? " · <color=#80D8FF>hits all</color>" : "";
                    string txt = "<b>" + mv.Name + "</b>\n<size=12>" + mv.Type.ToString().ToUpper() + " · " + (mv.IsStatus ? "status" : mv.Power.ToString()) + tag + " · PP " + ppNow + "/" + ppMax + "</size>";
                    string pick = moves[i];
                    GUI.enabled = ppNow > 0;
                    if (GUI.Button(slots[i], txt, button)) ChooseMove(pick);
                    GUI.enabled = true;
                }
                if (GUI.Button(new Rect(mb.x + mb.width - 70, mb.y - 34, 70, 30), "Back", button)) mMenu = MultiMenu.Main;
            }
            else if (mMenu == MultiMenu.Target)
            {
                var mv = Dex.Moves[pickedMove];
                var t = Targets(true, cmdSlot);
                GUI.Label(new Rect(mb.x, mb.y - 30, 355, 26), "<size=13>Use " + mv.Name + " on which foe?</size>", small);
                for (int k = 0; k < t.Count && k < 3; k++)
                {
                    var foe = FieldMon(false, t[k]);
                    float eff = Dex.Effectiveness(mv.Type, foe.Species);
                    string hint = mv.IsStatus ? "" : eff == 0 ? " <color=#999999>no effect</color>" : eff > 1 ? " <color=#7CFF7C>strong!</color>" : eff < 1 ? " <color=#FF9A9A>weak</color>" : "";
                    var r = t.Count <= 2 ? new Rect(k == 0 ? x1 : x2, y1, bwid, bh) : new Rect(mb.x + 6 + k * 116, y1, 112, bh);
                    int pick = t[k];
                    if (GUI.Button(r, "<b>" + foe.Name + "</b>\n<size=12>" + hint + "</size>", button))
                    {
                        cmds[cmdSlot] = new Command { kind = "move", move = pickedMove, target = pick };
                        NextCommandSlot(cmdSlot + 1);
                    }
                }
                if (GUI.Button(new Rect(x1, y2, 343, bh), "Back", button)) mMenu = MultiMenu.Fight;
            }
        }

        // a Satchel item picked in a multi-battle: it's this MonCub's action for the turn
        bool MultiItemPicked(string id, int target)
        {
            if (format == BattleFormat.Single || multiActing) return false;
            var it = Items.Get(id);
            if (it != null && it.Kind == ItemKind.Orb) { battleText = "You can't catch a trainer's MonCub!"; menu = Menu.Main; return true; }
            cmds[cmdSlot] = new Command { kind = "item", item = id, itemTarget = target };
            menu = Menu.Main;
            NextCommandSlot(cmdSlot + 1);
            return true;
        }
    }
}
