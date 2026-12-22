// Port of GameManager.Audio.cs: background music and sound effects. Tunes are composed by ChipMusic
// the first time they're needed (a fraction of a second), then kept.
import { Mathf, Time, GameObject, AudioSource, AudioClip, AudioState } from "./engine.js";
import { World } from "./WorldData.js";
import { ChipMusic } from "./ChipMusic.js";
import { GameManager, Mode } from "./GameManager.js";

const VolumeNames = ["100%", "75%", "50%", "25%", "Off"];

Object.assign(GameManager.prototype, {
  VolumeNames,
  SetupAudio() {
    const go = new GameObject("Music");
    this.musIntro = go.AddComponent(AudioSource);
    this.musLoop = go.AddComponent(AudioSource);
    this.sfxSrc = go.AddComponent(AudioSource);
    this.musLoop.loop = true;
    this.curTrack = ""; this.pendingTrack = ""; this.musicOverride = "";
    this.musFade = 1; this.musFadeSpeed = 3; this.musDuck = 1; this.musDuckNow = 1;
    this.musClips = new Map(); this.sfxClips = new Map(); this.webLoopPending = false;
  },

  ClipsFor(id) {
    if (this.musClips.has(id)) return this.musClips.get(id);
    if (!AudioState.available) return null;
    const t = ChipMusic.Make(id);
    let intro = null;
    if (t.Intro.length > 0) { intro = AudioClip.Create(id + "_intro", t.Intro.length, 1, ChipMusic.Rate); intro.SetData(t.Intro); }
    const loop = AudioClip.Create(id, t.Loop.length, 1, ChipMusic.Rate);
    loop.SetData(t.Loop);
    const c = [intro, loop];
    this.musClips.set(id, c);
    return c;
  },

  WantedTrack() {
    if (this.musicOverride) return this.musicOverride;
    if (this.mode === Mode.Intro) return "intro";
    if (this.mode === Mode.Opening) return "opening";
    if (this.mode === Mode.Title || this.mode === Mode.Name || !this.save) return "title";
    if (this.mode === Mode.Battle) {
      if (this.legendFight) return "battle:legend";
      if (!this.trainer) return "battle:wild";
      const d = this.trainer.D;
      if (d.kind === "leader" || d.kind === "champion") return "battle:leader";
      if (this.IsRival(d)) return "battle:rival";
      if (d.name && (d.name.startsWith("Eventide") || d.name.startsWith("Admin") || d.name.startsWith("Master Vesper"))) return "battle:eventide";
      return "battle:trainer";
    }
    const m = World.Cur;
    if (!m) return this.curTrack;
    if (this.save.surfing && m.kind === "outdoor") return "surf";
    if (this.save.biking && (m.kind === "outdoor" || m.id.startsWith("cave"))) return "bike";
    const th = m.theme || "";
    if (th === "hideout" || th === "spire" || m.id.startsWith("tower")) return "eventide";
    if (th === "cave") return "cave";
    if (m.id.startsWith("dept_")) return "mart";
    if (m.id === "league") return "league";
    if (th.startsWith("gym_")) return "gym";
    if (m.id === "lab") return "lab";
    if (m.id.startsWith("center_")) return "center";
    if (m.id.startsWith("mart_")) return "mart";
    if (m.id.startsWith("route")) return "route:" + th;
    if (m.id.startsWith("house_")) {
      const town = m.id.substring(6, m.id.lastIndexOf("_")), tm = World.Maps.get(town);
      if (tm) return "town:" + tm.id + ":" + tm.theme;
    }
    if (m.kind === "outdoor") return "town:" + m.id + ":" + th;
    return this.curTrack;
  },

  UpdateMusic() {
    if (!this.musLoop) return;
    // browsers only allow sound after the player clicks or presses a key
    if (!AudioState.unlocked) return;
    const want = this.WantedTrack();
    if (want !== this.curTrack) {
      if (this.pendingTrack !== want) { this.pendingTrack = want; this.musFadeSpeed = this.mode === Mode.Battle || want === "victory" ? 12 : 2.5; }
      this.musFade = Mathf.MoveTowards(this.musFade, 0, Time.unscaledDeltaTime * this.musFadeSpeed);
      if (this.musFade <= 0 || this.curTrack === "") {
        const clips = this.ClipsFor(want);
        if (clips) this.StartTrack(want, clips);
        else { this.musIntro.Stop(); this.musLoop.Stop(); }
      }
    } else this.musFade = Mathf.MoveTowards(this.musFade, 1, Time.unscaledDeltaTime * 4);
    this.musDuckNow = Mathf.MoveTowards(this.musDuckNow, this.musDuck, Time.unscaledDeltaTime * 4);
    const v = this.MusicVolume * this.musFade * this.musDuckNow;
    this.musIntro.volume = v; this.musLoop.volume = v;
    this.sfxSrc.volume = this.MusicVolume * 1.1;
  },

  StartTrack(id, clips) {
    this.musIntro.Stop(); this.musLoop.Stop();
    this.curTrack = id; this.pendingTrack = id; this.musFade = 1;
    this.musLoop.clip = clips[1];
    // the loop is scheduled to start the instant the intro ends, so there's no gap
    let at = AudioState.time + 0.05;
    if (clips[0]) { this.musIntro.clip = clips[0]; this.musIntro.PlayScheduled(at); at += clips[0].samples / ChipMusic.Rate; }
    this.musLoop.PlayScheduled(at);
  },

  Sfx(kind) {
    if (!this.sfxSrc || this.MusicVolume <= 0 || !AudioState.unlocked) return;
    let c = this.sfxClips.get(kind);
    if (!c) { const data = ChipMusic.Sfx(kind); c = AudioClip.Create("sfx_" + kind, data.length, 1, ChipMusic.Rate); c.SetData(data); this.sfxClips.set(kind, c); }
    this.sfxSrc.PlayOneShot(c);
  },
});
Object.defineProperty(GameManager.prototype, "MusicVolume", { get() { return !this.save ? 0.8 : ((4 - Mathf.Clamp(this.save.volumeDown, 0, 4)) / 4) * 0.8; } });

export { GameManager };
