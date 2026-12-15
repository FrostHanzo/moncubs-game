using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using Debug = UnityEngine.Debug;

// One-click publishing: Unity menu > MonCubs > Publish to itch.io
// Builds the web version and the Windows version, then uploads both to your itch.io page with
// butler (itch.io's official uploader). Players on the page always get the newest version, and
// people using the itch.io app get the Windows update automatically.
public class MonCubsPublisher : EditorWindow
{
    const string PrefUser = "MonCubs.ItchUser", PrefGame = "MonCubs.ItchGame", PrefWeb = "MonCubs.PublishWeb", PrefWin = "MonCubs.PublishWin";
    const string PrefItch = "MonCubs.PublishItch", PrefPages = "MonCubs.PublishPages", PrefPagesDir = "MonCubs.PagesFolder";
    const string ButlerUrl = "https://broth.itch.zone/butler/windows-amd64/LATEST/archive/default";   // itch.io's official download

    string itchUser, itchGame;
    bool doWeb, doWin;
    bool toItch, toPages;  // where the new version goes
    string pagesDir;       // your copy of the moncubs-game repo (GitHub Pages)
    bool skipBuild;      // upload the builds already in the Builds folder (quick retry)
    string status = "";

    const string IconPath = "Assets/Game/Art/MonCubs_icon.png";

    // The game's icon (window, taskbar, the .exe, the itch.io app). Set automatically if none is set yet.
    [InitializeOnLoadMethod]
    static void AutoIcon()
    {
        EditorApplication.delayCall += () =>
        {
            var cur = PlayerSettings.GetIcons(NamedBuildTarget.Unknown, IconKind.Any);
            if (cur == null || cur.Length == 0 || cur[0] == null) ApplyIcon();
        };
    }

    [MenuItem("MonCubs/Use the MonCubs icon", false, 20)]
    static void ApplyIcon()
    {
        var tex = AssetDatabase.LoadAssetAtPath<Texture2D>(IconPath);
        if (tex == null) return;
        PlayerSettings.SetIcons(NamedBuildTarget.Unknown, new[] { tex }, IconKind.Any);
        AssetDatabase.SaveAssets();
    }

    [MenuItem("MonCubs/Publish to itch.io...", false, 1)]
    static void Open()
    {
        var w = GetWindow<MonCubsPublisher>(true, "Publish MonCubs", true);
        w.minSize = new Vector2(440, 330);
        w.Show();
    }

