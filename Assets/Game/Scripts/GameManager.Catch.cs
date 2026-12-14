using System.Collections;
using UnityEngine;

namespace MonsterGame
{
    // The Gen 5-style catching animation and the shiny sparkle.
    public partial class GameManager
    {
        enum CatchPhase { None, Throw, Absorb, Drop, Rest, Wobble, Click, Caught, Burst }

        CatchPhase catchPhase = CatchPhase.None;
        float catchT, catchDur = 1f;
        float sparkE = -1f, sparkP = -1f;   // time since a shiny foe / your shiny came out (-1 = none)

        IEnumerator CatchStep(CatchPhase ph, float dur)
        {
            if (!BattleAnimsOn) dur *= 0.5f;
            catchPhase = ph;
            catchT = 0f;
            catchDur = dur;
            while (catchT < dur) yield return null;   // catchT is moved on in UpdateBattle
        }

        static float Smooth(float p) { p = Mathf.Clamp01(p); return p * p * (3f - 2f * p); }

        void DrawRotated(Rect r, Texture tex, float deg, Vector2 pivot, Color col)
        {
            var m = GUI.matrix;
            var old = GUI.color;
            GUI.color = col;
            GUI.matrix = m * Matrix4x4.TRS(new Vector3(pivot.x, pivot.y, 0f), Quaternion.Euler(0f, 0f, deg), Vector3.one)
                           * Matrix4x4.TRS(new Vector3(-pivot.x, -pivot.y, 0f), Quaternion.Euler(0f, 0f, 0f), Vector3.one);
            GUI.DrawTexture(r, tex);
            GUI.matrix = m;
            GUI.color = old;
        }

        void DrawOrbAt(Vector2 c, float size, float deg, Color col, Vector2 pivot)
        {
            DrawRotated(new Rect(c.x - size / 2f, c.y - size / 2f, size, size), OrbTex(thrownOrb), deg, pivot, col);
        }

