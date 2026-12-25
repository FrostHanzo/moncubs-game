using System;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // A MonCub's design (moncubs.json "design", made by Tools/gen_designs.py): every evolution family has its own body plan.
    [Serializable]
    public class DesignData
    {
        public string arch; public int v; public int sk; public int head; public string crown; public string back;
        public int tail; public string pat; public string eyes; public int mouth; public int stage; public bool legend;
    }

    // MonCub designs, version 3. A line-for-line port of Web/js/SpriteFactory.Design.js (y counts UP from the bottom).
    public static partial class SpriteFactory
    {
        class Anc
        {
            public Color32 acc; public float hx = 24, hy = 30, hrx = 9, hry = 8, tailX = 36, tailY = 12, backX = 24, backY = 22;
            public bool legs = true, floats, faceOnBody, beak, finsDefault, antennaDefault, leafTop, stalkEyes, square, hood, frog, dome;
            public string wingsDefault = "", crownDefault = "";
            public float[] shellAt;
            public float[][] wingSpots;
        }

        static Color32 Shd(Color32 c, float k) { return new Color32((byte)(int)(c.r * k), (byte)(int)(c.g * k), (byte)(int)(c.b * k), 255); }
        static Color32 Lgt(Color32 c, float k) { return new Color32((byte)(int)(c.r + (255 - c.r) * k), (byte)(int)(c.g + (255 - c.g) * k), (byte)(int)(c.b + (255 - c.b) * k), 255); }
        static bool Same(Color32 a, Color32 b) { return a.a > 0 && a.r == b.r && a.g == b.g && a.b == b.b; }
        static void R(Canvas cv, float x0, float y0, float x1, float y1, Color32 c) { cv.Rect((int)x0, (int)y0, (int)x1, (int)y1, c); }
        static void L(Canvas cv, float x0, float y0, float x1, float y1, Color32 c) { cv.Line((int)x0, (int)y0, (int)x1, (int)y1, c); }
        static void P(Canvas cv, float x, float y, Color32 c) { cv.Set((int)x, (int)y, c); }
        static readonly Color32 Orange = new Color32(0xE0, 0x8A, 0x2E, 255);

        static Anc DBody(Canvas cv, DesignData d, Color32 m, Color32 dk, float k, Color32 acc)
        {
            var A = new Anc { acc = acc };
            if (d.v == 1 && DVariant(cv, d, m, dk, k, A)) return A;
            switch (d.arch)
            {
                case "fox":
                {
                    float bx = 27, by = 13 + k, brx = 11 + k * 2, bry = 6 + k;
                    foreach (var lx in new[] { bx - brx + 4, bx - brx + 8, bx + brx - 7, bx + brx - 3 }) R(cv, lx - 1, 2, lx + 1, by - 2, dk);
                    cv.Ellipse(bx, by, brx, bry, m);
                    A.hx = bx - brx + 1; A.hy = by + bry + 5; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = bx + brx; A.tailY = by + 2; A.backX = bx + 2; A.backY = by + bry - 1;
                    cv.Ellipse(A.hx + 2, by + bry - 1, 4, 5, m);
                    break;
                }
                case "lizard":
                {
                    float bx = 26, by = 9 + k, brx = 13 + k * 2, bry = 5 + k;
                    foreach (var lx in new[] { bx - brx + 5, bx - 2, bx + 4, bx + brx - 5 }) { R(cv, lx - 1, 2, lx + 1, by - 2, dk); R(cv, lx - 2, 2, lx + 2, 3, dk); }
                    cv.Ellipse(bx, by, brx, bry, m);
                    A.hx = bx - brx - 1; A.hy = by + 4; A.hrx = 7 + k; A.hry = 5 + k; A.tailX = bx + brx - 1; A.tailY = by; A.backX = bx; A.backY = by + bry;
                    break;
                }
                case "biped":
                {
                    float bx = 24, by = 15 + k, brx = 8 + k, bry = 10 + k * 2;
                    R(cv, bx - 6, 2, bx - 3, by - bry + 4, dk); R(cv, bx + 3, 2, bx + 6, by - bry + 4, dk);
                    R(cv, bx - 8, 2, bx - 2, 4, dk); R(cv, bx + 2, 2, bx + 8, 4, dk);
                    cv.Ellipse(bx, by, brx, bry, m);
                    cv.Ellipse(bx - brx - 1, by + 1, 3, 6, m); cv.Ellipse(bx + brx + 1, by + 1, 3, 6, m);
                    A.hx = bx; A.hy = by + bry + 6; A.hrx = 8 + k; A.hry = 7 + k; A.tailX = bx + brx - 1; A.tailY = by - 5; A.backX = bx; A.backY = by + 4;
                    break;
                }
                case "ball":
                {
                    float r = 12 + k * 2;
                    cv.Ellipse(16, 3, 4, 2.5f, dk); cv.Ellipse(32, 3, 4, 2.5f, dk);
                    cv.Ellipse(24, 3 + r, r, r - 1, m);
                    A.hx = 24; A.hy = 5 + r; A.hrx = r - 2; A.hry = r - 3; A.tailX = 24 + r - 2; A.tailY = r; A.backX = 24; A.backY = 3 + r; A.faceOnBody = true;
                    break;
                }
                case "perch":
                {
                    float bx = 24, by = 14 + k, brx = 10 + k, bry = 9 + k;
                    L(cv, 21, 2, 21, by - bry + 2, Orange); L(cv, 27, 2, 27, by - bry + 2, Orange); R(cv, 18, 2, 23, 2, Orange); R(cv, 25, 2, 30, 2, Orange);
                    cv.Ellipse(bx, by, brx, bry, m);
                    A.hx = bx - 1; A.hy = by + bry + 4; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = bx + brx - 1; A.tailY = by - 3; A.backX = bx; A.backY = by + 2; A.beak = true; A.wingsDefault = "feather";
                    break;
                }
                case "flyer":
                {
                    float bx = 24, by = 18 + k, brx = 7 + k, bry = 8 + k;
                    A.hx = bx; A.hy = by + bry + 3; A.hrx = 6 + k; A.hry = 6 + k; A.tailX = bx; A.tailY = by - bry; A.backX = bx; A.backY = by + 2; A.beak = true; A.wingsDefault = "spread"; A.floats = true; A.legs = false;
                    cv.Ellipse(bx, by, brx, bry, m);
                    L(cv, bx - 3, by - bry, bx - 4, by - bry - 4, Orange); L(cv, bx + 3, by - bry, bx + 4, by - bry - 4, Orange);
                    break;
                }
                case "serpent":
                {
                    float w = 5 + k;
                    cv.Ellipse(10, 6, w + 1, w - 1, m); cv.Ellipse(17, 8, w + 2, w, m); cv.Ellipse(25, 11, w + 2, w, m); cv.Ellipse(31, 16, w + 1, w, m); cv.Ellipse(32, 22, w, w, m);
                    A.hx = 30; A.hy = 29 + k; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = 5; A.tailY = 6; A.backX = 25; A.backY = 15; A.legs = false;
                    break;
                }
                case "fish":
                {
                    float bx = 23, by = 20 + k, brx = 13 + k * 2, bry = 9 + k;
                    cv.Ellipse(bx, by, brx, bry, m);
                    A.hx = bx - brx + 7; A.hy = by + 1; A.hrx = 7; A.hry = 6; A.tailX = bx + brx; A.tailY = by; A.backX = bx; A.backY = by + bry - 1; A.faceOnBody = true; A.floats = true; A.legs = false; A.finsDefault = true;
                    break;
                }
                case "insect":
                {
                    float ax = 30, ay = 13 + k;
                    foreach (var p in new[] { new[] { 16f, 11 }, new[] { 21f, 18 }, new[] { 27f, 27 } }) { L(cv, p[0], 10, p[1], 2, dk); L(cv, p[0] + 4, 10, p[1] + 6, 2, dk); }
                    cv.Ellipse(ax, ay, 10 + k, 8 + k, m); cv.Ellipse(19, 14 + k, 6, 5 + k, m);
                    A.hx = 14; A.hy = 22 + k * 2; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = ax + 9; A.tailY = ay - 2; A.backX = 24; A.backY = 20 + k; A.antennaDefault = true;
                    break;
                }
                case "jelly":
                {
                    float r = 11 + k * 2, cy = 27 + k;
                    for (int i = 0; i < 5; i++) { float x = 24 - r + 4 + i * ((r * 2 - 8) / 4); for (int y = 4; y < cy - 4; y++) { P(cv, x + Mathf.Sin(y * 0.6f + i) * 1.6f, y, dk); P(cv, x + 1 + Mathf.Sin(y * 0.6f + i) * 1.6f, y, dk); } }
                    cv.Ellipse(24, cy, r, r * 0.8f, m); R(cv, 24 - r + 1, cy - 3, 24 + r - 1, cy - 1, m);
                    A.hx = 24; A.hy = cy; A.hrx = r - 3; A.hry = r * 0.6f; A.tailX = 24; A.tailY = 6; A.backX = 24; A.backY = cy + 2; A.faceOnBody = true; A.floats = true; A.legs = false;
                    break;
                }
                case "golem":
                {
                    float bx = 24, by = 14 + k, bw = 9 + k * 2, bh = 10 + k * 2;
                    R(cv, bx - 7, 2, bx - 3, 6, dk); R(cv, bx + 3, 2, bx + 7, 6, dk);
                    R(cv, bx - bw, by - bh + 4, bx + bw, by + bh - 4, m);
                    cv.Ellipse(bx - bw - 3, by - 1, 4 + k, 6 + k, m); cv.Ellipse(bx + bw + 3, by - 1, 4 + k, 6 + k, m);
                    A.hx = bx; A.hy = by + bh - 1; A.hrx = 7 + k; A.hry = 6; A.tailX = bx + bw; A.tailY = by - 6; A.backX = bx; A.backY = by + 4; A.square = true;
                    break;
                }
                case "bulb":
                {
                    float r = 11 + k * 2;
                    cv.Ellipse(17, 3, 4, 2.5f, dk); cv.Ellipse(31, 3, 4, 2.5f, dk);
                    cv.Ellipse(24, 3 + r * 0.9f, r, r * 0.9f, m);
                    A.hx = 24; A.hy = 4 + r * 0.8f; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24 + r; A.tailY = r * 0.6f; A.backX = 24; A.backY = 3 + r * 1.75f; A.faceOnBody = true; A.leafTop = true;
                    break;
                }
                case "slime":
                {
                    float r = 13 + k * 2;
                    cv.Ellipse(24, 4 + r * 0.6f, r, r * 0.65f, m); R(cv, 24 - r + 1, 2, 24 + r - 1, 6, m);
                    cv.Ellipse(24 - r + 2, 3, 3, 2, m); cv.Ellipse(24 + r - 3, 3, 3, 2, m); cv.Ellipse(24, 4 + r * 1.15f, 4, 4, m);
                    A.hx = 24; A.hy = 6 + r * 0.55f; A.hrx = r - 4; A.hry = r * 0.45f; A.tailX = 24 + r; A.tailY = 6; A.backX = 24; A.backY = 4 + r * 1.1f; A.faceOnBody = true; A.legs = false;
                    break;
                }
                case "crab":
                {
                    float bx = 24, by = 11 + k, brx = 12 + k * 2, bry = 6 + k;
                    foreach (var lx in new[] { -9, -5, 5, 9 }) L(cv, bx + lx, by - 2, bx + lx + (lx < 0 ? -3 : 3), 2, dk);
                    cv.Ellipse(bx, by, brx, bry, m);
                    foreach (var s in new[] { -1, 1 }) { float cx = bx + s * (brx + 3); cv.Ellipse(cx, by + 8 + k, 5 + k, 4 + k, m); cv.Tri(cx - 2, by + 10 + k, cx + 2, by + 10 + k, cx + s * 3, by + 15 + k, m); L(cv, bx + s * (brx - 2), by + 2, cx, by + 6, m); }
                    A.hx = bx; A.hy = by + 3; A.hrx = 7; A.hry = 4; A.tailX = bx + brx; A.tailY = by; A.backX = bx; A.backY = by + bry; A.faceOnBody = true; A.stalkEyes = true;
                    break;
                }
                case "shell":
                {
                    float bx = 27, by = 9 + k;
                    R(cv, 10, 2, 40, 5, dk); cv.Ellipse(14, 6, 5, 4, m);
                    A.hx = 11; A.hy = 15 + k; A.hrx = 6 + k; A.hry = 5 + k; A.tailX = 40; A.tailY = 4; A.backX = bx; A.backY = by + 4; A.shellAt = new[] { bx, by + 4, 12 + k * 2, 10 + k * 2 }; A.legs = false;
                    cv.Ellipse(12, 11 + k, 4, 5, m);
                    break;
                }
                case "bat":
                {
                    float bx = 24, by = 18 + k;
                    A.hx = bx; A.hy = by + 9; A.hrx = 8 + k; A.hry = 7 + k; A.tailX = bx; A.tailY = by - 9; A.backX = bx; A.backY = by; A.wingsDefault = "bat"; A.floats = true; A.legs = false; A.crownDefault = "ears_big";
                    cv.Ellipse(bx, by, 7 + k, 8 + k, m);
                    R(cv, bx - 4, by - 10 - k, bx - 2, by - 7, dk); R(cv, bx + 2, by - 10 - k, bx + 4, by - 7, dk);
                    break;
                }
                case "hopper":
                {
                    float bx = 23, by = 15 + k, brx = 8 + k, bry = 9 + k;
                    cv.Ellipse(bx - 5, 4, 7, 3, dk); cv.Ellipse(bx + 6, 4, 7, 3, dk);
                    cv.Ellipse(bx - 5, 8, 4, 5, m); cv.Ellipse(bx + 6, 8, 4, 5, m);
                    cv.Ellipse(bx, by, brx, bry, m);
                    cv.Ellipse(bx - brx, by + 3, 2.5f, 4, m); cv.Ellipse(bx + brx, by + 3, 2.5f, 4, m);
                    A.hx = bx; A.hy = by + bry + 5; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = bx + brx; A.tailY = 7; A.backX = bx; A.backY = by + 3;
                    break;
                }
                case "ghost":
                {
                    float r = 11 + k * 2, cy = 20 + k;
                    cv.Ellipse(24, cy, r, r, m); R(cv, 24 - r + 1, cy - r + 4, 24 + r - 1, cy, m);
                    var cut = new Color32(0, 0, 0, 255);
                    for (int i = 0; i < 4; i++) cv.Ellipse(24 - r + 3 + i * ((r * 2 - 6) / 3), cy - r + 4, 3, 3, i % 2 == 1 ? cut : m);
                    for (int x = 0; x < 48; x++) for (int y = 0; y < 48; y++) { var p = cv.Get(x, y); if (p.a > 0 && p.r == 0 && p.g == 0 && p.b == 0) cv.Px[y * 48 + x] = new Color32(0, 0, 0, 0); }
                    cv.Ellipse(24 - r - 1, cy + 1, 3, 5, m); cv.Ellipse(24 + r + 1, cy + 1, 3, 5, m);
                    A.hx = 24; A.hy = cy + 2; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24 + r - 2; A.tailY = cy - r + 3; A.backX = 24; A.backY = cy + 4; A.faceOnBody = true; A.floats = true; A.legs = false;
                    break;
                }
            }
            return A;
        }

        static bool DVariant(Canvas cv, DesignData d, Color32 m, Color32 dk, float k, Anc A)
        {
            Color32 ac = A.acc;
            switch (d.arch)
            {
                case "bat":
                {
                    float bx = 24, by = 18 + k;
                    foreach (var sx in new[] { -1, 1 }) { cv.Ellipse(bx + sx * (9 + k), by + 6 + k, 8 + k, 7 + k, ac); cv.Ellipse(bx + sx * (7 + k), by - 6, 5 + k * 0.5f, 5, ac); }
                    cv.Ellipse(bx, by, 4 + k * 0.5f, 9 + k, m);
                    A.hx = bx; A.hy = by + 10 + k; A.hrx = 5 + k * 0.5f; A.hry = 4 + k * 0.5f; A.tailX = bx; A.tailY = by - 9; A.backX = bx; A.backY = by; A.floats = true; A.legs = false; A.antennaDefault = true;
                    A.wingSpots = new[] { new[] { bx - 9 - k, by + 6 + k }, new[] { bx + 9 + k, by + 6 + k } };
                    return true;
                }
                case "fox":
                {
                    float bx = 26, by = 18 + k, brx = 10 + k * 1.5f, bry = 5 + k * 0.6f;
                    foreach (var lx in new[] { bx - brx + 3, bx - brx + 6, bx + brx - 6, bx + brx - 3 }) { L(cv, lx, 2, lx, by - 3, dk); L(cv, lx + 1, 2, lx + 1, by - 3, dk); }
                    cv.Ellipse(bx, by, brx, bry, m);
                    cv.Ellipse(bx - brx + 3, by + bry + 3, 2.5f, 5, m);
                    A.hx = bx - brx + 1; A.hy = by + bry + 9; A.hrx = 6 + k * 0.5f; A.hry = 5 + k * 0.5f; A.tailX = bx + brx; A.tailY = by + 2; A.backX = bx + 2; A.backY = by + bry - 1;
                    return true;
                }
                case "crab":
                {
                    float bx = 26, by = 8 + k;
                    foreach (var lx in new[] { -6, -1, 4, 9 }) L(cv, bx + lx, by - 2, bx + lx - 2, 2, dk);
                    cv.Ellipse(bx, by, 11 + k * 1.5f, 4 + k * 0.6f, m);
                    cv.Ellipse(bx - 15 - k, by + 3, 4 + k * 0.5f, 3, m); cv.Tri(bx - 18 - k, by + 4, bx - 14 - k, by + 6, bx - 21 - k, by + 8, m);
                    foreach (var sg in new[] { new[] { bx + 10, by + 4 }, new[] { bx + 13, by + 9 }, new[] { bx + 13, by + 14 }, new[] { bx + 10, by + 18 }, new[] { bx + 6, by + 19 } }) cv.Ellipse(sg[0], sg[1] + k, 3, 3, m);
                    cv.Tri(bx + 4, by + 20 + k, bx + 6, by + 22 + k, bx + 1, by + 17 + k, ac);
                    A.hx = bx - 8; A.hy = by + 2; A.hrx = 6; A.hry = 4; A.tailX = bx + 12; A.tailY = by; A.backX = bx; A.backY = by + 4; A.faceOnBody = true;
                    return true;
                }
                case "hopper":
                {
                    float bx = 24, by = 16 + k, r = 8 + k;
                    cv.Ellipse(bx - 5, 4, 4, 3, dk); cv.Ellipse(bx + 5, 4, 4, 3, dk); R(cv, bx - 6, 4, bx - 4, by - 5, m); R(cv, bx + 4, 4, bx + 6, by - 5, m);
                    cv.Ellipse(bx, by, r, r + 1, m);
                    L(cv, bx - r, by + 3, bx - r - 4, by - 9, m); L(cv, bx - r + 1, by + 3, bx - r - 3, by - 9, m); L(cv, bx + r, by + 3, bx + r + 4, by - 9, m); L(cv, bx + r - 1, by + 3, bx + r + 3, by - 9, m);
                    cv.Ellipse(bx - r - 4, by - 10, 2, 2, dk); cv.Ellipse(bx + r + 4, by - 10, 2, 2, dk);
                    A.hx = bx; A.hy = by + r + 6; A.hrx = 7 + k; A.hry = 6 + k; A.tailX = bx + r - 1; A.tailY = by - 4; A.backX = bx; A.backY = by + 3; A.crownDefault = "ears_round";
                    return true;
                }
                case "shell":
                {
                    float bx = 26, by = 12 + k;
                    foreach (var lx in new[] { 17, 22, 31, 36 }) R(cv, lx - 2, 2, lx + 1, 7, dk);
                    cv.Ellipse(bx, by - 2, 13 + k * 2, 5, m);
                    cv.Ellipse(11, 12 + k, 5, 4, m);
                    A.hx = 9; A.hy = 16 + k; A.hrx = 6 + k; A.hry = 5 + k; A.tailX = 39 + k; A.tailY = 8; A.backX = bx; A.backY = by + 3; A.shellAt = new[] { bx, by + 3, 12 + k * 2, 8 + k * 1.5f }; A.legs = true; A.dome = true;
                    return true;
                }
                case "insect":
                {
                    float bx = 26, by = 14 + k;
                    foreach (var lx in new[] { -7, 0, 7 }) { L(cv, bx + lx - 2, by - 4, bx + lx - 5, 2, dk); L(cv, bx + lx + 2, by - 4, bx + lx + 5, 2, dk); }
                    cv.Ellipse(bx, by, 13 + k * 2, 10 + k * 1.5f, m);
                    L(cv, bx, by - 9 - k, bx, by + 9 + k, dk);
                    A.hx = 12; A.hy = by + 3; A.hrx = 6 + k; A.hry = 5 + k; A.tailX = bx + 12; A.tailY = by - 3; A.backX = bx; A.backY = by + 6; A.antennaDefault = true;
                    return true;
                }
                case "jelly":
                {
                    float cy = 24 + k, r = 10 + k * 2;
                    for (int i = 0; i < 4; i++) { float x0 = 24 - 9 + i * 6; cv.Ellipse(x0, 9, 2.5f, 6, m); cv.Ellipse(x0 + (i < 2 ? -2 : 2), 4, 3, 2, m); }
                    cv.Ellipse(24, cy, r, r, m);
                    A.hx = 24; A.hy = cy - 2; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24; A.tailY = 4; A.backX = 24; A.backY = cy + 4; A.faceOnBody = true; A.legs = false;
                    return true;
                }
                case "golem":
                {
                    float r = 12 + k * 2;
                    cv.Ellipse(16, 4, 5, 3, dk); cv.Ellipse(32, 4, 5, 3, dk);
                    cv.Ellipse(24, 4 + r, r, r, m);
                    cv.Ellipse(24 - r - 2, 4 + r - 2, 4, 4, m); cv.Ellipse(24 + r + 2, 4 + r - 2, 4, 4, m);
                    A.hx = 24; A.hy = 6 + r; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24 + r; A.tailY = 6; A.backX = 24; A.backY = 4 + r * 1.6f; A.faceOnBody = true;
                    return true;
                }
                case "ball":
                {
                    float rx = 10 + k * 1.5f, ry = 14 + k * 2;
                    cv.Ellipse(18, 3, 4, 2.5f, dk); cv.Ellipse(30, 3, 4, 2.5f, dk);
                    cv.Ellipse(24, 3 + ry, rx, ry, m);
                    A.hx = 24; A.hy = 5 + ry; A.hrx = rx - 2; A.hry = ry - 6; A.tailX = 24 + rx; A.tailY = 8; A.backX = 24; A.backY = 3 + ry * 1.7f; A.faceOnBody = true;
                    return true;
                }
                case "serpent":
                {
                    cv.Ellipse(14, 5, 9 + k, 4, m); cv.Ellipse(24, 6, 8, 4, m);
                    cv.Ellipse(26, 15, 4 + k * 0.5f, 8, m);
                    cv.Ellipse(26, 27 + k, 8 + k * 1.5f, 7 + k, m);
                    A.hx = 26; A.hy = 30 + k; A.hrx = 6; A.hry = 5; A.tailX = 5; A.tailY = 5; A.backX = 26; A.backY = 22; A.legs = false; A.hood = true;
                    return true;
                }
                case "ghost":
                {
                    float cy = 19 + k, r = 10 + k * 2;
                    cv.Ellipse(24, cy, r, r, m);
                    cv.Tri(24 - r + 1, cy + 3, 24 + r - 1, cy + 3, 24 + 3, cy + r + 10 + k * 2, m);
                    cv.Tri(24 - r + 3, cy + 4, 24 - 2, cy + 4, 24 - r - 1, cy + r + 4, m);
                    A.hx = 24; A.hy = cy; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24; A.tailY = cy - r; A.backX = 24; A.backY = cy + 3; A.faceOnBody = true; A.floats = true; A.legs = false;
                    return true;
                }
                case "lizard":
                {
                    float bx = 24, by = 10 + k, brx = 12 + k * 2, bry = 7 + k;
                    cv.Ellipse(bx - brx + 2, 4, 6, 3, m); cv.Ellipse(bx + brx - 2, 4, 6, 3, m);
                    cv.Ellipse(bx, by, brx, bry, m);
                    cv.Ellipse(bx - 6, by + bry + 1, 4, 4, m); cv.Ellipse(bx + 6, by + bry + 1, 4, 4, m);
                    A.hx = bx; A.hy = by + 3; A.hrx = brx - 3; A.hry = bry - 2; A.tailX = bx + brx; A.tailY = by - 3; A.backX = bx; A.backY = by + bry; A.faceOnBody = true; A.frog = true;
                    return true;
                }
                case "biped":
                {
                    float bx = 24, by = 14 + k, brx = 11 + k * 2, bry = 10 + k * 1.5f;
                    cv.Ellipse(bx - 7, 4, 5, 3, dk); cv.Ellipse(bx + 7, 4, 5, 3, dk);
                    cv.Ellipse(bx, by, brx, bry, m);
                    cv.Ellipse(bx - brx, by + 2, 4, 6, m); cv.Ellipse(bx + brx, by + 2, 4, 6, m);
                    A.hx = bx; A.hy = by + bry + 4; A.hrx = 8 + k; A.hry = 7 + k; A.tailX = bx + brx - 2; A.tailY = by - 6; A.backX = bx; A.backY = by + 5;
                    return true;
                }
                case "perch":
                {
                    float r = 12 + k * 2;
                    L(cv, 20, 2, 20, 5, Orange); L(cv, 28, 2, 28, 5, Orange); R(cv, 17, 2, 22, 2, Orange); R(cv, 26, 2, 31, 2, Orange);
                    cv.Ellipse(24, 4 + r, r, r, m);
                    A.hx = 24; A.hy = 6 + r; A.hrx = r - 3; A.hry = r - 4; A.tailX = 24 + r - 1; A.tailY = 4 + r * 0.6f; A.backX = 24; A.backY = 4 + r; A.faceOnBody = true; A.beak = true; A.wingsDefault = "feather";
                    return true;
                }
                case "slime":
                {
                    float h = 26 + k * 4;
                    cv.Ellipse(24, 8, 12 + k * 2, 6, m); cv.Tri(24 - 11 - k * 2, 8, 24 + 11 + k * 2, 8, 24, h, m); cv.Ellipse(24, 14, 9 + k, 8, m);
                    A.hx = 24; A.hy = 13; A.hrx = 8; A.hry = 6; A.tailX = 24 + 12; A.tailY = 4; A.backX = 24; A.backY = h - 2; A.faceOnBody = true; A.legs = false;
                    return true;
                }
                case "bulb":
                {
                    float h = 18 + k * 4;
                    R(cv, 16, 2, 32, 4, dk);
                    cv.Ellipse(24, 5 + h * 0.5f, 8 + k, h * 0.5f + 1, m);
                    cv.Ellipse(13, 13 + k, 3, 6, m); cv.Ellipse(35, 15 + k, 3, 6, m);
                    A.hx = 24; A.hy = 5 + h * 0.55f; A.hrx = 6 + k; A.hry = 6; A.tailX = 34; A.tailY = 6; A.backX = 24; A.backY = 5 + h; A.faceOnBody = true;
                    return true;
                }
            }
            return false;
        }

        static void DBehind(Canvas cv, DesignData d, Anc A, Color32 m, Color32 ac, Color32 dk, Color32 lt, float k)
        {
            string back = !string.IsNullOrEmpty(d.back) ? d.back : A.wingsDefault;
            float wx = A.backX, wy = A.backY;
            switch (back)
            {
                case "feather": foreach (var s in new[] { -1, 1 }) { cv.Ellipse(wx + s * (9 + k), wy, 6 + k, 4 + k, ac); cv.Ellipse(wx + s * (12 + k * 2), wy - 2, 4, 3, ac); } break;
                case "spread": foreach (var s in new[] { -1, 1 }) { cv.Tri(wx, wy + 3, wx + s * (21 + k), wy + 10 + k * 2, wx + s * 6, wy - 4, ac); cv.Tri(wx + s * 6, wy - 4, wx + s * (21 + k), wy + 10 + k * 2, wx + s * (18 + k), wy - 1, dk); } break;
                case "bat": foreach (var s in new[] { -1, 1 }) { cv.Tri(wx, wy + 4, wx + s * (20 + k), wy + 9 + k, wx + s * 10, wy - 6, ac); cv.Tri(wx + s * 10, wy - 6, wx + s * (20 + k), wy + 9 + k, wx + s * (17 + k), wy - 3, ac); L(cv, wx, wy + 4, wx + s * (20 + k), wy + 9 + k, dk); L(cv, wx + s * 4, wy + 5, wx + s * 12, wy - 5, dk); } break;
                case "bug": foreach (var s in new[] { -1, 1 }) { cv.Ellipse(wx + s * (10 + k), wy + 6 + k, 8 + k, 4, new Color32(225, 245, 255, 170)); cv.Ellipse(wx + s * (9 + k), wy - 1, 6, 3, new Color32(225, 245, 255, 150)); } break;
                case "shell": if (A.shellAt == null) cv.Ellipse(wx + 2, wy, 11 + k * 2, 9 + k, ac); break;
                case "spikes": for (int i = -2; i <= 2; i++) cv.Tri(wx + i * 5 - 3, wy + 2, wx + i * 5 + 3, wy + 2, wx + i * 5, wy + 8 + k * 2 - Mathf.Abs(i), ac); break;
                case "fins": cv.Tri(wx - 6, wy, wx + 6, wy, wx + 2, wy + 9 + k * 2, ac); break;
                case "leaves": foreach (var s in new[] { -1, 1 }) cv.Tri(wx, wy + 2, wx + s * (14 + k * 2), wy + 8 + k, wx + s * (10 + k), wy - 3, H("#4FAE4A")); break;
                case "crystal": foreach (var c in new[] { new[] { -6f, 7 }, new[] { 0f, 11 }, new[] { 6f, 8 } }) cv.Tri(wx + c[0] - 3, wy, wx + c[0] + 3, wy, wx + c[0], wy + c[1] + k * 2, Lgt(ac, 0.3f)); break;
                case "cloud": foreach (var c in new[] { new[] { -10f, 2 }, new[] { -4f, 5 }, new[] { 3f, 4 }, new[] { 9f, 1 } }) cv.Ellipse(wx + c[0], wy + c[1], 5 + k, 4 + k, H("#F4F6FB")); break;
                case "flames": foreach (var c in new[] { new[] { -7f, 8 }, new[] { -1f, 12 }, new[] { 5f, 9 } }) { cv.Tri(wx + c[0] - 3, wy, wx + c[0] + 3, wy, wx + c[0], wy + c[1] + k * 2, H("#F28C28")); cv.Tri(wx + c[0] - 1, wy, wx + c[0] + 2, wy, wx + c[0], wy + c[1] * 0.6f, H("#FFD54F")); } break;
                case "plates": for (int i = -2; i <= 2; i++) cv.Ellipse(wx + i * 5, wy + 3 - Mathf.Abs(i), 3, 4 + k, ac); break;
            }
            if (A.hood) cv.Ellipse(A.hx, A.hy - 2, A.hrx + 6, A.hry + 3, ac);
            if (A.finsDefault && string.IsNullOrEmpty(d.back)) cv.Tri(wx - 5, wy, wx + 5, wy, wx + 1, wy + 7 + k, ac);
            float tx = A.tailX, ty = A.tailY;
            switch (d.tail)
            {
                case 1: L(cv, tx, ty, tx + 5, ty + 3, m); L(cv, tx + 5, ty + 3, tx + 6, ty + 8, m); L(cv, tx + 1, ty, tx + 6, ty + 3, m); break;
                case 2: cv.Ellipse(tx + 4, ty + 3, 5 + k, 4 + k, m); cv.Ellipse(tx + 7, ty + 6, 3, 3, ac); break;
                case 3: cv.Tri(tx - 1, ty - 2, tx - 1, ty + 3, tx + 8 + k, ty + 5, H("#F28C28")); cv.Tri(tx, ty - 1, tx, ty + 2, tx + 6, ty + 3, H("#FFD54F")); break;
                case 4: L(cv, tx, ty, tx + 4, ty + 2, m); cv.Tri(tx + 3, ty, tx + 3, ty + 5, tx + 10 + k, ty + 4, H("#4FAE4A")); break;
                case 5: cv.Tri(tx - 1, ty - 1, tx + 9 + k, ty + 6 + k, tx + 9 + k, ty - 6 - k, ac); break;
                case 6: L(cv, tx, ty, tx + 6, ty + 1, m); L(cv, tx, ty + 1, tx + 6, ty + 2, m); cv.Ellipse(tx + 8, ty + 2, 3 + k, 3 + k, ac); break;
                case 7: L(cv, tx, ty, tx + 3, ty + 4, ac); L(cv, tx + 3, ty + 4, tx + 1, ty + 6, ac); L(cv, tx + 1, ty + 6, tx + 6, ty + 11, ac); L(cv, tx + 1, ty, tx + 4, ty + 4, ac); break;
                case 8: L(cv, tx, ty, tx + 8, ty - 1, m); L(cv, tx, ty + 1, tx + 8, ty, m); L(cv, tx + 7, ty - 1, tx + 9, ty - 1, dk); break;
                case 9: for (int i = 0; i < 3; i++) cv.Ellipse(tx + 2 + i * 3, ty + i * 2, 2.5f - i * 0.4f, 2.5f - i * 0.4f, i % 2 == 1 ? ac : m); break;
            }
        }

        static void DHead(Canvas cv, DesignData d, Anc A, Color32 m)
        {
            if (A.faceOnBody) return;
            float hx = A.hx, hy = A.hy, hrx = A.hrx, hry = A.hry;
            switch (d.head)
            {
                case 1: cv.Ellipse(hx, hy, hrx + 2, hry - 1, m); break;
                case 2: cv.Ellipse(hx, hy, hrx, hry, m); cv.Ellipse(hx - hrx + 1, hy - 2, 4, 3, m); break;
                case 3: cv.Ellipse(hx, hy, hrx, hry, m); cv.Tri(hx - hrx, hy - 1, hx - hrx - 5, hy - 3, hx - hrx + 3, hy - 4, m); break;
                case 4: R(cv, hx - hrx, hy - hry + 1, hx + hrx, hy + hry - 1, m); break;
                default: cv.Ellipse(hx, hy, hrx, hry, m); break;
            }
        }

        static void DCrown(Canvas cv, DesignData d, Anc A, Color32 m, Color32 ac, Color32 dk, Color32 lt, float k)
        {
            string c = !string.IsNullOrEmpty(d.crown) ? d.crown : A.crownDefault;
            float hx = A.hx, top = A.hy + A.hry - 1, w = A.hrx;
            var bone = H("#F2E8C9");
            switch (c)
            {
                case "ears_pointy": foreach (var s in new[] { -1, 1 }) { cv.Tri(hx + s * (w - 5), top - 1, hx + s * (w + 1), top - 1, hx + s * (w - 1), top + 7 + k, m); cv.Tri(hx + s * (w - 3), top, hx + s * w, top, hx + s * (w - 1), top + 4 + k, lt); } break;
                case "ears_round": foreach (var s in new[] { -1, 1 }) { cv.Ellipse(hx + s * (w - 2), top + 2, 3.5f, 3.5f, m); cv.Ellipse(hx + s * (w - 2), top + 2, 2, 2, lt); } break;
                case "ears_long": foreach (var s in new[] { -1, 1 }) { cv.Ellipse(hx + s * 4, top + 7 + k, 2.5f, 8 + k, m); cv.Ellipse(hx + s * 4, top + 7 + k, 1.2f, 6 + k, lt); } break;
                case "ears_big": foreach (var s in new[] { -1, 1 }) { cv.Tri(hx + s * 2, top - 2, hx + s * (w + 8), top + 1, hx + s * (w + 3), top + 10 + k, m); cv.Tri(hx + s * 4, top, hx + s * (w + 5), top + 2, hx + s * (w + 3), top + 7 + k, lt); } break;
                case "horns_small": foreach (var s in new[] { -1, 1 }) cv.Tri(hx + s * 3, top - 1, hx + s * 6, top - 1, hx + s * 5, top + 4 + k, bone); break;
                case "horns_big": foreach (var s in new[] { -1, 1 }) { cv.Tri(hx + s * 2, top - 1, hx + s * 6, top - 2, hx + s * (9 + k), top + 8 + k * 2, bone); L(cv, hx + s * 4, top, hx + s * (8 + k), top + 6 + k * 2, H("#C9BA8E")); } break;
                case "horn_one": cv.Tri(hx - 2, top - 1, hx + 2, top - 1, hx, top + 8 + k * 2, bone); break;
                case "antennae": foreach (var s in new[] { -1, 1 }) { L(cv, hx + s * 2, top, hx + s * (5 + k), top + 7 + k, dk); cv.Ellipse(hx + s * (5 + k), top + 8 + k, 1.6f, 1.6f, ac); } break;
                case "crest": for (int i = 0; i < 3; i++) cv.Tri(hx - 3 + i * 2, top - 1, hx - 1 + i * 2, top - 1, hx - 4 + i * 3, top + 5 + i + k, ac); break;
                case "sprout": L(cv, hx, top, hx, top + 4, H("#3E8E3A")); cv.Ellipse(hx - 3, top + 5, 3.5f, 2, H("#5BC14F")); cv.Ellipse(hx + 3, top + 6, 3.5f, 2, H("#5BC14F")); break;
                case "flame": cv.Tri(hx - 4, top - 1, hx + 4, top - 1, hx + 1, top + 8 + k * 2, H("#F28C28")); cv.Tri(hx - 2, top - 1, hx + 2, top - 1, hx, top + 5 + k, H("#FFD54F")); break;
                case "fin": cv.Tri(hx - 4, top - 1, hx + 4, top - 1, hx + 3, top + 7 + k, ac); break;
                case "spikes": for (int i = -1; i <= 1; i++) cv.Tri(hx + i * 4 - 2, top - 1, hx + i * 4 + 2, top - 1, hx + i * 4, top + 4 + k - Mathf.Abs(i), ac); break;
                case "tuft": foreach (var t in new[] { new[] { -2f, 4 }, new[] { 0f, 6 }, new[] { 2f, 4 } }) L(cv, hx + t[0], top, hx + t[0] * 2, top + t[1] + k, ac); break;
                case "crystal": cv.Tri(hx - 3, top - 1, hx + 3, top - 1, hx, top + 8 + k * 2, Lgt(ac, 0.4f)); L(cv, hx, top, hx, top + 6 + k, Lgt(ac, 0.7f)); break;
                case "halo": cv.Ring(hx, top + 5, 6 + k, 2, H("#FFE27A")); break;
                case "bolt": { var y = H("#FFD23F"); L(cv, hx - 1, top, hx + 2, top + 4, y); L(cv, hx + 2, top + 4, hx - 1, top + 5, y); L(cv, hx - 1, top + 5, hx + 3, top + 10 + k, y); L(cv, hx, top, hx + 3, top + 4, y); break; }
            }
            if (A.leafTop) foreach (var t in new[] { new[] { -6f, 6 }, new[] { 0f, 9 }, new[] { 6f, 6 } }) cv.Tri(hx + t[0] - 3, A.backY - 2, hx + t[0] + 3, A.backY - 2, hx + t[0], A.backY + t[1] + k, H("#4FAE4A"));
            if (A.antennaDefault && string.IsNullOrEmpty(d.crown)) foreach (var s in new[] { -1, 1 }) { L(cv, hx + s * 2, top, hx + s * 6, top + 6, dk); P(cv, hx + s * 6, top + 7, ac); }
        }

        static void DPattern(Canvas cv, DesignData d, Anc A, Color32 m, Color32 ac, Color32 dk, Color32 lt, int[] box, bool back)
        {
            int x0 = box[0], y0 = box[1], x1 = box[2], y1 = box[3];
            float cx = (x0 + x1) / 2f; int w = x1 - x0 + 1, h = y1 - y0 + 1;
            Color32 sh = Shd(m, 0.82f), hl = Lgt(m, 0.28f);
            Action<int, int, Color32> put = (x, y, c) => { var p = cv.Get(x, y); if (Same(p, m)) cv.Set(x, y, c); else if (Same(p, sh)) cv.Set(x, y, Shd(c, 0.82f)); else if (Same(p, hl)) cv.Set(x, y, Lgt(c, 0.28f)); };
            Action<float, float, float, float, Color32> ell = (ex, ey, rx, ry, c) => { for (int y = Mathf.FloorToInt(ey - ry); y <= Mathf.CeilToInt(ey + ry); y++) for (int x = Mathf.FloorToInt(ex - rx); x <= Mathf.CeilToInt(ex + rx); x++) { float a = (x + 0.5f - ex) / rx, b = (y + 0.5f - ey) / ry; if (a * a + b * b <= 1) put(x, y, c); } };
            string pat = back && d.pat == "belly" ? "none" : d.pat;
            switch (pat)
            {
                case "belly": ell(A.backX, y0 + h * 0.38f, w * 0.22f, h * 0.24f, lt); break;
                case "spots": for (int i = 0; i < 7; i++) ell(x0 + ((i * 37 + 11) % w), y0 + ((i * 23 + 7) % h), 1.6f, 1.4f, ac); break;
                case "stripes": for (int x = x0; x <= x1; x++) if (((x - x0) % 6) < 2) for (int y = y0; y <= y1; y++) put(x, y, dk); break;
                case "bands": for (int y = y0; y <= y1; y++) if (((y - y0) % 6) < 2) for (int x = x0; x <= x1; x++) put(x, y, ac); break;
                case "split": for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (x > cx + (y - y0) * 0.3f) put(x, y, ac); break;
                case "chevrons": for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (((y + Mathf.Abs(x - cx)) % 7) < 2) put(x, y, ac); break;
                case "rings": for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float r = Mathf.Sqrt((x - cx) * (x - cx) + (y - (y0 + h / 2f)) * (y - (y0 + h / 2f))); if (r % 6 < 1.4f) put(x, y, ac); } break;
                case "socks": for (int y = 0; y < y0 + h * 0.25f; y++) for (int x = x0; x <= x1; x++) put(x, y, lt); break;
            }
        }

        static void DFace(Canvas cv, DesignData d, Anc A, Color32 dk, Color32 iris)
        {
            var white = H("#FFFFFF"); var black = H("#1A1A1A");
            bool side = (d.arch == "fox" || d.arch == "lizard" || d.arch == "shell") && !A.frog;
            int cx = (int)(A.hx - (side ? 2 : 0));
            int ey = A.frog ? (int)(A.hy + A.hry + 3) : (int)(A.hy + (A.faceOnBody ? A.hry * 0.25f : 1));
            int sp = Mathf.Max(3, Mathf.Min(6, (int)(A.hrx * 0.5f)));
            if (A.stalkEyes)
            {
                foreach (var s in new[] { -1, 1 }) { L(cv, cx + s * 4, ey, cx + s * 5, ey + 5, dk); cv.Ellipse(cx + s * 5, ey + 7, 2.5f, 2.5f, white); cv.Rect(cx + s * 5 - 1, ey + 6, cx + s * 5, ey + 7, black); }
            }
            else
            {
                foreach (var s in new[] { -1, 1 })
                {
                    int ex = cx + s * sp;
                    switch (d.eyes)
                    {
                        case "big": cv.Ellipse(ex, ey, 3, 3.6f, black); cv.Ellipse(ex, ey - 0.5f, 2.2f, 2.6f, iris); cv.Rect(ex - 1, ey - 2, ex, ey - 1, black); cv.Set(ex - 1, ey + 1, white); cv.Set(ex, ey + 1, white); cv.Set(ex + 1, ey - 2, white); break;
                        case "sleepy": cv.Rect(ex - 2, ey, ex + 2, ey, black); cv.Set(ex - 3, ey + 1, black); cv.Set(ex + 3, ey + 1, black); break;
                        case "fierce": cv.Ellipse(ex, ey, 2.6f, 2.4f, white); cv.Rect(ex - 1, ey - 1, ex, ey + 1, black); cv.Line(ex + 3 * s, ey + 3, ex - 3 * s, ey + 1, black); break;
                        case "visor": cv.Rect(ex - 3, ey - 1, ex + 3, ey + 1, H("#7FE7FF")); cv.Rect(ex - 3, ey, ex + 3, ey, H("#C8F6FF")); break;
                        case "dot": cv.Rect(ex - 1, ey - 1, ex, ey, black); break;
                        case "glow": cv.Ellipse(ex, ey, 2.5f, 2.5f, H("#FFF59D")); cv.Rect(ex, ey - 1, ex, ey + 1, H("#F57F17")); break;
                        default: cv.Ellipse(ex, ey, 2.5f, 3, black); cv.Ellipse(ex, ey - 0.5f, 1.6f, 2, iris); cv.Set(ex - 1, ey, white); cv.Set(ex - 1, ey + 1, white); break;
                    }
                }
            }
            if ((d.stage <= 1) && (d.eyes == "big" || d.eyes == "normal") && !A.stalkEyes) foreach (var s2 in new[] { -1, 1 }) cv.Ellipse(cx + s2 * (sp + 3), ey - 3, 1.8f, 1.1f, new Color32(255, 140, 150, 200));
            if (A.beak) { cv.Tri(cx - 2, ey - 2, cx + 2, ey - 2, cx, ey - 6, H("#F2A33A")); return; }
            int my = ey - 4 - (A.hry > 7 ? 1 : 0);
            if (d.mouth == 1) { cv.Set(cx - 1, my, dk); cv.Set(cx + 1, my, dk); cv.Set(cx, my - 1, dk); cv.Tri(cx - 2, my, cx - 1, my, cx - 1.5f, my - 2, white); cv.Tri(cx + 1, my, cx + 2, my, cx + 1.5f, my - 2, white); }
            else if (d.mouth == 2) cv.Ellipse(cx, my, 1.6f, 1.2f, H("#3A1E1E"));
            else { cv.Set(cx - 2, my + 1, dk); cv.Set(cx - 1, my, dk); cv.Set(cx, my, dk); cv.Set(cx + 1, my, dk); cv.Set(cx + 2, my + 1, dk); }
        }

        static int[] DShade(Canvas cv, Color32 m)
        {
            int x0 = 48, y0 = 48, x1 = -1, y1 = -1;
            for (int y = 0; y < 48; y++) for (int x = 0; x < 48; x++) if (Same(cv.Get(x, y), m)) { x0 = Mathf.Min(x0, x); x1 = Mathf.Max(x1, x); y0 = Mathf.Min(y0, y); y1 = Mathf.Max(y1, y); }
            if (x1 < 0) return new[] { 0, 0, 47, 47 };
            float w = Mathf.Max(1, x1 - x0), h = Mathf.Max(1, y1 - y0);
            Color32 sh = Shd(m, 0.82f), hl = Lgt(m, 0.28f);
            for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++)
            {
                if (!Same(cv.Get(x, y), m)) continue;
                float t = (x - x0) / w * 0.45f + (y1 - y) / h * 0.55f;
                bool edge = (!Same(cv.Get(x + 1, y), m) && cv.Get(x + 1, y).a == 0) || (!Same(cv.Get(x, y - 1), m) && cv.Get(x, y - 1).a == 0);
                if (t > 0.66f || (edge && t > 0.45f)) cv.Set(x, y, sh);
                else if (t < 0.2f) cv.Set(x, y, hl);
            }
            return new[] { x0, y0, x1, y1 };
        }


        // ---------------- the eight legends: hand-designed (port of LEGEND_ART in SpriteFactory.Design.js) ----------------
        class LegendEyes { public float[][] eyes = new float[0][]; public bool fierce, glow, none; }
        static void Serp(Canvas cv, float[][] pts, Func<float, float> r, Color32 c)
        {
            for (int i = 0; i < pts.Length - 1; i++)
            {
                float ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
                for (float t = 0; t <= 1.0001f; t += 0.12f) { float rr = r((i + t) / (pts.Length - 1)); cv.Ellipse(ax + (bx - ax) * t, ay + (by - ay) * t, rr, rr, c); }
            }
        }
        static float[] V2(float x, float y) { return new[] { x, y }; }
        static LegendEyes LegendArt(Canvas cv, string name, Color32 M, Color32 AC, Color32 dk, Color32 lt)
        {
            var e = new LegendEyes();
            switch (name)
            {
                case "Lumivale":
                {
                    var path = new[] { V2(3, 7), V2(9, 4), V2(17, 4), V2(24, 7), V2(29, 12), V2(30, 18), V2(26, 23), V2(19, 25), V2(13, 28), V2(12, 33), V2(16, 37), V2(23, 38) };
                    Color32 silver = AC, glint = Lgt(AC, 0.6f);
                    cv.Tri(26, 21, 42, 30, 40, 18, silver); cv.Tri(28, 21, 44, 27, 40, 19, glint);
                    cv.Tri(14, 27, 2, 36, 6, 24, silver); cv.Tri(13, 27, 3, 34, 6, 26, glint);
                    for (int i = 1; i < path.Length - 2; i += 2) { float x = path[i][0], y = path[i][1]; cv.Tri(x - 2, y + 3, x + 2, y + 3, x - 1, y + 7, silver); }
                    Serp(cv, path, t => 2.6f + t * 2.6f, M);
                    var belly = new float[8][]; for (int i = 0; i < 8; i++) belly[i] = V2(path[i + 2][0] - 1, path[i + 2][1] - 2);
                    Serp(cv, belly, t => 1.3f, lt);
                    cv.Tri(3, 7, 0, 13, 6, 9, silver); cv.Tri(3, 7, 0, 1, 6, 5, silver);
                    cv.Ellipse(29, 39, 8, 5, M); cv.Tri(33, 36, 33, 42, 45, 38, M); cv.Tri(34, 36, 44, 37, 34, 33, dk);
                    cv.Tri(24, 41, 29, 43, 11, 47, glint); cv.Tri(27, 43, 32, 44, 18, 47, silver);
                    cv.Tri(30, 34, 35, 34, 26, 29, silver);
                    L(cv, 18, 26, 15, 22, dk); L(cv, 25, 22, 24, 18, dk);
                    foreach (var p in new[] { V2(20, 7), V2(28, 14), V2(23, 24), V2(14, 31), V2(20, 38) }) { P(cv, p[0], p[1], H("#FFF3B0")); P(cv, p[0] + 1, p[1], H("#FFE27A")); }
                    e.eyes = new[] { V2(33, 40) }; e.fierce = true; break;
                }
                case "Nocturnis":
                {
                    cv.Ring(24, 30, 15, 15, AC); cv.Ring(24, 30, 14, 14, AC);
                    foreach (var s in new[] { -1, 1 }) { cv.Tri(24, 24, 24 + s * 22, 40, 24 + s * 18, 10, dk); for (int i = 0; i < 3; i++) cv.Tri(24 + s * (10 + i * 4), 14 + i * 2, 24 + s * (13 + i * 4), 14 + i * 2, 24 + s * (11 + i * 4), 6 + i * 3, dk); }
                    cv.Ellipse(24, 24, 7, 10, M); cv.Tri(18, 18, 30, 18, 24, 2, M); cv.Tri(20, 14, 23, 14, 17, 4, M); cv.Tri(25, 14, 28, 14, 31, 4, M);
                    cv.Ellipse(24, 36, 6, 6, M); cv.Tri(19, 39, 22, 40, 16, 47, M); cv.Tri(26, 40, 29, 39, 32, 47, M);
                    cv.Tri(20, 26, 28, 26, 24, 20, AC);
                    e.eyes = new[] { V2(22, 37), V2(26, 37) }; e.glow = true; break;
                }
                case "Solarmane":
                {
                    foreach (var lx in new[] { 14, 19, 31, 36 }) R(cv, lx - 2, 2, lx + 1, 12, dk);
                    cv.Ellipse(27, 15, 14, 7, M); L(cv, 41, 16, 46, 24, M); L(cv, 41, 17, 46, 25, M); cv.Ellipse(46, 26, 2, 3, H("#F28C28"));
                    for (int i = 0; i < 12; i++) { float a = i / 12f * Mathf.PI * 2; cv.Tri(14 + Mathf.Cos(a) * 4, 28 + Mathf.Sin(a) * 4, 14 + Mathf.Cos(a + 0.4f) * 4, 28 + Mathf.Sin(a + 0.4f) * 4, 14 + Mathf.Cos(a + 0.2f) * 13, 28 + Mathf.Sin(a + 0.2f) * 13, i % 2 == 1 ? H("#F28C28") : AC); }
                    cv.Ellipse(14, 28, 9, 8, H("#FFB547")); cv.Ellipse(13, 26, 6, 5, M); cv.Ellipse(9, 24, 3, 2, lt);
                    e.eyes = new[] { V2(11, 28), V2(16, 28) }; e.fierce = true; break;
                }
                case "Stormcrown":
                {
                    foreach (var s in new[] { -1, 1 }) { cv.Tri(24, 22, 24 + s * 23, 38, 24 + s * 8, 14, M); for (int i = 0; i < 4; i++) cv.Tri(24 + s * (9 + i * 4), 20 + i * 4, 24 + s * (13 + i * 4), 21 + i * 4, 24 + s * (12 + i * 4), 14 + i * 3, AC); }
                    cv.Ellipse(24, 20, 6, 9, M); cv.Tri(20, 12, 28, 12, 24, 2, AC); cv.Tri(21, 8, 24, 8, 18, 3, AC); cv.Tri(24, 8, 27, 8, 30, 3, AC);
                    cv.Ellipse(24, 32, 6, 5, M); cv.Tri(26, 30, 26, 33, 33, 30, H("#F2A33A"));
                    var y = H("#FFE14D");
                    foreach (var b in new[] { V2(19, 6), V2(24, 9), V2(29, 6) }) { float x = b[0], h = b[1]; L(cv, x, 36, x + 2, 36 + h * 0.5f, y); L(cv, x + 2, 36 + h * 0.5f, x, 36 + h * 0.6f, y); L(cv, x, 36 + h * 0.6f, x + 2, 36 + h, y); }
                    e.eyes = new[] { V2(22, 33), V2(26, 33) }; e.fierce = true; break;
                }
                case "Glaciel":
                {
                    R(cv, 12, 2, 19, 8, dk); R(cv, 29, 2, 36, 8, dk);
                    R(cv, 11, 8, 37, 30, M); cv.Tri(11, 30, 37, 30, 24, 40, M);
                    foreach (var s in new[] { -1, 1 }) { cv.Ellipse(24 + s * 17, 22, 5, 8, M); cv.Tri(24 + s * 15, 14, 24 + s * 20, 14, 24 + s * 19, 4, Lgt(AC, 0.5f)); cv.Tri(24 + s * 14, 29, 24 + s * 20, 30, 24 + s * 23, 40, Lgt(M, 0.5f)); }
                    foreach (var p in new[] { V2(17, 15), V2(24, 12), V2(31, 15), V2(24, 20) }) { cv.Ellipse(p[0], p[1], 2, 2, AC); P(cv, p[0], p[1], H("#FFFFFF")); }
                    cv.Tri(18, 38, 30, 38, 24, 47, Lgt(M, 0.6f));
                    R(cv, 15, 33, 33, 35, H("#1E2A4A")); R(cv, 18, 34, 30, 34, H("#9FF3FF"));
                    e.none = true; break;
                }
                case "Terragon":
                {
                    foreach (var lx in new[] { 12, 18, 30, 36 }) R(cv, lx - 2, 2, lx + 2, 10, dk);
                    cv.Ellipse(26, 14, 15, 8, M); L(cv, 40, 12, 47, 6, M); L(cv, 40, 13, 47, 7, M); L(cv, 40, 14, 46, 8, M);
                    for (int i = 0; i < 5; i++) cv.Tri(16 + i * 5, 20, 21 + i * 5, 20, 18 + i * 5, 28 + (i % 2) * 3, AC);
                    cv.Ellipse(10, 22, 7, 6, M); cv.Tri(4, 20, 4, 24, -1, 21, M); cv.Tri(7, 26, 11, 27, 6, 34, H("#F2E8C9")); cv.Tri(11, 27, 14, 26, 15, 33, H("#F2E8C9"));
                    L(cv, 18, 10, 34, 10, H("#FF8A3D")); L(cv, 22, 16, 30, 13, H("#FF8A3D"));
                    e.eyes = new[] { V2(7, 23), V2(11, 23) }; e.fierce = true; break;
                }
                case "Verdantus":
                {
                    foreach (var lx in new[] { 17, 21, 31, 35 }) { L(cv, lx, 2, lx, 15, dk); L(cv, lx + 1, 2, lx + 1, 15, dk); }
                    cv.Ellipse(26, 18, 11, 5, M); cv.Ellipse(16, 25, 3, 6, M);
                    cv.Ellipse(14, 31, 5, 4, M); cv.Tri(10, 29, 10, 32, 6, 30, M);
                    var wood = H("#8D6E4A"); var pink = H("#F7A8D0"); var gold = H("#FFE27A");
                    foreach (var s in new[] { -1, 1 })
                    {
                        L(cv, 14 + s, 34, 14 + s * 8, 44, wood); L(cv, 14 + s * 4, 38, 14 + s * 10, 39, wood); L(cv, 14 + s * 6, 41, 14 + s * 4, 47, wood);
                        foreach (var f in new[] { V2(14 + s * 8, 45), V2(14 + s * 10, 40), V2(14 + s * 4, 47) }) { cv.Ellipse(f[0], f[1], 2, 2, pink); P(cv, f[0], f[1], gold); }
                    }
                    cv.Ellipse(37, 19, 3, 2, lt); foreach (var p in new[] { V2(22, 20), V2(30, 21), V2(26, 16) }) cv.Ellipse(p[0], p[1], 1.5f, 1.5f, AC);
                    e.eyes = new[] { V2(12, 32), V2(16, 32) }; break;
                }
                case "Abyssora":
                {
                    cv.Ellipse(22, 20, 17, 10, M); cv.Tri(36, 18, 47, 30, 47, 10, M); cv.Tri(18, 28, 26, 28, 20, 42, M);
                    cv.Ellipse(20, 15, 13, 5, Lgt(M, 0.55f));
                    foreach (var s in new[] { -1, 1 }) cv.Tri(14 + s * 2, 14, 18 + s * 2, 14, 10 + s * 6, 6, dk);
                    var lure = H("#B8FFF2");
                    L(cv, 10, 28, 6, 36, AC); cv.Ellipse(6, 37, 2, 2, lure); L(cv, 14, 29, 13, 38, AC); cv.Ellipse(13, 39, 2, 2, lure);
                    L(cv, 6, 16, 14, 17, dk);
                    foreach (var p in new[] { V2(26, 23), V2(31, 21), V2(21, 25) }) cv.Ellipse(p[0], p[1], 1.5f, 1.5f, AC);
                    e.eyes = new[] { V2(9, 21) }; e.glow = true; break;
                }
                default: return null;
            }
            return e;
        }
        static void DrawLegendEyes(Canvas cv, LegendEyes info)
        {
            if (info == null || info.none) return;
            foreach (var p in info.eyes)
            {
                int x = (int)p[0], y = (int)p[1];
                if (info.glow) { cv.Ellipse(x, y, 2.5f, 2, H("#FFF59D")); cv.Rect(x, y - 1, x, y, H("#F57F17")); }
                else { cv.Ellipse(x, y, 2.4f, 2, H("#FFFFFF")); cv.Rect(x - 1, y - 1, x, y, H("#1A1A1A")); cv.Line(x - 2, y + 2, x + 2, y + 1, H("#1A1A1A")); }
            }
        }


        // ---------------- the starter lines: hand-designed (port of STARTER_ART in SpriteFactory.Design.js) ----------------
        static Color32 Cream { get { return H("#F7E8C4"); } }
        static void Flame(Canvas cv, float x, float y, float h, float w) { cv.Tri(x - w, y, x + w, y, x + w * 0.3f, y + h, H("#F28C28")); cv.Tri(x - w * 0.5f, y, x + w * 0.5f, y, x, y + h * 0.6f, H("#FFD54F")); }
        class SEye { public float x, y; public string st; public SEye(float x, float y, string st) { this.x = x; this.y = y; this.st = st; } }
        static SEye[] StarterArt(Canvas cv, string name, Color32 M, Color32 AC, Color32 dk, Color32 lt)
        {
            var leaf = H("#5BC14F"); var stem = H("#3E8E3A");
            switch (name)
            {
                case "Thornling":
                    for (int i = 0; i < 9; i++) { float a = Mathf.PI * (0.02f + i * 0.12f); cv.Tri(24 + Mathf.Cos(a - 0.12f) * 8, 12 + Mathf.Sin(a - 0.12f) * 7, 24 + Mathf.Cos(a + 0.12f) * 8, 12 + Mathf.Sin(a + 0.12f) * 7, 24 + Mathf.Cos(a) * 16, 12 + Mathf.Sin(a) * 14, i % 2 == 1 ? AC : leaf); }
                    cv.Ellipse(17, 3, 3.5f, 2, dk); cv.Ellipse(31, 3, 3.5f, 2, dk);
                    cv.Ellipse(24, 12, 10, 8, M);
                    cv.Ellipse(24, 11, 6, 5, Cream);
                    cv.Ellipse(24, 10, 1.6f, 1.1f, dk);
                    L(cv, 24, 20, 24, 24, stem); cv.Ellipse(21, 25, 3, 1.6f, leaf); cv.Ellipse(27, 25.5f, 3, 1.6f, leaf);
                    return new[] { new SEye(20, 14, "big"), new SEye(28, 14, "big") };
                case "Thornback":
                    foreach (var lx in new[] { 14, 18, 31, 35 }) R(cv, lx - 1, 2, lx + 1, 9, dk);
                    L(cv, 38, 12, 44, 15, M); L(cv, 44, 15, 45, 20, M); cv.Tri(43, 19, 47, 21, 46, 26, leaf);
                    for (int i = 0; i < 6; i++) cv.Tri(17 + i * 4, 16, 21 + i * 4, 16, 18 + i * 4.5f, 26 - Mathf.Abs(i - 2.5f) * 1.5f, AC);
                    cv.Ellipse(26, 13, 13, 7, M); cv.Ellipse(26, 10, 9, 3, Cream);
                    cv.Ellipse(12, 18, 7.5f, 6.5f, M); cv.Ellipse(10, 16, 4.5f, 3.5f, Cream); cv.Ellipse(6, 16, 1.6f, 1.2f, dk);
                    cv.Tri(11, 23, 15, 23, 13, 29, AC);
                    return new[] { new SEye(11, 19, "normal") };
                case "Thorncrest":
                    foreach (var lx in new[] { 12, 18, 32, 38 }) R(cv, lx - 2, 2, lx + 2, 10, dk);
                    cv.Ellipse(26, 15, 16, 9, M); cv.Ellipse(26, 11, 11, 3.5f, Cream);
                    foreach (var b in new[] { new[] { 18f, 26, 6 }, new[] { 26f, 29, 7 }, new[] { 34f, 26, 6 }, new[] { 22f, 33, 5 }, new[] { 31f, 33, 5 } }) cv.Ellipse(b[0], b[1], b[2], b[2] * 0.8f, stem);
                    foreach (var r in new[] { new[] { 18f, 28 }, new[] { 26f, 32 }, new[] { 34f, 28 }, new[] { 22f, 35 }, new[] { 30f, 36 }, new[] { 26f, 26 } }) { cv.Ellipse(r[0], r[1], 2.6f, 2.2f, H("#F48FB1")); P(cv, r[0], r[1], H("#FFE27A")); }
                    cv.Ellipse(10, 21, 8.5f, 7, M); cv.Ellipse(8, 19, 5, 3.5f, Cream); cv.Ellipse(3, 19, 1.8f, 1.4f, dk);
                    cv.Tri(7, 27, 11, 27, 6, 34, AC); cv.Tri(11, 27, 15, 27, 15, 33, AC);
                    return new[] { new SEye(9, 22, "fierce") };
                case "Cindercub":
                    cv.Ellipse(34, 12, 4, 7, M); Flame(cv, 36, 17, 10, 3.5f);
                    cv.Ellipse(19, 3, 3, 2, dk); cv.Ellipse(29, 3, 3, 2, dk);
                    cv.Ellipse(24, 11, 8, 8, M); cv.Ellipse(24, 10, 5, 6, Cream);
                    foreach (var s2 in new[] { -1, 1 }) { cv.Tri(24 + s2 * 2, 29, 24 + s2 * 8, 28, 24 + s2 * 7, 38, M); cv.Tri(24 + s2 * 4, 30, 24 + s2 * 7, 29.5f, 24 + s2 * 6.5f, 35, dk); }
                    cv.Ellipse(24, 25, 8.5f, 7, M); cv.Ellipse(24, 22, 4.5f, 3, Cream); cv.Ellipse(24, 23, 1.6f, 1.1f, dk);
                    Flame(cv, 24, 31, 4, 2);
                    return new[] { new SEye(20, 26, "big"), new SEye(28, 26, "big") };
                case "Cinderfang":
                    foreach (var lx in new[] { 13, 18, 31, 36 }) { R(cv, lx - 1, 3, lx + 1, 11, M); Flame(cv, lx, 1, 3, 2); }
                    cv.Ellipse(25, 15, 12, 6, M); cv.Ellipse(23, 12, 8, 3, Cream);
                    L(cv, 36, 17, 42, 22, M); L(cv, 36, 18, 42, 23, M); Flame(cv, 43, 21, 12, 4);
                    cv.Ellipse(14, 20, 4, 4, Cream);
                    cv.Ellipse(11, 25, 6, 5, M); cv.Tri(6, 24, 6, 27, 1, 24, M); cv.Ellipse(5, 24, 2, 1.5f, Cream);
                    foreach (var ex in new[] { 9, 14 }) cv.Tri(ex - 2, 28, ex + 1, 28, ex - 1, 34, M);
                    return new[] { new SEye(9, 26, "fierce") };
                case "Cindermaw":
                    Flame(cv, 36, 10, 16, 4);
                    R(cv, 18, 2, 21, 11, M); R(cv, 27, 2, 30, 11, M); R(cv, 16, 2, 21, 3, dk); R(cv, 27, 2, 32, 3, dk);
                    cv.Ellipse(24, 18, 8, 9, M); cv.Ellipse(24, 16, 5, 6, Cream);
                    R(cv, 19, 12, 29, 13, AC);
                    foreach (var s2 in new[] { -1, 1 }) { cv.Ellipse(24 + s2 * 10, 20, 3, 6, M); cv.Ellipse(24 + s2 * 11, 13, 3.2f, 3.2f, AC); Flame(cv, 24 + s2 * 11, 14, 5, 2); }
                    for (int i = 0; i < 5; i++) Flame(cv, 17 + i * 3.5f, 31, 7 + (i % 2) * 4, 2.2f);
                    cv.Ellipse(24, 32, 7.5f, 6.5f, M); cv.Ellipse(24, 29, 4, 2.6f, Cream); cv.Ellipse(24, 30, 1.5f, 1, dk);
                    foreach (var s2 in new[] { -1, 1 }) cv.Tri(24 + s2 * 3, 37, 24 + s2 * 7, 36, 24 + s2 * 7, 44, M);
                    return new[] { new SEye(21, 33, "fierce"), new SEye(27, 33, "fierce") };
                case "Driplet":
                    cv.Tri(31, 6, 31, 9, 40, 5, AC);
                    cv.Ellipse(19, 3, 3, 2, dk); cv.Ellipse(29, 3, 3, 2, dk);
                    cv.Ellipse(24, 11, 8, 8, M); cv.Ellipse(24, 10, 5, 6, Cream);
                    cv.Ellipse(24, 24, 8.5f, 7.5f, M); cv.Tri(20, 30, 28, 30, 25, 38, M);
                    cv.Ellipse(24, 21, 5, 3.2f, Cream); cv.Ellipse(24, 22, 1.6f, 1.1f, dk);
                    foreach (var s2 in new[] { -1, 1 }) { cv.Ellipse(24 + s2 * 8, 28, 2, 2, M); L(cv, 24 + s2 * 3, 21, 24 + s2 * 8, 22, dk); }
                    return new[] { new SEye(20, 25, "big"), new SEye(28, 25, "big") };
                case "Dripfin":
                    cv.Tri(37, 12, 47, 20, 47, 5, AC);
                    cv.Ellipse(24, 12, 15, 6, M); cv.Ellipse(22, 9, 10, 2.6f, Cream);
                    foreach (var lx in new[] { 14, 19, 28, 33 }) { cv.Ellipse(lx, 4, 2.5f, 3, M); cv.Ellipse(lx, 2, 3, 1.4f, dk); }
                    cv.Tri(20, 17, 30, 17, 26, 25, AC);
                    cv.Ellipse(9, 17, 7, 5.5f, M); cv.Ellipse(7, 15, 4, 2.6f, Cream); cv.Ellipse(3, 16, 1.5f, 1.1f, dk);
                    cv.Tri(8, 21, 12, 21, 12, 27, AC);
                    L(cv, 5, 14, 0, 13, dk); L(cv, 5, 15, 0, 16, dk);
                    return new[] { new SEye(8, 18, "normal") };
                case "Driptitan":
                    cv.Tri(33, 4, 45, 10, 44, 0, AC);
                    R(cv, 17, 2, 21, 10, M); R(cv, 27, 2, 31, 10, M); R(cv, 15, 2, 21, 3, dk); R(cv, 27, 2, 33, 3, dk);
                    cv.Ellipse(24, 19, 10, 10, M); cv.Ellipse(24, 17, 6, 7, Cream);
                    foreach (var s2 in new[] { -1, 1 }) { cv.Tri(24 + s2 * 7, 26, 24 + s2 * 15, 27, 24 + s2 * 11, 32, Lgt(AC, 0.5f)); cv.Ellipse(24 + s2 * 12, 18, 3.5f, 7, M); }
                    cv.Ellipse(36, 15, 6, 8, Lgt(AC, 0.3f)); cv.Ring(36, 15, 3.5f, 5, Shd(AC, 0.7f));
                    cv.Ellipse(24, 33, 8, 6.5f, M); cv.Ellipse(24, 30, 5, 3, Cream); cv.Ellipse(24, 31, 1.6f, 1.1f, dk);
                    foreach (var s2 in new[] { -1, 1 }) cv.Tri(24 + s2 * 2, 29, 24 + s2 * 4, 29, 24 + s2 * 3, 24, H("#EAF8FF"));
                    cv.Tri(20, 38, 28, 38, 24, 46, Lgt(AC, 0.5f)); L(cv, 24, 39, 24, 44, H("#EAF8FF"));
                    return new[] { new SEye(21, 34, "fierce"), new SEye(27, 34, "fierce") };
            }
            return null;
        }
        static void StarterEyes(Canvas cv, SEye[] eyes)
        {
            var white = H("#FFFFFF"); var black = H("#1A1A1A");
            foreach (var e in eyes)
            {
                int x = (int)e.x, y = (int)e.y;
                if (e.st == "big") { cv.Ellipse(x, y, 2.2f, 2.8f, black); cv.Set(x - 1, y + 1, white); cv.Set(x, y + 1, white); cv.Set(x - 1, y, white); cv.Set(x + 1, y - 1, H("#9AA0B4")); }
                else if (e.st == "fierce") { cv.Ellipse(x, y, 2.2f, 2, white); cv.Rect(x - 1, y - 1, x, y, black); cv.Line(x - 2, y + 2, x + 2, y + 1, black); }
                else { cv.Ellipse(x, y, 1.8f, 2.2f, black); cv.Set(x - 1, y + 1, white); cv.Set(x - 1, y, white); }
            }
        }

        static Color32 C32(Color c) { return new Color32((byte)(int)(c.r * 255), (byte)(int)(c.g * 255), (byte)(int)(c.b * 255), 255); }

        static void DesignCreature(Canvas cv, SpeciesData s, bool back)
        {
            var d = s.Design;
            int st = Mathf.Clamp(d.stage <= 0 ? 1 : d.stage, 1, 3);
            float k = new[] { 0.9f, 1.7f, 2.4f }[st - 1];
            Color32 M = C32(s.Main), AC = C32(s.Accent);
            Color32 dk = Shd(M, 0.55f), lt = Lgt(M, 0.5f);
            {
                var probeS = new Canvas(48, 48);
                if (StarterArt(probeS, s.Name, M, AC, dk, lt) != null) { var eyes = StarterArt(cv, s.Name, M, AC, dk, lt); DShade(cv, M); if (!back) StarterEyes(cv, eyes); return; }
            }
            if (d.legend)
            {
                var cv2 = new Canvas(48, 48);
                var info = LegendArt(cv2, s.Name, M, AC, dk, lt);
                if (info != null) { LegendArt(cv, s.Name, M, AC, dk, lt); DShade(cv, M); if (!back) DrawLegendEyes(cv, info); return; }
            }
            var probe = new Canvas(48, 48);
            var A = DBody(probe, d, M, dk, k, AC);
            DBehind(cv, d, A, M, AC, dk, lt, k);
            var A2 = DBody(cv, d, M, dk, k, AC);
            DHead(cv, d, A2, M);
            if (A2.shellAt != null)
            {
                float sx = A2.shellAt[0], sy = A2.shellAt[1], rx = A2.shellAt[2], ry = A2.shellAt[3];
                var sd = Shd(AC, 0.7f);
                if (A2.dome) { cv.Ellipse(sx, sy, rx, ry, AC); for (int i = -1; i <= 1; i++) cv.Ellipse(sx + i * rx * 0.55f, sy + 1, rx * 0.22f, ry * 0.4f, sd); }
                else if (d.sk == 1) { cv.Tri(sx - rx, sy - ry * 0.6f, sx + rx, sy - ry * 0.6f, sx + rx * 0.3f, sy + ry * 1.5f, AC); for (int i = 1; i < 4; i++) L(cv, sx - rx + i * rx * 0.45f, sy - ry * 0.6f + i * ry * 0.5f, sx + rx - i * rx * 0.2f, sy - ry * 0.6f + i * ry * 0.5f, sd); }
                else if (d.sk == 2) { cv.Ellipse(sx, sy, rx, ry * 0.8f, AC); for (int i = -2; i <= 2; i++) cv.Tri(sx + i * rx * 0.4f - 2, sy + ry * 0.5f, sx + i * rx * 0.4f + 2, sy + ry * 0.5f, sx + i * rx * 0.45f, sy + ry * 0.8f + 5 - Mathf.Abs(i), sd); cv.Ring(sx, sy, rx * 0.45f, ry * 0.4f, sd); }
                else { cv.Ellipse(sx, sy, rx, ry, AC); cv.Ring(sx, sy, rx * 0.55f, ry * 0.55f, sd); cv.Ring(sx, sy, rx * 0.25f, ry * 0.25f, sd); }
                cv.Ellipse(sx - rx * 0.35f, sy + ry * 0.45f, 2.5f, 1.5f, Lgt(AC, 0.5f));
            }
            if (A2.wingSpots != null) foreach (var w in A2.wingSpots) { cv.Ellipse(w[0], w[1], 3, 3, lt); cv.Ellipse(w[0], w[1], 1.5f, 1.5f, dk); }
            var box = DShade(cv, M);
            DPattern(cv, d, A2, M, AC, dk, lt, box, back);
            DCrown(cv, d, A2, M, AC, dk, lt, k);
            if (!back) DFace(cv, d, A2, dk, Shd(AC, 0.6f));
            if (d.legend) for (int i = 0; i < 6; i++) cv.Set(6 + i * 7, 42 - (i % 2) * 3, H("#FFE27A"));
        }
    }
}
