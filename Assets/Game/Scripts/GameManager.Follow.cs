using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // A MonCub of your choice walks one step behind you in the overworld (like the walking
    // partners of Gen 4's HeartGold/SoulSilver). Pick it from the team screen with "Follow".
    // It goes back into its orb while you surf, and you can face it and press Space to check on it.
    public partial class GameManager
    {
        Transform followT;
        SpriteRenderer followSr;
        Vector2Int followPos;
        Vector3 followBase, followFrom, followTo;
        bool followStepping;
        int followFacing;
        readonly Dictionary<int, Sprite> followFront = new Dictionary<int, Sprite>();
        readonly Dictionary<int, Sprite> followBack = new Dictionary<int, Sprite>();

        // The MonCub picked to follow you (fainted ones rest in their orb).
        Creature Follower
        {
            get
            {
                if (save == null) return null;
                var c = save.party.Find(x => x.following);
                return c != null && !c.Fainted ? c : null;
            }
        }

        bool FollowerShown
        {
            get
            {
                return Follower != null && player != null && player.gameObject.activeSelf && !save.surfing
                       && mode != Mode.Title && mode != Mode.Name && mode != Mode.Intro;
            }
        }

        void SetFollower(Creature c)
        {
            bool turnOn = c != null && !c.following;
            foreach (var p in save.party) p.following = false;
            foreach (var p in save.box) p.following = false;
            if (turnOn) c.following = true;
            PlaceFollower();
        }

        void EnsureFollowerObject()
        {
            if (followT != null) return;
            var go = new GameObject("Follower");
            followSr = go.AddComponent<SpriteRenderer>();
            followSr.sortingOrder = 9;
            followT = go.transform;
            followT.localScale = Vector3.one * 0.42f;   // 48px art -> a bit over one tile
            go.SetActive(false);
        }

        // Puts the follower on the tile behind you (after a warp, a map change or loading a save).
        void PlaceFollower()
        {
            EnsureFollowerObject();
            if (player == null) return;
            var behind = pos - FacingToDir(facing);
            bool ok = CanStand(behind) && World.TileAt(behind.x, behind.y) != '~';
            followPos = ok ? behind : pos;
            followFacing = facing;
            followStepping = false;
            followBase = TileCenter(followPos);
            UpdateFollowerSprite();
        }

        // Called when you start a step: the follower walks into the tile you just left.
        void FollowerStep(Vector2Int leftTile)
        {
            if (followT == null) return;
            var gap = leftTile - followPos;
            if (Mathf.Abs(gap.x) + Mathf.Abs(gap.y) > 1) { followPos = leftTile; followBase = TileCenter(leftTile); followStepping = false; return; }
            if (gap != Vector2Int.zero) followFacing = DirToFacing(gap);
            followFrom = TileCenter(followPos);
            followTo = TileCenter(leftTile);
            followPrevPos = followPos;
            followPos = leftTile;
            followStepping = true;
        }

        // You turned around mid-step: the follower backs up the way it came.
        Vector2Int followPrevPos;
        void FollowerReverse()
        {
            if (followT == null || !followStepping) return;
            var t = followFrom; followFrom = followTo; followTo = t;
            var p = followPos; followPos = followPrevPos; followPrevPos = p;
            if (followPos == pos) { followPos = followPrevPos; followStepping = false; followBase = TileCenter(followPos); }
        }

        void UpdateFollower()
        {
            EnsureFollowerObject();
            bool show = FollowerShown;
            if (followT.gameObject.activeSelf != show) followT.gameObject.SetActive(show);
            if (!show) return;

            if (followStepping)
            {
                followBase = Vector3.Lerp(followFrom, followTo, Mathf.Min(moveT, 1f));
                if (!moving) { followStepping = false; followBase = followTo; }
            }
            // a little hop while walking, a slow bounce while standing still
            float bob = followStepping ? Mathf.Abs(Mathf.Sin(moveT * Mathf.PI)) * 0.12f : Mathf.Abs(Mathf.Sin(Time.time * 2.2f)) * 0.04f;
            followT.position = SnapPx(followBase + new Vector3(0f, 0.05f + bob, 0f));
            UpdateFollowerSprite();
        }

        void UpdateFollowerSprite()
        {
            var c = Follower;
            if (c == null || followSr == null) return;
            int id = c.speciesId * 2 + (c.shiny ? 1 : 0);   // shinies get their own sprites
            Sprite sp;
            if (followFacing == 1)   // walking away from the camera: show its back
            {
                if (!followBack.TryGetValue(id, out sp)) { sp = SpriteFactory.ToSprite(Back(c), new Vector2(0.5f, 0.3f)); followBack[id] = sp; }
            }
            else if (!followFront.TryGetValue(id, out sp)) { sp = SpriteFactory.ToSprite(Front(c), new Vector2(0.5f, 0.3f)); followFront[id] = sp; }
            followSr.sprite = sp;
            followSr.flipX = followFacing == 2;
        }

        bool TryTalkToFollower(Vector2Int front)
        {
            if (!FollowerShown || front != followPos) return false;
            var c = Follower;
            followFacing = DirToFacing(pos - followPos);
            UpdateFollowerSprite();
            var lines = new List<string>();
            float hp = c.hp / (float)Mathf.Max(1, c.MaxHp);
            char tile = World.TileAt(followPos.x, followPos.y);
            string theme = World.Cur != null ? World.Cur.theme : "";
            if (hp < 0.34f) lines.Add(c.Name + " looks worn out. A rest at a Rest Center would help!");
            else if (theme == "snow") lines.Add(c.Name + " is shivering a little in the cold.");
            else if (theme == "volcanic") lines.Add(c.Name + " is feeling the heat around here!");
            else if (theme == "beach") lines.Add(c.Name + " is enjoying the sea breeze.");
            else if (theme == "forest") lines.Add(c.Name + " is peering into the trees, curious.");
            else if (theme == "city") lines.Add(c.Name + " is looking around at all the buildings.");
            else if (tile == ',' || tile == ';' || tile == ':' || tile == '"') lines.Add(c.Name + " is rustling around in the tall grass.");
            else
            {
                string[] happy =
                {
                    " is happily keeping pace with you!",
                    " is sniffing around, curious about everything.",
                    " gives a happy little hop!",
                    " seems really glad to be out of its orb.",
                    " is looking at you with sparkling eyes.",
                };
                lines.Add(c.Name + happy[Random.Range(0, happy.Length)]);
            }
            if (c.level >= 30 && Random.value < 0.4f) lines.Add(c.Name + " looks proud of how strong it's become.");
            ShowDialog("", lines.ToArray(), null);
            return true;
        }
    }
}
