using UnityEngine;

namespace MonsterGame
{
    // Field obstacles (small trees, cracked rocks, boulders, gates), puzzle floor tiles and the Bike.
    public static partial class SpriteFactory
    {
        // a thing standing on the map that a field move can clear (drawn like an NPC, 16x16)
        public static Texture2D FieldObject(string kind)
        {
            var cv = new Canvas(16, 16);
            switch (kind)
            {
                case "cut":   // a thin little tree, like the ones Cut chops down
                    cv.Ellipse(8, 1.5f, 5f, 1.4f, new Color32(20, 40, 20, 90));
                    cv.Rect(7, 1, 8, 5, H("#7A4E2C"));
                    cv.Ellipse(8, 9, 5.6f, 5.4f, Ink);
                    cv.Ellipse(8, 9, 4.7f, 4.5f, H("#3E8A3E"));
                    cv.Ellipse(7, 10.5f, 3f, 2.4f, H("#5DB052"));
                    cv.Ellipse(6, 11.5f, 1.3f, 1f, H("#9CDB7E"));
                    cv.Line(5, 7, 7, 9, H("#2C6A2E")); cv.Line(11, 7, 9, 9, H("#2C6A2E"));
                    break;
                case "rock":   // a rock with cracks, for Rock Smash
                    cv.Ellipse(8, 2, 6.5f, 1.6f, new Color32(20, 30, 20, 90));
                    cv.Ellipse(8, 7, 7f, 6f, Ink);
                    cv.Ellipse(8, 7, 6.1f, 5.1f, H("#A08872"));
                    cv.Ellipse(8, 5.5f, 5.6f, 3.2f, H("#866E58"));
                    cv.Ellipse(6, 9.5f, 2.6f, 1.8f, H("#C8B49E"));
                    cv.Line(8, 12, 7, 9, Ink); cv.Line(7, 9, 9, 7, Ink); cv.Line(9, 7, 8, 4, Ink); cv.Line(9, 7, 12, 6, Ink);
                    cv.Line(4, 7, 6, 6, Ink);
                    break;
                case "boulder":   // a big round boulder for Strength
                    cv.Ellipse(8, 1.5f, 7.4f, 1.6f, new Color32(20, 30, 20, 100));
                    cv.Ellipse(8, 7.5f, 7.6f, 7f, Ink);
                    cv.Ellipse(8, 7.5f, 6.7f, 6.1f, H("#8E8A86"));
                    cv.Ellipse(8, 5.5f, 6.2f, 3.8f, H("#6E6A66"));
                    cv.Ellipse(5.5f, 10.5f, 2.6f, 2f, H("#BAB6B0"));
                    cv.Set(5, 11, H("#E6E2DC"));
                    cv.Line(10, 3, 13, 6, H("#55524E"));
                    break;
                case "soil0": case "soil1": case "soil2": case "soil3": case "soil4":
                {
                    // soft soil, then a sprout, a young plant, a flowering plant and a plant full of berries
                    int st = kind[4] - '0';
                    cv.Ellipse(8, 4, 7f, 3.6f, H("#4A3020"));
                    cv.Ellipse(8, 4.5f, 6.2f, 2.8f, H("#7A5236"));
                    cv.Set(5, 5, H("#9A7050")); cv.Set(10, 4, H("#9A7050")); cv.Set(7, 3, H("#5E3C26"));
                    Color32 leaf = H("#4CAF50"), leafL = H("#8BD66E");
                    if (st >= 1) { cv.Rect(8, 5, 8, 7, leaf); cv.Set(7, 7, leafL); cv.Set(9, 8, leafL); }
                    if (st >= 2) { cv.Rect(8, 5, 8, 11, leaf); cv.Ellipse(6, 9, 2f, 1.2f, leaf); cv.Ellipse(10.5f, 10, 2f, 1.2f, leaf); cv.Set(6, 9, leafL); }
                    if (st == 3) { cv.Ellipse(8, 12.5f, 2f, 2f, H("#F48FB1")); cv.Set(8, 12, H("#FFF59D")); }
                    if (st == 4)
                    {
                        cv.Ellipse(8, 12, 4.5f, 3f, leaf);
                        Color32 b = H("#3F7EDC");
                        cv.Ellipse(5.5f, 11, 1.4f, 1.4f, b); cv.Ellipse(10, 13, 1.4f, 1.4f, b); cv.Ellipse(8.5f, 9.5f, 1.4f, 1.4f, b);
                        cv.Set(5, 12, H("#FFFFFF")); cv.Set(10, 14, H("#FFFFFF"));
                    }
                    break;
                }
                case "gateA":
                case "gateB":   // a coloured energy barrier in the Electric Gym
                {
                    Color32 c = kind == "gateA" ? H("#E2504A") : H("#3F7EDC"), l = Lt(c, 0.45f);
                    cv.Rect(1, 1, 3, 14, Ink); cv.Rect(12, 1, 14, 14, Ink);
                    cv.Rect(2, 2, 2, 13, H("#9AA0A8")); cv.Rect(13, 2, 13, 13, H("#9AA0A8"));
                    for (int y = 3; y <= 12; y += 3) { cv.Rect(3, y, 12, y + 1, c); cv.Rect(4, y + 1, 11, y + 1, l); }
                    cv.Rect(1, 14, 3, 15, c); cv.Rect(12, 14, 14, 15, c);
                    break;
                }
            }
            return cv.ToTexture();
        }

