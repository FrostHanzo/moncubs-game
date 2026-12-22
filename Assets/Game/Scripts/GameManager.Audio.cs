using System.Collections.Generic;
using System.Threading;
using UnityEngine;

namespace MonsterGame
{
    // Background music and sound effects. Every tune is composed by ChipMusic on a background
    // thread the first time it's needed, then kept. Each town has its own theme; routes share a
    // theme by landscape; Gyms, battles, Team Eventide places, surfing and victories each get theirs.
    public partial class GameManager
    {
        AudioSource musIntro, musLoop, sfxSrc;
        string curTrack = "", pendingTrack = "";
        string musicOverride = "";       // e.g. "victory" after winning, until the battle ends
        float musFade = 1f;              // fades the old tune out before the new one starts
        float musFadeSpeed = 3f;
        float musDuck = 1f;              // dips to 0 while the Rest Center healing jingle plays
        float musDuckNow = 1f;
        readonly Dictionary<string, AudioClip[]> musClips = new Dictionary<string, AudioClip[]>();
        readonly Dictionary<string, ChipMusic.Track> musReady = new Dictionary<string, ChipMusic.Track>();   // finished on the worker thread
        readonly HashSet<string> musWorking = new HashSet<string>();
        readonly Dictionary<string, AudioClip> sfxClips = new Dictionary<string, AudioClip>();
        readonly object musLock = new object();

        static readonly string[] VolumeNames = { "100%", "75%", "50%", "25%", "Off" };
        float MusicVolume { get { return save == null ? 0.8f : (4 - Mathf.Clamp(save.volumeDown, 0, 4)) / 4f * 0.8f; } }

        void SetupAudio()
        {
            if (FindFirstObjectByType<AudioListener>() == null) cam.gameObject.AddComponent<AudioListener>();
            var go = new GameObject("Music");
            go.transform.SetParent(transform);
            musIntro = go.AddComponent<AudioSource>();
            musLoop = go.AddComponent<AudioSource>();
            sfxSrc = go.AddComponent<AudioSource>();
            foreach (var s in new[] { musIntro, musLoop, sfxSrc }) { s.playOnAwake = false; s.spatialBlend = 0f; }
            musLoop.loop = true;
            // get the tunes you'll hear first ready early
            Prepare("opening"); Prepare("title");
#if !UNITY_WEBGL || UNITY_EDITOR
            Prepare("battle:wild"); Prepare("battle:trainer");
#endif
        }

        // Starts composing a tune on a background thread (if it isn't already).
        void Prepare(string id)
        {
            if (string.IsNullOrEmpty(id) || musClips.ContainsKey(id)) return;
            lock (musLock)
            {
                if (musReady.ContainsKey(id) || musWorking.Contains(id)) return;
                musWorking.Add(id);
            }
#if UNITY_WEBGL && !UNITY_EDITOR
            // web browsers can't run Unity's background threads: compose it right here instead
            ChipMusic.Track tw = null;
            try { tw = ChipMusic.Make(id); } catch (System.Exception) { }
            lock (musLock) { musWorking.Remove(id); if (tw != null) musReady[id] = tw; }
#else
            ThreadPool.QueueUserWorkItem(_ =>
            {
                ChipMusic.Track t = null;
                try { t = ChipMusic.Make(id); } catch (System.Exception) { }
                lock (musLock) { musWorking.Remove(id); if (t != null) musReady[id] = t; }
            });
#endif
        }

        AudioClip[] ClipsFor(string id)
        {
            AudioClip[] c;
            if (musClips.TryGetValue(id, out c)) return c;
            ChipMusic.Track t;
            lock (musLock) { if (!musReady.TryGetValue(id, out t)) return null; musReady.Remove(id); }
            AudioClip intro = null;
            if (t.Intro.Length > 0) { intro = AudioClip.Create(id + "_intro", t.Intro.Length, 1, ChipMusic.Rate, false); intro.SetData(t.Intro, 0); }
            var loop = AudioClip.Create(id, t.Loop.Length, 1, ChipMusic.Rate, false);
            loop.SetData(t.Loop, 0);
            c = new[] { intro, loop };
            musClips[id] = c;
            return c;
        }