    void OnEnable()
    {
        itchUser = EditorPrefs.GetString(PrefUser, "");
        itchGame = EditorPrefs.GetString(PrefGame, "moncubs");
        doWeb = EditorPrefs.GetBool(PrefWeb, true);
        doWin = EditorPrefs.GetBool(PrefWin, true);
        toItch = EditorPrefs.GetBool(PrefItch, true);
        toPages = EditorPrefs.GetBool(PrefPages, true);
        pagesDir = EditorPrefs.GetString(PrefPagesDir, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "moncubs-game"));
    }

    static string ProjectRoot { get { return Path.GetDirectoryName(Application.dataPath); } }
    static string ButlerExe { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MonCubs", "butler", "butler.exe"); } }

    void OnGUI()
    {
        GUILayout.Space(8);
        EditorGUILayout.LabelField("Build MonCubs and put the new version on itch.io.", EditorStyles.wordWrappedLabel);
        GUILayout.Space(8);
        // itch.io addresses are lower case with dashes, so "MTD Games" becomes "mtd-games"
        itchUser = EditorGUILayout.TextField("itch.io username", itchUser).Trim().ToLowerInvariant().Replace(' ', '-');
        itchGame = EditorGUILayout.TextField("Game page name", itchGame).Trim().ToLowerInvariant().Replace(' ', '-');
        if (!string.IsNullOrEmpty(itchUser))
            EditorGUILayout.LabelField("Page:", "https://" + itchUser + ".itch.io/" + itchGame);
        GUILayout.Space(6);
        doWeb = EditorGUILayout.ToggleLeft("Web version (play in the browser)", doWeb);
        doWin = EditorGUILayout.ToggleLeft("Windows download", doWin);
        skipBuild = EditorGUILayout.ToggleLeft("Skip building: upload the last build again (quick retry)", skipBuild);
        GUILayout.Space(6);
        EditorGUILayout.LabelField("Publish to", EditorStyles.boldLabel);
        toItch = EditorGUILayout.ToggleLeft("itch.io page (above)", toItch);
        toPages = EditorGUILayout.ToggleLeft("GitHub Pages: frosthanzo.github.io/moncubs-game (installable web app)", toPages);
        if (toPages) pagesDir = EditorGUILayout.TextField("moncubs-game folder", pagesDir).Trim();
        GUILayout.Space(10);

        GUI.enabled = (toPages || (!string.IsNullOrEmpty(itchUser) && !string.IsNullOrEmpty(itchGame))) && (toItch || toPages) && (doWeb || doWin);
        if (GUILayout.Button("Build and publish", GUILayout.Height(36)))
        {
            EditorPrefs.SetString(PrefUser, itchUser); EditorPrefs.SetString(PrefGame, itchGame);
            EditorPrefs.SetBool(PrefWeb, doWeb); EditorPrefs.SetBool(PrefWin, doWin);
            EditorPrefs.SetBool(PrefItch, toItch); EditorPrefs.SetBool(PrefPages, toPages); EditorPrefs.SetString(PrefPagesDir, pagesDir);
            EditorApplication.delayCall += Publish;
        }
        GUI.enabled = !string.IsNullOrEmpty(itchUser);
        if (GUILayout.Button("Open my game page")) Application.OpenURL("https://" + itchUser + ".itch.io/" + itchGame);
        GUI.enabled = true;

        GUILayout.Space(8);
        if (!string.IsNullOrEmpty(status)) EditorGUILayout.HelpBox(status, MessageType.Info);
        EditorGUILayout.HelpBox("The first time, a window opens to sign in to itch.io (once). Building both versions takes a few minutes.", MessageType.None);
    }

    void Publish()
    {
        try
        {
            ApplyIcon();
            UseWebTemplate();
            if (toItch)
            {
                if (!EnsureButler()) return;
                if (!RunButler("login", true)) { Fail("Couldn't sign in to itch.io. Try again."); return; }
            }
            string pagesNote = "";

            string version = DateTime.Now.ToString("yyyy.MM.dd-HHmm");
            string builds = Path.Combine(ProjectRoot, "Builds");
            var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();

            if (doWeb)
            {
                string dir = Path.Combine(builds, "WebGL");
                bool have = File.Exists(Path.Combine(dir, "index.html"));
                if (!(skipBuild && have) && !Build(scenes, BuildTarget.WebGL, dir)) return;
                if (toPages && !CopyToPages(dir, version, out pagesNote)) return;
                if (toItch && !Push(dir, "html5", version)) return;
            }
            if (doWin)
            {
                string dir = Path.Combine(builds, "Windows");
                bool have = File.Exists(Path.Combine(dir, "MonCubs.exe"));
                if (!(skipBuild && have) && !Build(scenes, BuildTarget.StandaloneWindows64, Path.Combine(dir, "MonCubs.exe"))) return;
                foreach (var d in Directory.GetDirectories(dir).Where(d => d.EndsWith("DoNotShip"))) Directory.Delete(d, true);   // debug files, not for players
                if (toItch && !Push(dir, "windows", version)) return;
            }
            status = "Published version " + version + "!" + (toItch ? " It can take a minute or two to show up on itch.io." : "") + pagesNote;
            Repaint();
            if (toItch && EditorUtility.DisplayDialog("MonCubs published", "Version " + version + " is uploading to itch.io." + pagesNote + "\n\nOpen your itch.io page?", "Open page", "Close"))
                Application.OpenURL("https://" + itchUser + ".itch.io/" + itchGame);
            else if (!toItch) EditorUtility.DisplayDialog("MonCubs published", "Version " + version + " is ready." + pagesNote, "OK");
        }
        catch (Exception e) { Fail("Something went wrong: " + e.Message); Debug.LogException(e); }
        finally { EditorUtility.ClearProgressBar(); }
    }

    // Every web build uses the MonCubs page (Assets/WebGLTemplates/MonCubs): loading screen,
    // Install app button, offline play and automatic updates.
    static void UseWebTemplate()
    {
        if (Directory.Exists(Path.Combine(Application.dataPath, "WebGLTemplates", "MonCubs")))
            PlayerSettings.WebGL.template = "PROJECT:MonCubs";
    }

    // Copies the web build into your moncubs-game folder (the GitHub Pages repo). You then press
    // Commit and Push in GitHub Desktop, and everyone gets the new version.
    bool CopyToPages(string webDir, string version, out string note)
    {
        note = "";
        if (!Directory.Exists(Path.Combine(pagesDir, ".git")))
        {
            Fail("Couldn't find your moncubs-game folder at:\n" + pagesDir + "\n\nClone FrostHanzo/moncubs-game with GitHub Desktop (File > Clone repository) and put its folder in the box.");
            return false;
        }
        // clear the old game files, but keep git's own files and the README
        foreach (var d in Directory.GetDirectories(pagesDir))
            if (!Path.GetFileName(d).StartsWith(".")) Directory.Delete(d, true);
        foreach (var f in Directory.GetFiles(pagesDir))
        {
            var n = Path.GetFileName(f);
            if (!n.StartsWith(".") && n != "README.md") File.Delete(f);
        }
        CopyDir(webDir, pagesDir);
        File.WriteAllText(Path.Combine(pagesDir, ".nojekyll"), "");
        File.WriteAllText(Path.Combine(pagesDir, "version.txt"), version);
        note = "\n\nGitHub Pages: open GitHub Desktop, choose the moncubs-game repository, then click Commit to main and Push origin. Players get the update the next time they open the game.";
        return true;
    }

    static void CopyDir(string from, string to)
    {
        Directory.CreateDirectory(to);
        foreach (var f in Directory.GetFiles(from)) File.Copy(f, Path.Combine(to, Path.GetFileName(f)), true);
        foreach (var d in Directory.GetDirectories(from)) CopyDir(d, Path.Combine(to, Path.GetFileName(d)));
    }

    bool Build(string[] scenes, BuildTarget target, string location)
    {
        status = "Building the " + (target == BuildTarget.WebGL ? "web" : "Windows") + " version...";
        Repaint();
        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = scenes, locationPathName = location, target = target, options = BuildOptions.None });
        if (report.summary.result != BuildResult.Succeeded)
        {
            Fail("The " + target + " build failed. Check the Console for the red error lines."
                 + (target == BuildTarget.WebGL ? "\n\nIf it says the WebGL module is missing: Unity Hub > Installs > 6.7 > gear > Add modules > Web Build Support." : ""));
            return false;
        }
        return true;
    }

    bool Push(string dir, string channel, string version)
    {
        status = "Uploading the " + channel + " version to itch.io...";
        Repaint();
        string args = "push \"" + dir + "\" " + itchUser + "/" + itchGame + ":" + channel + " --userversion " + version;
        if (!RunButler(args, true)) { Fail("The upload to itch.io failed. Check the itch.io username and page name, and that the page exists."); return false; }
        return true;
    }

    // Downloads butler (itch.io's uploader) the first time.
    bool EnsureButler()
    {
        if (File.Exists(ButlerExe)) return true;
        status = "Downloading butler (itch.io's uploader)...";
        Repaint();
        EditorUtility.DisplayProgressBar("Publish MonCubs", "Downloading butler from itch.io...", 0.3f);
        var folder = Path.GetDirectoryName(ButlerExe);
        Directory.CreateDirectory(folder);
        using (var http = new HttpClient())
        {
            var bytes = http.GetByteArrayAsync(ButlerUrl).Result;
            using (var zip = new ZipArchive(new MemoryStream(bytes)))
                foreach (var entry in zip.Entries)
                {
                    if (string.IsNullOrEmpty(entry.Name)) continue;
                    var dest = Path.Combine(folder, entry.Name);
                    using (var src = entry.Open())
                    using (var dst = File.Create(dest)) src.CopyTo(dst);
                }
        }
        EditorUtility.ClearProgressBar();
        if (!File.Exists(ButlerExe)) { Fail("Couldn't download butler."); return false; }
        return true;
    }

    // Runs butler in its own window so you can see what it's doing (and sign in the first time).
    static bool RunButler(string args, bool showWindow)
    {
        var p = new ProcessStartInfo
        {
            FileName = "cmd.exe",
            Arguments = "/c \"\"" + ButlerExe + "\" " + args + " || (echo. & echo Something went wrong - see above. & pause & exit /b 1)\"",
            UseShellExecute = true,
            CreateNoWindow = !showWindow,
            WorkingDirectory = ProjectRoot,
        };
        using (var proc = Process.Start(p))
        {
            proc.WaitForExit();
            return proc.ExitCode == 0;
        }
    }

    void Fail(string msg)
    {
        status = msg;
        Repaint();
        EditorUtility.ClearProgressBar();
        EditorUtility.DisplayDialog("Publish MonCubs", msg, "OK");
    }
}