        void DrawCatch(Rect foeRect, Texture2D foeTex, float ox, float sizeE, float vw)
        {
            EnsureFxTextures();
            float p = Mathf.Clamp01(catchT / catchDur);
            const float os = 56f;                                          // orb size on screen
            var from = new Vector2(ox + 170f, 420f);                       // thrown from your side
            var hover = new Vector2(ox + 710f, Mathf.Max(60f, 250f - sizeE * 0.8f - 10f));
            var ground = new Vector2(ox + 710f, 250f - os / 2f + 2f);
            var foeC = foeRect.center;
            var red = new Color(1f, 0.35f, 0.35f, 1f);

            switch (catchPhase)
            {
                case CatchPhase.Throw:
                {
                    DrawMon(foeRect, foeTex, true, 256f, vw);
                    var c = Vector2.Lerp(from, hover, p) + new Vector2(0f, -200f * Mathf.Sin(p * Mathf.PI));
                    float sz = os * (0.75f + 0.25f * p);
                    DrawOrbAt(c, sz, p * 900f, Color.white, c);
                    break;
                }
                case CatchPhase.Absorb:
                {
                    // the orb pops open and pulls the MonCub in as red light
                    float k = Smooth(p);
                    var c = Vector2.Lerp(foeC, hover, k);
                    float w = foeRect.width * (1f - k), h = foeRect.height * (1f - k);
                    if (w > 2f)
                    {
                        var old = GUI.color;
                        GUI.color = Color.Lerp(new Color(1f, 0.6f, 0.6f, 1f), red, k);
                        GUI.DrawTexture(new Rect(c.x - w / 2f, c.y - h / 2f, w, h), foeTex);
                        GUI.color = A(Color.white, 0.55f * (1f - k));   // washed in light
                        GUI.DrawTexture(new Rect(c.x - w / 2f, c.y - h / 2f, w, h), foeTex);
                        GUI.color = old;
                    }
                    Line(hover, foeC, 14f * (1f - k) + 2f, A(new Color(1f, 0.55f, 0.55f), 0.75f * (1f - k * 0.6f)));
                    float bob = Mathf.Sin(p * Mathf.PI * 2f) * 3f;
                    DrawOrbAt(hover + new Vector2(0, bob), os, 0f, Color.white, hover);
                    Dot(hover + new Vector2(0, -os * 0.35f), 26f + 14f * Mathf.Sin(p * Mathf.PI), A(Color.white, 0.85f * (1f - p * 0.5f)));
                    Ring(hover, os * 0.6f + 50f * p, A(new Color(1f, 0.6f, 0.6f), 1f - p));
                    break;
                }
                case CatchPhase.Drop:
                {
                    // falls, then two little bounces
                    float y;
                    if (p < 0.45f) { float q = p / 0.45f; y = Mathf.Lerp(hover.y, ground.y, q * q); }
                    else if (p < 0.72f) y = ground.y - 34f * Mathf.Sin((p - 0.45f) / 0.27f * Mathf.PI);
                    else if (p < 0.9f) y = ground.y - 12f * Mathf.Sin((p - 0.72f) / 0.18f * Mathf.PI);
                    else y = ground.y;
                    DrawShadow(ground, os);
                    DrawOrbAt(new Vector2(ground.x, y), os, 0f, Color.white, ground);
                    break;
                }
                case CatchPhase.Rest:
                    DrawShadow(ground, os);
                    DrawOrbAt(ground, os, 0f, Color.white, ground);
                    break;
                case CatchPhase.Wobble:
                {
                    // tips one way, then the other, then settles (pivoting on its bottom)
                    float u = Mathf.Clamp01(catchT / 0.55f);
                    float ang = u < 1f ? 26f * Mathf.Sin(u * Mathf.PI * 2f) * (1f - 0.35f * u) : 0f;
                    var pivot = new Vector2(ground.x, ground.y + os / 2f);
                    DrawShadow(ground, os);
                    DrawOrbAt(ground + new Vector2(-ang * 0.4f, 0f), os, ang, Color.white, pivot);
                    break;
                }
                case CatchPhase.Click:
                case CatchPhase.Caught:
                {
                    bool clicked = catchPhase == CatchPhase.Caught || p > 0.08f;
                    DrawShadow(ground, os);
                    DrawOrbAt(ground, os, 0f, clicked ? new Color(0.62f, 0.62f, 0.68f, 1f) : Color.white, ground);
                    if (catchPhase == CatchPhase.Click && p > 0.08f)
                    {
                        float q = (p - 0.08f) / 0.92f;
                        var top = ground + new Vector2(0f, -os * 0.35f);
                        Vector2[] dirs = { new Vector2(-1f, -1.1f), new Vector2(0f, -1.45f), new Vector2(1f, -1.1f) };
                        foreach (var d in dirs)
                            Star(top + d * 62f * Smooth(q * 1.4f), 12f * (1f - q * 0.5f), A(new Color(1f, 0.95f, 0.55f), 1f - q));
                    }
                    break;
                }
                case CatchPhase.Burst:
                {
                    // the orb bursts open in a flash and the MonCub comes back out
                    float k = Smooth(p);
                    Ring(ground, os * 0.5f + 90f * p, A(Color.white, 1f - p));
                    Dot(ground, 40f * (1f - p) + 10f, A(Color.white, 1f - p));
                    if (p < 0.3f) DrawOrbAt(ground + new Vector2(0, -20f * p / 0.3f), os, 0f, A(Color.white, 1f - p / 0.3f), ground);
                    var c = Vector2.Lerp(ground, foeC, k);
                    float w = foeRect.width * k, h = foeRect.height * k;
                    var old = GUI.color;
                    GUI.color = Color.Lerp(red, Color.white, k);
                    GUI.DrawTexture(new Rect(c.x - w / 2f, c.y - h / 2f, w, h), foeTex);
                    GUI.color = old;
                    break;
                }
            }
        }

        void DrawShadow(Vector2 ground, float os)
        {
            var old = GUI.color;
            GUI.color = new Color(0f, 0f, 0f, 0.22f);
            GUI.DrawTexture(new Rect(ground.x - os * 0.42f, ground.y + os * 0.38f, os * 0.84f, os * 0.22f), softDotTex);
            GUI.color = old;
        }

        // Gold and white stars that twinkle around a shiny MonCub as it comes out.
        void DrawSparkles(Vector2 c, float size, float t)
        {
            EnsureFxTextures();
            for (int i = 0; i < 8; i++)
            {
                float ti = t - i * 0.09f;
                if (ti < 0f || ti > 0.55f) continue;
                float ang = i * 2.39996f;   // golden angle: spread evenly
                float rad = size * 0.3f + ti * 70f;
                var at = c + new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * rad;
                float a = 1f - ti / 0.55f;
                Star(at, 9f + 7f * Mathf.Sin(ti / 0.55f * Mathf.PI), A(i % 2 == 0 ? new Color(1f, 0.92f, 0.45f) : Color.white, a));
            }
        }
    }
}