        // Which tune should be playing right now.
        string WantedTrack()
        {
            if (!string.IsNullOrEmpty(musicOverride)) return musicOverride;
            if (mode == Mode.Intro) return "intro";
            if (mode == Mode.Opening) return "opening";
            if (mode == Mode.Title || mode == Mode.Name || save == null) return "title";
            if (mode == Mode.Battle)
            {
                if (legendFight != null) return "battle:legend";
                if (trainer == null) return "battle:wild";
                var d = trainer.D;
                if (d.kind == "leader" || d.kind == "champion") return "battle:leader";
                if (IsRival(d)) return "battle:rival";
                if (d.name != null && (d.name.StartsWith("Eventide") || d.name.StartsWith("Admin") || d.name.StartsWith("Master Vesper"))) return "battle:eventide";
                return "battle:trainer";
            }
            var m = World.Cur;
            if (m == null) return curTrack;
            if (save.surfing && m.kind == "outdoor") return "surf";
            if (save.biking && (m.kind == "outdoor" || m.id.StartsWith("cave"))) return "bike";
            string th = m.theme ?? "";
            if (th == "hideout" || th == "spire" || m.id.StartsWith("tower")) return "eventide";
            if (th == "cave") return "cave";
            if (m.id.StartsWith("dept_")) return "mart";
            if (m.id == "league") return "league";
            if (th.StartsWith("gym_")) return "gym";
            if (m.id == "lab") return "lab";
            if (m.id.StartsWith("center_")) return "center";
            if (m.id.StartsWith("mart_")) return "mart";
            if (m.id.StartsWith("route")) return "route:" + th;
            if (m.id.StartsWith("house_"))
            {
                // houses keep their town's tune playing, like the old games
                string town = m.id.Substring(6, m.id.LastIndexOf('_') - 6);
                MapData tm;
                if (World.Maps.TryGetValue(town, out tm)) return "town:" + tm.id + ":" + tm.theme;
            }
            if (m.kind == "outdoor") return "town:" + m.id + ":" + th;
            return curTrack;
        }

        void UpdateMusic()
        {
            if (musLoop == null) return;
            string want = WantedTrack();
            if (want != curTrack)
            {
                Prepare(want);
                if (pendingTrack != want) { pendingTrack = want; musFadeSpeed = mode == Mode.Battle || want == "victory" ? 12f : 2.5f; }
                // fade the old one out, then start the new one as soon as it's composed
                musFade = Mathf.MoveTowards(musFade, 0f, Time.unscaledDeltaTime * musFadeSpeed);
                if (musFade <= 0f || curTrack == "")
                {
                    var clips = ClipsFor(want);
                    if (clips != null) StartTrack(want, clips);
                    else { musIntro.Stop(); musLoop.Stop(); }
                }
            }
            else musFade = Mathf.MoveTowards(musFade, 1f, Time.unscaledDeltaTime * 4f);
            musDuckNow = Mathf.MoveTowards(musDuckNow, musDuck, Time.unscaledDeltaTime * 4f);
            float v = MusicVolume * musFade * musDuckNow;
            musIntro.volume = v; musLoop.volume = v;
            sfxSrc.volume = MusicVolume * 1.1f;

            // the web version starts the loop itself when the intro ends
            if (webLoopPending && !musIntro.isPlaying) { webLoopPending = false; musLoop.Play(); }

            // prepare where you're likely to go next (on PC, where it's done in the background)
#if !UNITY_WEBGL || UNITY_EDITOR
            if (mode == Mode.World && Time.frameCount % 120 == 0 && World.Cur != null && World.Cur.warps != null)
                foreach (var w in World.Cur.warps)
                {
                    MapData nm;
                    if (World.Maps.TryGetValue(w.to, out nm) && nm.kind == "outdoor") Prepare(nm.id.StartsWith("route") ? "route:" + nm.theme : "town:" + nm.id + ":" + nm.theme);
                }
#endif
        }

        bool webLoopPending;

        void StartTrack(string id, AudioClip[] clips)
        {
            musIntro.Stop(); musLoop.Stop();
            webLoopPending = false;
            curTrack = id;
            pendingTrack = id;
            musFade = 1f;
            musLoop.clip = clips[1];
#if UNITY_WEBGL && !UNITY_EDITOR
            webLoopPending = false;
            if (clips[0] != null) { musIntro.clip = clips[0]; musIntro.Play(); webLoopPending = true; }
            else musLoop.Play();
#else
            double at = AudioSettings.dspTime + 0.05;
            if (clips[0] != null)
            {
                musIntro.clip = clips[0];
                musIntro.PlayScheduled(at);
                at += clips[0].samples / (double)ChipMusic.Rate;
            }
            musLoop.PlayScheduled(at);
#endif
        }

        void Sfx(string kind)
        {
            if (sfxSrc == null || MusicVolume <= 0f) return;
            AudioClip c;
            if (!sfxClips.TryGetValue(kind, out c))
            {
                var data = ChipMusic.Sfx(kind);
                c = AudioClip.Create("sfx_" + kind, data.Length, 1, ChipMusic.Rate, false);
                c.SetData(data, 0);
                sfxClips[kind] = c;
            }
            sfxSrc.PlayOneShot(c);
        }
    }
}
