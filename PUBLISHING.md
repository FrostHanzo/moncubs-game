# Putting MonCubs online (and keeping it updated)

Every time the game changes on GitHub, GitHub builds it with Unity and uploads the new version to itch.io:

- **Web version**: anyone can play it in their browser at your itch.io page. It's always the latest version.
- **Windows version**: a download on the same page. People who install it through the free itch.io app get updates automatically.

The build recipe is `.github/workflows/publish.yml`. It runs on GitHub's computers, so your PC doesn't need to be on.

## One-time setup (about 15 minutes)

You only do this once. Steps 1–3 need your accounts, so only you can do them.

### 1. Make the itch.io page
1. Sign up at itch.io (free), then go to **Dashboard → Create new project**.
2. Title: **MonCubs**. The page address will be `https://YOURNAME.itch.io/moncubs`.
3. Kind of project: **HTML**. Leave everything else and click **Save** (keep it as a Draft for now).

### 2. Give GitHub permission to upload to itch.io
1. On itch.io: **Settings → API keys → Generate new API key**, then copy it.
2. On GitHub, open the **Pokemon-remake** repo → **Settings → Secrets and variables → Actions**.
3. **New repository secret**: name `BUTLER_API_KEY`, value = the key you copied.
4. Switch to the **Variables** tab → **New repository variable**:
   - `ITCH_USER` = your itch.io username (the YOURNAME part of the address)
   - `ITCH_GAME` = `moncubs`

### 3. Let GitHub use Unity (your free Personal license)
On the same **Secrets** page, add three more secrets:
- `UNITY_EMAIL`: the email you sign in to Unity with
- `UNITY_PASSWORD`: your Unity password. You type it into GitHub's secret box yourself; it's encrypted, and nobody (including Claude) can read it back.
- `UNITY_LICENSE`: open `C:\ProgramData\Unity\Unity_lic.ulf` in Notepad, copy **everything** in it, and paste it here.
  (If that file isn't there, open Unity Hub → **Preferences → Licenses**, make sure your Personal license is active, then look again.)

### 4. Start the first build
1. On GitHub: **Actions** tab → **Build and publish MonCubs** → **Run workflow**.
2. The first build takes about 20–40 minutes; later ones are faster.
3. When it's green, go to your itch.io project → **Edit game**:
   - Under **Uploads**, the `html5` upload: tick **"This file will be played in the browser"**.
   - Embed options: size **960 × 540**, tick **Fullscreen button**.
   - Visibility: **Public**. Save.

That's it. Share `https://YOURNAME.itch.io/moncubs` with anyone.

## After that
- Every change pushed to GitHub (by you or by Claude) builds and uploads automatically. Players get the new version the next time they open the page.
- A newer change cancels a build that's still running, so only the latest version gets built.
- To rebuild by hand: **Actions → Build and publish MonCubs → Run workflow**.
- Each build is also kept for 7 days under **Actions → (the run) → Artifacts**, even before itch.io is set up.

## Good to know
- **Saves**: on the web, each player's save is kept in their own browser. The Windows version saves on their PC.
- **Build minutes**: GitHub gives private repos 2,000 free build minutes a month. Each update uses roughly 15–30 minutes for both versions. If you run low, make the repo public (public repos have no limit), or delete the `StandaloneWindows64` lines in `publish.yml` to build only the web version.
- **Web music**: in the browser, each new tune is composed the first time you hear it, so there may be a tiny pause when you enter a new area.
- **The name**: the game is called **MonCubs** everywhere players see it. Keep "Pokémon" out of the itch.io title and description.
