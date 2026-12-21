# MonCubs web version: porting progress

Goal: a browser version of MonCubs that plays like the Unity version. It's an installable web app (like Pip's Treehouse), live at **frosthanzo.github.io/moncubs-game**, and every pushed change goes live automatically.
The Unity project stays as it is. Both versions share the data in `Assets/Game/Resources/*.json` (maps, MonCubs, moves, items) and the `Tools/gen_*.py` generators.

## How it's built
- `Web/js/engine.js`: a "mini-Unity" in plain JavaScript with the same names as Unity, so each C# file translates almost line by line.
  - Covers: Mathf, Random, Time, Vector2/3/2Int, Color/Color32, Rect, Texture2D, Sprite, GameObject/Transform/SpriteRenderer, Camera, Keyboard/Mouse, coroutines, IMGUI (GUI.Label/Button/DrawTexture/color/matrix/BeginScrollView/BeginGroup/TextField), GUIStyle, PlayerPrefs (localStorage), Resources (preloaded JSON), AudioSource/AudioClip (Web Audio).
  - **Tested in real Chrome (2026-12-15):** sprites the right way up, tinting, sorting, rich text, a button click and coroutines all work.
- No build step: plain ES modules, served as static files.

## Translation rules (C# -> JS)
- One JS module per C# file, same names: `GameManager.Battle.cs` -> `js/GameManager.Battle.js`. Partial classes become functions added to `GameManager.prototype`.
- Operators become methods: `a + b` -> `a.add(b)`, `a - b` -> `a.sub(b)`, `v * 2` -> `v.mul(2)`, `a == b` for vectors -> `a.eq(b)`.
- `Random.Range(0f, 1f)` (floats) -> `Random.RangeF(0, 1)`. `Random.Range(0, 3)` (ints, max excluded) stays `Random.Range(0, 3)`. **Watch this one:** JS can't tell `1f` from `1`.
- Integer division: C# `a / b` with ints -> `Math.trunc(a / b)` (or `(a / b) | 0`).
- `IEnumerator Foo()` -> `*Foo()`. `yield return null` -> `yield null`. `yield return new WaitForSeconds(t)` -> `yield new WaitForSeconds(t)`. `yield return Say(...)` -> `yield this.Say(...)` (nested generators run to the end).
- `StartCoroutine(Foo())` -> `StartCoroutine(this.Foo())`.
- `new GUIStyle(label) { fontSize = 13 }` -> `GUIStyle.from(label, { fontSize: 13 })`.
- `Color32` / `Color` mix freely in C#. In JS use `toColor32()` / `toColor()` where the type matters (Canvas pixel writes take either).
- `Dictionary<K,V>` -> `Map` (or plain object for string keys). `List<T>` -> array (`Add` -> `push`, `Count` -> `length`, `Contains` -> `includes`, `RemoveAt` -> `splice`).
- `out` parameters -> return an object or array.
- Save files -> `PlayerPrefs` (localStorage key `moncubs.moncubs_save`).

## Checklist
- [x] engine.js (mini-Unity)
- [x] GameData.cs, Items.cs, WorldData.cs -> data modules (+ NetRandom.js, a copy of .NET's System.Random so maps draw identically)
- [x] SpriteFactory.cs, SpriteFactory.Overworld.cs (checked against Unity's output: same pixels, apart from 1/255 colour rounding)
- [x] SpriteFactory.RegionMap.cs
- [x] ChipMusic.cs + GameManager.Audio.cs (same tunes as Unity, sample for sample; each takes well under a second to compose)
- [x] GameManager.cs (start-up, maps, movement, NPCs, dialogue, saving). Battles, Satchel, Mart, MonDex and Town Map show "coming soon" stubs at the bottom of GameManager.js
- [x] GameManager.UI.cs: title, name, starter, HUD, dialog, team, Esc menu, trainer card, save, options
- [x] GameManager.UI.cs: battle screen, Satchel (in battle and on the map)
- [x] GameManager.UI.cs: Mart, MonDex (in GameManager.Extras.js)
- [x] GameManager.Battle.cs, .Fx.cs, .Catch.cs (wild/trainer/Gym battles, every move animation, the Gen 5 catch, evolving, shiny sparkles)
- [x] GameManager.Center.cs (Yes/No box, Nurse Maple) — in GameManager.UI.js
- [x] GameManager.Follow.cs, .Map.cs (in GameManager.Extras.js)
- [x] index.html (loader)
- [ ] Install button + manifest + sw.js (copy from Assets/WebGLTemplates/MonCubs and point it at the JS game)
- [ ] Play-test with Playwright + real Chrome (`/usr/bin/google-chrome`): title, starter, walk, grass battle, catch, Rest Center, Town Map, save/reload
- [ ] Deploy: copy `Web/` + `Assets/Game/Resources/*.json` (into `data/`) to the public **FrostHanzo/moncubs-game** repo, then turn on GitHub Pages (main branch, root)

## Waiting on
- The **moncubs-game** repo has to be created by the owner (github.com/new -> `moncubs-game` -> Public). Claude's GitHub access can't create repos.

## Running it on your computer

The game loads its data with `fetch`, so open it through a little web server, not by double-clicking:

    cd Web
    python -m http.server 8765

then go to http://localhost:8765. (Close the window running the server to stop it.)

## Keeping the data in step with Unity

`Web/data/*.json` are copies of `Assets/Game/Resources/*.json`. After running any of the `Tools/gen_*.py`
scripts, run `python Tools/sync_web_data.py` so the web version gets the same maps, MonCubs and items.
