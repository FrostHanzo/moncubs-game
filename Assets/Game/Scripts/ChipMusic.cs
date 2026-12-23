using System;
using System.Collections.Generic;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // 8-bit music, written by the game itself. Four channels like an old handheld:
    // two pulse waves (melody + harmony), a triangle (bass) and noise (drums).
    // Every tune is composed from a seed, a style and a mood, so every town and
    // every kind of route gets its own original theme. Plain C# with no Unity
    // calls, so it can run on a background thread.
    // ---------------------------------------------------------------
    public static class ChipMusic
    {
        public const int Rate = 22050;

        public class Track
        {
            public string Id;
            public float[] Intro;   // plays once (may be empty)
            public float[] Loop;    // then loops forever
        }

        public enum Style { Town, Route, Gym, League, Wild, Trainer, Leader, EvilBattle, Legend, Evil, Cave, Surf, Victory, Title, Lab }

        public class Spec
        {
            public Style Style;
            public int Seed;
            public float Bpm;
            public int Key;          // 0 = C ... 11 = B
            public int[] Scale;
            public bool Swing;
            public float MelodyDuty = 0.5f;
            public bool Fanfare;     // starts with a fanfare (victory, the opening)
        }

        // ---------------- scales and chords ----------------
        static readonly int[] Major = { 0, 2, 4, 5, 7, 9, 11 };
        static readonly int[] Minor = { 0, 2, 3, 5, 7, 8, 10 };
        static readonly int[] Dorian = { 0, 2, 3, 5, 7, 9, 10 };
        static readonly int[] Mixo = { 0, 2, 4, 5, 7, 9, 10 };
        static readonly int[] HarmMinor = { 0, 2, 3, 5, 7, 8, 11 };
        static readonly int[] Lydian = { 0, 2, 4, 6, 7, 9, 11 };

        static int Pitch(Spec s, int baseMidi, int degree)
        {
            int oct = (int)Math.Floor(degree / 7.0);
            int d = degree - oct * 7;
            return baseMidi + s.Key + s.Scale[d] + 12 * oct;
        }

        static double Freq(int midi) { return 440.0 * Math.Pow(2.0, (midi - 69) / 12.0); }

        // chord progressions, one chord per bar (scale degrees, 0 = home chord)
        static readonly int[][] MajorProgA =
        {
            new[] { 0, 5, 3, 4, 0, 5, 3, 4 }, new[] { 0, 3, 4, 0, 5, 3, 4, 4 }, new[] { 0, 4, 5, 3, 0, 4, 3, 4 },
            new[] { 3, 4, 0, 5, 3, 4, 0, 0 }, new[] { 0, 2, 3, 4, 0, 2, 3, 4 }, new[] { 0, 0, 3, 3, 4, 4, 0, 4 },
        };
        static readonly int[][] MajorProgB =
        {
            new[] { 3, 3, 0, 0, 3, 3, 4, 4 }, new[] { 5, 3, 0, 4, 5, 3, 1, 4 }, new[] { 3, 4, 2, 5, 1, 4, 0, 4 },
            new[] { 5, 5, 3, 3, 1, 1, 4, 4 },
        };
        static readonly int[][] MinorProgA =
        {
            new[] { 0, 5, 6, 0, 0, 5, 6, 4 }, new[] { 0, 3, 4, 0, 0, 3, 6, 4 }, new[] { 0, 6, 5, 6, 0, 6, 5, 4 },
            new[] { 0, 0, 5, 6, 0, 0, 5, 4 },
        };
        static readonly int[][] MinorProgB =
        {
            new[] { 5, 6, 0, 0, 5, 6, 4, 4 }, new[] { 3, 3, 0, 0, 5, 5, 4, 4 }, new[] { 5, 3, 6, 0, 5, 3, 4, 4 },
        };

        // ---------------- rhythms (2 bars of 16ths: start, length) ----------------
        static readonly int[][] CalmRhythms =
        {
            new[] { 0,4, 4,2, 6,2, 8,6, 14,2, 16,4, 20,4, 24,8 },
            new[] { 0,6, 6,2, 8,4, 12,4, 16,2, 18,2, 20,4, 24,8 },
            new[] { 0,2, 2,2, 4,4, 8,2, 10,2, 12,4, 16,4, 20,4, 24,4, 28,4 },
            new[] { 0,3, 3,3, 6,2, 8,8, 16,3, 19,3, 22,2, 24,4, 28,4 },
            new[] { 0,4, 4,4, 8,2, 10,2, 12,4, 16,6, 22,2, 24,8 },
        };
        static readonly int[][] UpRhythms =
        {
            new[] { 0,2, 2,2, 4,2, 6,2, 8,4, 12,2, 14,2, 16,4, 20,2, 22,2, 24,8 },
            new[] { 0,3, 3,3, 6,2, 8,3, 11,3, 14,2, 16,2, 18,2, 20,2, 22,2, 24,6, 30,2 },
            new[] { 0,2, 2,1, 3,1, 4,2, 6,2, 8,2, 10,2, 12,4, 16,2, 18,2, 20,4, 24,2, 26,2, 28,4 },
            new[] { 0,4, 4,2, 6,4, 10,2, 12,4, 16,2, 18,2, 20,2, 22,2, 24,8 },
            new[] { 0,3, 3,1, 4,2, 6,2, 8,3, 11,1, 12,4, 16,3, 19,1, 20,2, 22,2, 24,8 },
        };
        static readonly int[][] FastRhythms =
        {
            new[] { 0,2, 2,2, 4,1, 5,1, 6,2, 8,2, 10,2, 12,2, 14,2, 16,3, 19,3, 22,2, 24,4, 28,2, 30,2 },
            new[] { 0,1, 1,1, 2,2, 4,2, 6,2, 8,4, 12,2, 14,2, 16,2, 18,2, 20,2, 22,2, 24,6, 30,2 },
            new[] { 0,3, 3,3, 6,2, 8,2, 10,2, 12,2, 14,2, 16,3, 19,3, 22,2, 24,2, 26,2, 28,2, 30,2 },
            new[] { 0,2, 2,2, 4,2, 6,1, 7,1, 8,4, 12,4, 16,2, 18,2, 20,2, 22,2, 24,8 },
        };

        // ---------------- note events ----------------
        enum Ch { Melody, Harmony, Bass, Drum }

        struct Note
        {
            public Ch Ch;
            public double Start, Len;   // seconds
            public int Midi;            // drums: 0 kick, 1 snare, 2 hat, 3 open hat, 4 crash
            public float Vol, Duty;
            public bool Vibrato;
        }

        class Song
        {
            public Spec S;
            public double Step;   // seconds per 16th
            public List<Note> Notes = new List<Note>();
            public double Length;
            public void Add(Ch ch, double startStep, double lenSteps, int midi, float vol, float duty = 0.5f, bool vib = true)
            {
                double st = startStep;
                if (S.Swing && ((int)Math.Round(st) % 4 == 2)) st += 0.33;   // lazy swung 8ths
                Notes.Add(new Note { Ch = ch, Start = st * Step, Len = lenSteps * Step, Midi = midi, Vol = vol, Duty = duty, Vibrato = vib });
            }
        }

        // ---------------- public entry points ----------------
        public static Track Make(string id, Spec spec)
        {
            var intro = new Song { S = spec, Step = 60.0 / spec.Bpm / 4.0 };
            var loop = new Song { S = spec, Step = 60.0 / spec.Bpm / 4.0 };
            Compose(spec, intro, loop);
            return new Track { Id = id, Intro = intro.Length > 0 ? Render(intro) : new float[0], Loop = Render(loop) };
        }

        // Short sound effects (no looping).
        public static float[] Sfx(string kind)
        {
            var s = new Spec { Bpm = 120, Key = 0, Scale = Major };
            var song = new Song { S = s, Step = 0.02 };
            if (kind.StartsWith("cry:")) { AddCry(song, kind); return Render(song, 0.25); }
            switch (kind)
            {
                case "throw":   // a quick rising whoosh
                    for (int i = 0; i < 10; i++) song.Add(Ch.Harmony, i, 1, 60 + i * 3, 0.10f + i * 0.01f, 0.125f, false);
                    break;
                case "pop":     // the orb opens
                    for (int i = 0; i < 6; i++) song.Add(Ch.Melody, i, 1, 72 + i * 4, 0.30f, 0.25f, false);
                    song.Add(Ch.Drum, 0, 3, 3, 0.25f);
                    break;
                case "door":    // a door opening as you walk in
                    song.Add(Ch.Drum, 0, 2, 2, 0.35f); song.Add(Ch.Bass, 1, 3, 45, 0.3f); song.Add(Ch.Melody, 2, 2, 69, 0.08f, 0.5f, false);
                    break;
                case "drop":
                    song.Add(Ch.Bass, 0, 4, 52, 0.5f); song.Add(Ch.Bass, 8, 3, 50, 0.35f); song.Add(Ch.Bass, 14, 2, 48, 0.25f);
                    break;
                case "wobble":  // click-clack
                    song.Add(Ch.Drum, 0, 2, 2, 0.45f); song.Add(Ch.Melody, 0, 2, 64, 0.18f, 0.5f, false);
                    song.Add(Ch.Drum, 9, 2, 2, 0.35f); song.Add(Ch.Melody, 9, 2, 60, 0.15f, 0.5f, false);
                    break;
                case "click":   // caught!
                    song.Add(Ch.Drum, 0, 2, 1, 0.5f);
                    song.Add(Ch.Melody, 3, 6, 84, 0.28f, 0.25f, false); song.Add(Ch.Melody, 9, 6, 91, 0.28f, 0.25f, false);
                    song.Add(Ch.Melody, 15, 14, 96, 0.24f, 0.25f, false);
                    break;
                case "break":   // it broke free
                    song.Add(Ch.Drum, 0, 4, 3, 0.4f);
                    for (int i = 0; i < 6; i++) song.Add(Ch.Melody, i, 1, 84 - i * 5, 0.25f, 0.25f, false);
                    break;
                case "place":   // an orb set down on the healing machine
                    song.Add(Ch.Melody, 0, 1.5, 79, 0.16f, 0.25f, false); song.Add(Ch.Drum, 0, 1, 2, 0.25f);
                    break;
                case "heal":    // the Rest Center healing jingle
                {
                    int[] mel = { 72, 76, 79, 84, 83, 79, 81, 84 };
                    double[] at = { 0, 5, 10, 15, 25, 30, 35, 45 };
                    double[] ln = { 4.5, 4.5, 4.5, 9, 4.5, 4.5, 9, 30 };
                    for (int i = 0; i < mel.Length; i++)
                    {
                        song.Add(Ch.Melody, at[i], ln[i], mel[i], 0.24f, 0.5f, ln[i] > 9);
                        song.Add(Ch.Harmony, at[i], ln[i], mel[i] - (i % 2 == 0 ? 5 : 3), 0.11f, 0.25f, false);
                    }
                    song.Add(Ch.Bass, 0, 14, 48, 0.4f); song.Add(Ch.Bass, 15, 14, 53, 0.4f); song.Add(Ch.Bass, 30, 14, 55, 0.4f); song.Add(Ch.Bass, 45, 30, 48, 0.4f);
                    break;
                }
                case "lowhp":   // the low-HP warning beep
                    song.Add(Ch.Melody, 0, 3, 93, 0.13f, 0.5f, false);
                    song.Add(Ch.Melody, 5, 3, 93, 0.13f, 0.5f, false);
                    break;
                case "shiny":   // sparkle
                    int[] sp = { 88, 95, 100, 93, 98, 103 };
                    for (int i = 0; i < sp.Length; i++) song.Add(Ch.Melody, i * 2.5, 3, sp[i], 0.18f, 0.125f, false);
                    for (int i = 0; i < sp.Length; i++) song.Add(Ch.Harmony, i * 2.5 + 1.2, 2, sp[i] + 7, 0.10f, 0.125f, false);
                    break;
                default:        // menu blip
                    song.Add(Ch.Melody, 0, 2, 84, 0.2f, 0.5f, false);
                    break;
            }
            return Render(song, 0.25);
        }

        // Every MonCub has its own short cry ("cry:<id>:<stage>"): a few quick chirps whose pitch and shape come from its number.
        // Bigger (later-stage) MonCubs sound lower and growl a little.
        static void AddCry(Song song, string kind)
        {
            var parts = kind.Split(':');
            int id = int.Parse(parts[1]), stage = parts.Length > 2 ? int.Parse(parts[2]) : 1;
            var r = new Random(id * 7919 + 13);
            int basePitch = 76 - stage * 6 + r.Next(-5, 6);
            int n = 4 + r.Next(3);
            float duty = r.Next(3) == 0 ? 0.125f : r.Next(2) == 0 ? 0.25f : 0.5f;
            double t = 0, wob = r.NextDouble() * 3;
            for (int i = 0; i < n; i++)
            {
                int len = 2 + r.Next(3);
                int pitch = basePitch + (int)Math.Round(Math.Sin(i * 1.3 + wob) * 6) - (i == n - 1 ? 4 : 0);
                song.Add(Ch.Melody, t, len, pitch, 0.26f, duty, false);
                song.Add(Ch.Harmony, t + 0.5, len, pitch + (r.Next(2) == 0 ? 7 : 12), 0.10f, 0.125f, false);
                t += len * 0.8;
            }
            if (stage >= 2) song.Add(Ch.Drum, 0, 3, 3, 0.12f * stage);
        }

        // ---------------- composing ----------------
        static void Compose(Spec s, Song intro, Song loop)
        {
            var rng = new Random(s.Seed);
            bool minorish = s.Scale == Minor || s.Scale == HarmMinor || s.Scale == Dorian;
            int[] progA = minorish ? MinorProgA[rng.Next(MinorProgA.Length)] : MajorProgA[rng.Next(MajorProgA.Length)];
            int[] progB = minorish ? MinorProgB[rng.Next(MinorProgB.Length)] : MajorProgB[rng.Next(MajorProgB.Length)];

            bool battle = s.Style == Style.Wild || s.Style == Style.Trainer || s.Style == Style.Leader || s.Style == Style.EvilBattle || s.Style == Style.Legend;
            bool calm = s.Style == Style.Town || s.Style == Style.Cave || s.Style == Style.Lab || s.Style == Style.Surf || s.Style == Style.Victory || s.Style == Style.Title;
            int[][] lib = battle ? FastRhythms : calm ? CalmRhythms : UpRhythms;
            int[] rhyA = lib[rng.Next(lib.Length)];
            int[] rhyB = lib[rng.Next(lib.Length)];
            if (rhyB == rhyA) rhyB = lib[(Array.IndexOf(lib, rhyA) + 1) % lib.Length];

            var motifA = MakeContour(rng, rhyA.Length / 2);
            var motifB = MakeContour(rng, rhyB.Length / 2);

            // ---- the intro ----
            if (battle) BattleIntro(s, intro, rng);
            else if (s.Style == Style.Victory || s.Fanfare) FanfareIntro(s, intro);

            // ---- A section (8 bars) + B section (8 bars) ----
            int bar = 0;
            for (int half = 0; half < 2; half++)
            {
                int[] prog = half == 0 ? progA : progB;
                int[] rhy = half == 0 ? rhyA : rhyB;
                int[] motif = half == 0 ? motifA : motifB;
                for (int phrase = 0; phrase < 4; phrase++)
                {
                    int b0 = bar + phrase * 2;
                    bool cadence = phrase == 3;
                    bool vary = phrase == 1 || phrase == 3;
                    WriteMelody(s, loop, rng, rhy, motif, prog[phrase * 2], prog[phrase * 2 + 1], b0, vary, cadence, half == 1);
                }
                for (int b = 0; b < 8; b++)
                {
                    WriteHarmony(s, loop, prog[b], bar + b, rng);
                    WriteBass(s, loop, prog[b], b + 1 < 8 ? prog[b + 1] : (half == 0 ? progB[0] : progA[0]), bar + b);
                    WriteDrums(s, loop, bar + b, b == 7);
                }
                bar += 8;
            }
            loop.Length = bar * 16 * loop.Step;
        }

        // A melody shape: one scale step offset per note, relative to the chord root.
        static int[] MakeContour(Random rng, int n)
        {
            var c = new int[n];
            int cur = new[] { 0, 2, 4, 7 }[rng.Next(4)];
            for (int i = 0; i < n; i++)
            {
                c[i] = cur;
                int r = rng.Next(10);
                int step = r < 3 ? 1 : r < 6 ? -1 : r < 7 ? 2 : r < 8 ? -2 : r < 9 ? 0 : 3;
                cur += step;
                if (cur > 9) cur -= 3;
                if (cur < -3) cur += 3;
            }
            return c;
        }

        static int SnapChordTone(int deg, int chordRoot)
        {
            // nearest of root, third, fifth (in scale steps) to deg
            int best = deg, bestD = 99;
            for (int o = -14; o <= 21; o += 7)
                foreach (int t in new[] { 0, 2, 4 })
                {
                    int cand = chordRoot + t + o;
                    int d = Math.Abs(cand - deg);
                    if (d < bestD) { bestD = d; best = cand; }
                }
            return best;
        }

        static void WriteMelody(Spec s, Song song, Random rng, int[] rhy, int[] motif, int chord1, int chord2, int bar0, bool vary, bool cadence, bool partB)
        {
            int n = rhy.Length / 2;
            float vol = s.Style == Style.Cave || s.Style == Style.Evil ? 0.16f : 0.20f;
            int lastDeg = 7;
            for (int i = 0; i < n; i++)
            {
                int st = rhy[i * 2], len = rhy[i * 2 + 1];
                int chord = st < 16 ? chord1 : chord2;
                int deg = 7 + (chord1 % 7 > 4 ? chord1 % 7 - 7 : chord1 % 7) + motif[i];   // keep it near the middle
                if (vary && i >= n - 3) deg += (i % 2 == 0 ? 1 : -1) * (1 + (bar0 % 3));
                bool strong = st % 8 == 0 || len >= 4;
                if (strong) deg = SnapChordTone(deg, chord);
                if (cadence && i == n - 1) deg = partB ? SnapChordTone(deg, 4) : SnapChordTone(deg, 0);
                while (deg > 13) deg -= 7;
                while (deg < 3) deg += 7;
                lastDeg = deg;
                int midi = Pitch(s, 60, deg);
                double gate = len <= 1 ? 0.9 : len <= 2 ? 0.85 : 0.92;
                song.Add(Ch.Melody, bar0 * 16 + st, len * gate, midi, vol * (strong ? 1f : 0.88f), s.MelodyDuty, len >= 3);
            }
        }

        static void WriteHarmony(Spec s, Song song, int chord, int bar, Random rng)
        {
            int b = bar * 16;
            int r = Pitch(s, 60, chord), t3 = Pitch(s, 60, chord + 2), t5 = Pitch(s, 60, chord + 4), r8 = r + 12;
            switch (s.Style)
            {
                case Style.Town: case Style.Lab: case Style.Title:
                    // gentle broken chord on 8ths
                    int[] seq = { r, t5, t3, t5, r8, t5, t3, t5 };
                    for (int i = 0; i < 8; i++) song.Add(Ch.Harmony, b + i * 2, 1.6, seq[i] - 12, 0.075f, 0.125f, false);
                    break;
                case Style.Victory: case Style.Surf:
                    song.Add(Ch.Harmony, b, 6, t3 - 12, 0.08f, 0.25f, true);
                    song.Add(Ch.Harmony, b + 8, 6, t5 - 12, 0.08f, 0.25f, true);
                    break;
                case Style.Route: case Style.Gym: case Style.League:
                    // bright 16th arpeggio
                    int[] up = { r, t3, t5, r8 };
                    for (int i = 0; i < 16; i++) song.Add(Ch.Harmony, b + i, 0.8, up[(i % 8 < 4 ? i % 4 : 3 - i % 4)], 0.055f, 0.125f, false);
                    break;
                case Style.Cave: case Style.Evil:
                    song.Add(Ch.Harmony, b, 7, t3 - 12, 0.06f, 0.25f, true);
                    song.Add(Ch.Harmony, b + 8, 7, (bar % 2 == 0 ? t5 : r8) - 12, 0.06f, 0.25f, true);
                    break;
                default:
                    // battles: driving 16th arpeggios an octave down
                    int[] arp = { r, r8, t5, t3, r, t5, r8, t5 };
                    for (int i = 0; i < 16; i++) song.Add(Ch.Harmony, b + i, 0.7, arp[i % 8] - 12, 0.06f, 0.25f, false);
                    break;
            }
        }

        static void WriteBass(Spec s, Song song, int chord, int next, int bar)
        {
            int b = bar * 16;
            int r = Pitch(s, 36, chord), f = Pitch(s, 36, chord + 4), o = r + 12;
            int nx = Pitch(s, 36, next);
            float v = 0.42f;
            switch (s.Style)
            {
                case Style.Town: case Style.Lab: case Style.Title: case Style.Victory:
                    song.Add(Ch.Bass, b, 3.5, r, v); song.Add(Ch.Bass, b + 4, 3.5, f, v);
                    song.Add(Ch.Bass, b + 8, 3.5, o, v); song.Add(Ch.Bass, b + 12, 3.5, f, v);
                    break;
                case Style.Surf:
                    song.Add(Ch.Bass, b, 5.5, r, v); song.Add(Ch.Bass, b + 6, 1.5, f, v);
                    song.Add(Ch.Bass, b + 8, 5.5, o, v); song.Add(Ch.Bass, b + 14, 1.5, f, v);
                    break;
                case Style.Route:
                    for (int i = 0; i < 8; i++) song.Add(Ch.Bass, b + i * 2, 1.6, i % 2 == 0 ? r : o, v);
                    break;
                case Style.Gym: case Style.League:
                    song.Add(Ch.Bass, b, 1.8, r, v); song.Add(Ch.Bass, b + 2, 1.8, r, v); song.Add(Ch.Bass, b + 4, 3.5, f, v);
                    song.Add(Ch.Bass, b + 8, 1.8, r, v); song.Add(Ch.Bass, b + 10, 1.8, o, v); song.Add(Ch.Bass, b + 12, 3.5, f, v);
                    break;
                case Style.Cave: case Style.Evil:
                    song.Add(Ch.Bass, b, 7.5, r, v); song.Add(Ch.Bass, b + 8, 3.5, r, v);
                    song.Add(Ch.Bass, b + 12, 3.5, s.Style == Style.Evil ? r + 1 : f, v);
                    break;
                default:
                    // battle: pumping 8ths, walking into the next chord
                    for (int i = 0; i < 8; i++)
                    {
                        int p = i == 7 ? (nx > r ? nx - 1 : nx + 1) : (i % 4 == 2 ? o : r);
                        song.Add(Ch.Bass, b + i * 2, 1.5, p, v);
                    }
                    break;
            }
        }

        // drums: 0 kick, 1 snare, 2 hat, 3 open hat, 4 crash
        static void WriteDrums(Spec s, Song song, int bar, bool fill)
        {
            int b = bar * 16;
            string pat;
            switch (s.Style)
            {
                case Style.Town: case Style.Lab: pat = "k.h.s.h.k.h.s.h."; break;
                case Style.Title: pat = "k...s...k.k.s..."; break;
                case Style.Victory: pat = "k.h.s.h.k.hks.h."; break;
                case Style.Surf: pat = "k..h..s.k..h..s."; break;
                case Style.Route: pat = "k.hhs.hhk.hks.hh"; break;
                case Style.Gym: case Style.League: pat = "k.s.k.s.k.ssk.ss"; break;
                case Style.Cave: pat = "k.......h.......".Substring(0, 16); break;
                case Style.Evil: pat = "k..k..s.k..k..s."; break;
                case Style.Legend: pat = "k.h.h.h.s.h.h.h."; break;
                default: pat = "k.hks.hkk.hks.hs"; break;
            }
            if (fill && s.Style != Style.Cave) pat = pat.Substring(0, 8) + "s.s.ssss";
            float quiet = s.Style == Style.Town || s.Style == Style.Lab || s.Style == Style.Cave ? 0.6f : 1f;
            for (int i = 0; i < 16; i++)
            {
                char c = pat[i];
                if (c == 'k') song.Add(Ch.Drum, b + i, 2, 0, 0.55f * quiet);
                else if (c == 's') song.Add(Ch.Drum, b + i, 2, 1, 0.30f * quiet);
                else if (c == 'h') song.Add(Ch.Drum, b + i, 1, 2, 0.10f * quiet);
            }
            if (bar == 0 && s.Style != Style.Cave && s.Style != Style.Town) song.Add(Ch.Drum, b, 8, 4, 0.18f);
        }

        // The classic "battle!" sting: a fast falling run, then hits on the home note.
        static void BattleIntro(Spec s, Song song, Random rng)
        {
            int top = Pitch(s, 72, 0) + 12;
            for (int i = 0; i < 16; i++)
            {
                int m = top - i;   // chromatic run down
                song.Add(Ch.Melody, i, 0.9, m, 0.18f, 0.5f, false);
                song.Add(Ch.Harmony, i, 0.9, m - 3, 0.09f, 0.25f, false);
            }
            int home = Pitch(s, 60, 0), bassHome = Pitch(s, 36, 0);
            int[] hits = { 16, 19, 22, 24, 28 };
            foreach (int h in hits)
            {
                song.Add(Ch.Melody, h, 1.6, home + 12, 0.2f, 0.5f, false);
                song.Add(Ch.Harmony, h, 1.6, Pitch(s, 60, 4), 0.1f, 0.25f, false);
                song.Add(Ch.Bass, h, 1.6, bassHome, 0.45f);
                song.Add(Ch.Drum, h, 2, h == 16 ? 4 : 1, 0.35f);
            }
            for (int i = 0; i < 4; i++) song.Add(Ch.Drum, 28 + i, 1, 1, 0.22f + i * 0.04f);
            song.Length = 32 * song.Step;
        }

        static void FanfareIntro(Spec s, Song song)
        {
            int[] degs = { 0, 2, 4, 7, 4, 7, 9, 11 };
            for (int i = 0; i < degs.Length; i++)
            {
                song.Add(Ch.Melody, i * 2, 1.8, Pitch(s, 60, degs[i]), 0.2f, 0.5f, false);
                song.Add(Ch.Harmony, i * 2, 1.8, Pitch(s, 60, degs[i] - 2), 0.1f, 0.25f, false);
            }
            song.Add(Ch.Melody, 16, 14, Pitch(s, 72, 0), 0.22f, 0.5f, true);
            song.Add(Ch.Harmony, 16, 14, Pitch(s, 60, 4), 0.1f, 0.25f, true);
            song.Add(Ch.Bass, 16, 14, Pitch(s, 36, 0), 0.45f);
            song.Add(Ch.Drum, 16, 8, 4, 0.25f);
            for (int i = 0; i < 4; i++) song.Add(Ch.Drum, i * 4, 2, 1, 0.25f);
            song.Length = 32 * song.Step;
        }

        // ---------------- the synth ----------------
        static float[] Render(Song song, double tail = 0)
        {
            double len = song.Length > 0 ? song.Length : 0;
            if (len <= 0) foreach (var n in song.Notes) len = Math.Max(len, n.Start + n.Len);
            len += tail;
            int total = Math.Max(1, (int)(len * Rate));
            var buf = new float[total];
            uint lfsr = 0x7FFF;

            foreach (var n in song.Notes)
            {
                int s0 = (int)(n.Start * Rate);
                int count = (int)(n.Len * Rate);
                if (n.Ch == Ch.Drum) count = DrumLen(n.Midi);
                double freq = n.Ch == Ch.Drum ? 0 : Freq(n.Midi);
                double phase = 0;
                for (int i = 0; i < count; i++)
                {
                    int idx = s0 + i;
                    if (idx >= total)
                    {
                        if (song.Length <= 0) break;
                        idx -= total;   // a looping track: wrap the tail of the last notes into the start
                        if (idx >= total) break;
                    }
                    double t = i / (double)Rate;
                    float smp;
                    switch (n.Ch)
                    {
                        case Ch.Drum:
                            smp = Drum(n.Midi, t, ref lfsr, ref phase) * n.Vol;
                            break;
                        case Ch.Bass:
                        {
                            phase += freq / Rate; phase -= Math.Floor(phase);
                            float tri = (float)(phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4);
                            tri = (float)Math.Round(tri * 8) / 8f;   // 4-bit steps like real hardware
                            smp = tri * n.Vol * Env(t, n.Len, 0.004, 0.0, 1f, 0.02);
                            break;
                        }
                        default:
                        {
                            double f = freq;
                            if (n.Vibrato && t > 0.16) f *= 1.0 + 0.005 * Math.Sin(2 * Math.PI * 5.5 * (t - 0.16));
                            phase += f / Rate; phase -= Math.Floor(phase);
                            float sq = phase < n.Duty ? 1f : -1f;
                            float env = n.Ch == Ch.Melody ? Env(t, n.Len, 0.004, 0.18, 0.62f, 0.03) : Env(t, n.Len, 0.003, 0.10, 0.5f, 0.02);
                            smp = sq * n.Vol * env;
                            break;
                        }
                    }
                    buf[idx] += smp;
                }
            }

            // soften the edges a little (a gentle low-pass) and keep it from clipping
            float lp = 0f, a = 0.55f;
            for (int i = 0; i < total; i++)
            {
                lp += a * (buf[i] - lp);
                float x = lp * 0.9f;
                buf[i] = x / (1f + Math.Abs(x) * 0.6f);
            }
            return buf;
        }

        static float Env(double t, double len, double attack, double decay, float sustain, double release)
        {
            float e;
            if (t < attack) e = (float)(t / attack);
            else if (decay > 0 && t < attack + decay) e = 1f - (1f - sustain) * (float)((t - attack) / decay);
            else e = decay > 0 ? sustain : 1f;
            if (t > len) e *= (float)Math.Max(0, 1 - (t - len) / release);
            return e;
        }

        static int DrumLen(int kind)
        {
            switch (kind) { case 0: return (int)(0.12 * Rate); case 1: return (int)(0.11 * Rate); case 2: return (int)(0.035 * Rate); case 3: return (int)(0.14 * Rate); default: return (int)(0.6 * Rate); }
        }

        static float Drum(int kind, double t, ref uint lfsr, ref double phase)
        {
            // 15-bit noise like the old sound chips
            uint bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
            lfsr = (lfsr >> 1) | (bit << 14);
            float noise = (lfsr & 1) == 0 ? 1f : -1f;
            switch (kind)
            {
                case 0:   // kick: a falling triangle "thump"
                {
                    double f = 140 * Math.Exp(-t * 28) + 45;
                    phase += f / Rate; phase -= Math.Floor(phase);
                    float tri = (float)(phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4);
                    return tri * (float)Math.Exp(-t * 18) * 1.1f;
                }
                case 1:   // snare
                {
                    double f = 220 * Math.Exp(-t * 20) + 120;
                    phase += f / Rate; phase -= Math.Floor(phase);
                    float tone = phase < 0.5 ? 0.4f : -0.4f;
                    return (noise * 0.8f + tone * (float)Math.Exp(-t * 40)) * (float)Math.Exp(-t * 26);
                }
                case 2: return noise * (float)Math.Exp(-t * 90);
                case 3: return noise * (float)Math.Exp(-t * 16) * 0.7f;
                default: return noise * (float)Math.Exp(-t * 5) * 0.6f;
            }
        }

        // ---------------- the game's tunes ----------------
        static int Hash(string s) { unchecked { int h = 23; foreach (char c in s) h = h * 31 + c; return h & 0x7FFFFFFF; } }

        // Turns a track id into its musical recipe. Ids: town:<mapId>:<theme>, route:<theme>, gym, league,
        // eventide, cave, surf, lab, title, victory, battle:wild, battle:trainer, battle:leader, battle:eventide, battle:legend
        public static Spec SpecFor(string id)
        {
            var p = id.Split(':');
            int seed = Hash(id);
            var s = new Spec { Seed = seed, Key = seed % 12 > 6 ? seed % 12 - 12 : seed % 12, Scale = Major, Bpm = 120 };   // keys F#..B sit a little lower
            string theme = p.Length > 2 ? p[2] : p.Length > 1 ? p[1] : "";
            switch (p[0])
            {
                case "town":
                    s.Style = Style.Town; s.Bpm = 104 + seed % 14;
                    s.MelodyDuty = seed % 2 == 0 ? 0.5f : 0.25f;
                    if (theme == "snow") { s.Scale = Dorian; s.Bpm = 92; }
                    else if (theme == "marsh") { s.Scale = Minor; s.Bpm = 96; }
                    else if (theme == "volcanic") { s.Scale = Mixo; s.Bpm = 116; }
                    else if (theme == "beach") { s.Swing = true; s.Bpm = 108; }
                    else if (theme == "city") { s.Bpm = 122; s.Scale = seed % 3 == 0 ? Lydian : Major; }
                    else if (theme == "mountain") { s.Scale = Mixo; s.Bpm = 100; }
                    break;
                case "route":
                    s.Style = Style.Route; s.Bpm = 136 + seed % 12; s.MelodyDuty = 0.25f;
                    if (theme == "snow") { s.Scale = Dorian; s.Bpm = 126; }
                    else if (theme == "marsh") { s.Scale = Dorian; }
                    else if (theme == "volcanic") { s.Scale = Mixo; s.Bpm = 148; }
                    else if (theme == "beach") s.Swing = true;
                    break;
                case "gym": s.Style = Style.Gym; s.Bpm = 150; s.Scale = Mixo; s.MelodyDuty = 0.25f; break;
                case "league": s.Style = Style.League; s.Bpm = 138; s.Scale = Major; break;
                case "eventide": s.Style = Style.Evil; s.Bpm = 112; s.Scale = HarmMinor; s.MelodyDuty = 0.25f; break;
                case "cave": s.Style = Style.Cave; s.Bpm = 84; s.Scale = Minor; break;
                case "surf": s.Style = Style.Surf; s.Bpm = 112; s.Swing = true; break;
                case "bike": s.Style = Style.Route; s.Bpm = 164; s.Key = 9; s.Scale = Major; s.MelodyDuty = 0.25f; break;   // riding the Bike: fast and breezy
                case "lab": s.Style = Style.Lab; s.Bpm = 112; break;
                case "center": s.Style = Style.Lab; s.Bpm = 100; s.Scale = Major; s.MelodyDuty = 0.25f; break;
                case "mart": s.Style = Style.Lab; s.Bpm = 120; s.Scale = Lydian; s.MelodyDuty = 0.5f; s.Swing = true; break;   // a bouncy shop tune
                case "intro": s.Style = Style.Lab; s.Bpm = 96; s.Scale = Major; s.MelodyDuty = 0.25f; break;   // Dr. Hazel's gentle welcome
                case "opening": s.Style = Style.League; s.Bpm = 146; s.Key = 2; s.Scale = Major; s.MelodyDuty = 0.5f; s.Fanfare = true; break;   // the Gen 4-style opening: heroic, in D
                case "title": s.Style = Style.Title; s.Bpm = 128; s.Scale = Major; s.MelodyDuty = 0.5f; break;
                case "credits": s.Style = Style.Town; s.Bpm = 100; s.Key = 7; s.Scale = Major; s.MelodyDuty = 0.25f; break;   // the end credits
                case "victory": s.Style = Style.Victory; s.Bpm = 120; s.Scale = Major; s.MelodyDuty = 0.5f; break;
                case "battle":
                    s.MelodyDuty = 0.5f;
                    switch (theme)
                    {
                        case "trainer": s.Style = Style.Trainer; s.Bpm = 176; s.Scale = Minor; break;
                        case "leader": s.Style = Style.Leader; s.Bpm = 184; s.Scale = HarmMinor; break;
                        case "rival": s.Style = Style.Trainer; s.Bpm = 180; s.Key = 9; s.Scale = Dorian; s.MelodyDuty = 0.25f; break;   // Rival Rook's theme
                        case "eventide": s.Style = Style.EvilBattle; s.Bpm = 172; s.Scale = HarmMinor; s.MelodyDuty = 0.25f; break;
                        case "legend": s.Style = Style.Legend; s.Bpm = 150; s.Scale = HarmMinor; break;
                        default: s.Style = Style.Wild; s.Bpm = 168; s.Scale = Minor; break;
                    }
                    break;
                default: s.Style = Style.Town; break;
            }
            return s;
        }

        public static Track Make(string id) { return Make(id, SpecFor(id)); }
    }
}
