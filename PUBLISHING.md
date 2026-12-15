# Putting MonCubs online (and keeping it updated)

MonCubs lives on an itch.io page that anyone can open:

- **Web version**: play right in the browser. Players always get the newest version you published.
- **Windows version**: a download on the same page. People who install it with the free itch.io app get your updates automatically.

## Publishing (one click)

In Unity: **MonCubs → Publish to itch.io...** in the top menu, then **Build and publish**.

It builds both versions (a few minutes) and uploads them with **butler**, itch.io's official uploader. To publish an update, pull the latest changes in GitHub Desktop, then click the button again.

## One-time setup

1. **The itch.io page.** In your normal browser, sign in at itch.io and go to https://itch.io/game/new.
   - Title **MonCubs**, Kind of project **HTML**.
   - **Save & view page**. It stays a private draft for now.
2. **Web Build Support for Unity** (needed for the browser version): Unity Hub → **Installs** → the gear on 6.7 → **Add modules** → tick **Web Build Support** → Install.
3. **First publish.** Unity → **MonCubs → Publish to itch.io...**
   - Type your itch.io username. The page name is `moncubs`.
   - Click **Build and publish**.
   - The first time, butler downloads itself and a window opens asking you to **sign in to itch.io**. Do that once and it remembers you.
4. **Finish the page (once).** On itch.io → your project → **Edit game**:
   - Under **Uploads**, on the `html5` file, tick **This file will be played in the browser**.
   - **Embed options**: size **960 × 540**, tick **Fullscreen button**.
   - **Cover image**: upload `Marketing/MonCubs_cover.png` (630 × 500, itch.io's size).
   - **Screenshots**: take a few in the game (Win+Shift+S) and add them; pages with screenshots get more players.
   - **Visibility**: **Public**, then **Save**.

The `Marketing` folder also has `MonCubs_logo.png` (the title lettering, transparent background) for the page header or banner, and `MonCubs_icon.png`. The game uses that icon automatically for its window, the Windows .exe and the itch.io app.

Share `https://YOURNAME.itch.io/moncubs` with anyone.

## Good to know
- **Saves**: on the web, each player's save stays in their own browser. On Windows it's kept on their PC.
- **Builds folder**: the builds go into a `Builds` folder in the project. Git ignores it, so it isn't uploaded to GitHub.
- **Web music**: in the browser each tune is composed the first time you hear it, so there may be a tiny pause entering a new area.
- **Name**: keep "Pokémon" out of the itch.io title and description. The game is **MonCubs**.
- **Cloud builds**: `.github/workflows/publish.yml` is an optional cloud build you start by hand. Unity's free Personal license can only be activated by signing in to Unity Hub, so this usually can't run on GitHub. The Publish button is the way to go.