        // a door standing open: what you see for a moment as you step through it
        public static Texture2D OpenDoor()
        {
            var cv = new Canvas(16, 16);
            cv.Rect(3, 0, 12, 13, Ink);
            cv.Rect(4, 0, 11, 12, H("#1C1820"));
            cv.Rect(4, 0, 11, 3, H("#3A3242"));      // light from inside on the floor
            cv.Rect(4, 0, 11, 0, H("#6A5A48"));
            return cv.ToTexture();
        }

        // footprints in sand or snow: two small marks, drawn for one step
        public static Texture2D Footprints(bool snow)
        {
            var cv = new Canvas(16, 16);
            Color32 c = snow ? new Color32(150, 170, 200, 170) : new Color32(150, 120, 70, 150);
            cv.Ellipse(5.5f, 9, 1.6f, 2.2f, c); cv.Ellipse(10.5f, 6, 1.6f, 2.2f, c);
            return cv.ToTexture();
        }

        // puzzle floors, drawn on top of the room's own floor
        static void IceFloor(Canvas cv, int ox, int oy, int col, int r)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#BFE6F5"));
            cv.Rect(ox, oy, ox + 15, oy, H("#9ED2E8")); cv.Rect(ox, oy, ox, oy + 15, H("#9ED2E8"));
            int s = (col * 5 + r * 3) % 6;
            cv.Line(ox + 2 + s, oy + 12, ox + 5 + s, oy + 9, H("#F2FBFF"));
            cv.Line(ox + 8, oy + 5 - (s & 1), ox + 10, oy + 3, H("#F2FBFF"));
        }

        static void WarpPad(Canvas cv, int ox, int oy, int f)
        {
            cv.Ellipse(ox + 8, oy + 7.5f, 7f, 6f, Ink);
            cv.Ellipse(ox + 8, oy + 7.5f, 6.2f, 5.2f, H("#7A68A6"));
            cv.Ellipse(ox + 8, oy + 7.5f, 4.4f, 3.6f, (f & 1) == 0 ? H("#C9B8F2") : H("#E8DEFF"));
            cv.Ellipse(ox + 8, oy + 7.5f, 2.2f, 1.6f, H("#FFFFFF"));
        }

        static void FloorSwitch(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 2, oy + 2, ox + 13, oy + 13, Ink);
            cv.Rect(ox + 3, oy + 3, ox + 12, oy + 12, H("#5E6670"));
            cv.Rect(ox + 5, oy + 5, ox + 10, oy + 10, H("#F2C14E"));
            cv.Rect(ox + 5, oy + 10, ox + 10, oy + 10, H("#FFE38A"));
            cv.Line(ox + 8, oy + 9, ox + 7, oy + 7, Ink); cv.Line(ox + 7, oy + 7, ox + 9, oy + 7, Ink); cv.Line(ox + 9, oy + 7, ox + 8, oy + 5, Ink);
        }

        // The Bike, under the player: 0 facing down, 1 up, 2 sideways (flip for left)
        public static Texture2D Bike(int f)
        {
            var cv = new Canvas(24, 16);
            Color32 frame = H("#E2504A"), tyre = H("#2A2830"), rim = H("#B8BEC6");
            if (f == 2)
            {
                cv.Ellipse(5, 4, 4f, 4f, tyre); cv.Ellipse(5, 4, 2.4f, 2.4f, rim); cv.Ellipse(5, 4, 1.2f, 1.2f, tyre);
                cv.Ellipse(19, 4, 4f, 4f, tyre); cv.Ellipse(19, 4, 2.4f, 2.4f, rim); cv.Ellipse(19, 4, 1.2f, 1.2f, tyre);
                cv.Line(5, 4, 11, 4, frame); cv.Line(11, 4, 15, 8, frame); cv.Line(5, 4, 9, 8, frame); cv.Line(9, 8, 15, 8, frame);
                cv.Line(15, 8, 19, 4, frame); cv.Line(16, 8, 17, 11, Ink); cv.Rect(16, 11, 19, 11, Ink);
                cv.Rect(8, 9, 11, 9, Ink);
            }
            else
            {
                // seen from the front or back: a narrow upright wheel with handlebars across
                cv.Rect(10, 0, 13, 7, tyre); cv.Rect(11, 1, 12, 6, rim);
                cv.Rect(11, 7, 12, 11, frame);
                cv.Rect(5, 11, 18, 12, Ink); cv.Rect(6, 11, 17, 11, H("#5E6670"));
                cv.Rect(4, 11, 5, 13, H("#3A3A3A")); cv.Rect(18, 11, 19, 13, H("#3A3A3A"));
                if (f == 1) cv.Rect(10, 13, 13, 14, frame);
            }
            return cv.ToTexture();
        }
    }
}
