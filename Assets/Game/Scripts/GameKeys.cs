using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;

namespace MonsterGame
{
    // One key the game reads: true when the keyboard key is down OR a controller button mapped to it is down.
    public class PadKey
    {
        readonly Key key;
        internal bool pad, padPrev, padFresh;
        public bool isPressed, wasPressedThisFrame, wasReleasedThisFrame;
        public PadKey(Key k) { key = k; }
        internal void Step(Keyboard kb)
        {
            var k = kb != null ? kb[key] : null;
            bool down = (k != null && k.isPressed) || pad;
            wasPressedThisFrame = (k != null && k.wasPressedThisFrame) || (pad && !padPrev && padFresh);
            wasReleasedThisFrame = isPressed && !down;
            isPressed = down;
            padPrev = pad; pad = false; padFresh = false;
        }
    }

    // Stands in for Keyboard.current: the same key names, with any controller folded in.
    // Xbox, PlayStation, Switch Pro and most USB/Bluetooth pads work through Unity's Input System (Gamepad),
    // and other joysticks fall back to the Joystick device. Buttons are by position, like the Gen 3-5 games:
    //   bottom = A (talk / confirm)   right = B (back, or hold to run)   left = X / Start (menu)   top = Y (bike)
    //   Select = region map   L / R = Q / E (rotate in Rotation Battles)   D-pad or left stick = move
    public class GameKeys
    {
        public enum Ctx { World, Dialog, Other }
        public static Ctx Context = Ctx.Other;   // set by GameManager every frame
        public static bool PadConnected;

        public readonly PadKey aKey = new PadKey(Key.A);
        public readonly PadKey bKey = new PadKey(Key.B);
        public readonly PadKey backspaceKey = new PadKey(Key.Backspace);
        public readonly PadKey dKey = new PadKey(Key.D);
        public readonly PadKey downArrowKey = new PadKey(Key.DownArrow);
        public readonly PadKey eKey = new PadKey(Key.E);
        public readonly PadKey enterKey = new PadKey(Key.Enter);
        public readonly PadKey escapeKey = new PadKey(Key.Escape);
        public readonly PadKey f3Key = new PadKey(Key.F3);
        public readonly PadKey f4Key = new PadKey(Key.F4);
        public readonly PadKey f6Key = new PadKey(Key.F6);
        public readonly PadKey fKey = new PadKey(Key.F);
        public readonly PadKey leftArrowKey = new PadKey(Key.LeftArrow);
        public readonly PadKey leftShiftKey = new PadKey(Key.LeftShift);
        public readonly PadKey mKey = new PadKey(Key.M);
        public readonly PadKey nKey = new PadKey(Key.N);
        public readonly PadKey pKey = new PadKey(Key.P);
        public readonly PadKey qKey = new PadKey(Key.Q);
        public readonly PadKey rKey = new PadKey(Key.R);
        public readonly PadKey rightArrowKey = new PadKey(Key.RightArrow);
        public readonly PadKey rightShiftKey = new PadKey(Key.RightShift);
        public readonly PadKey sKey = new PadKey(Key.S);
        public readonly PadKey spaceKey = new PadKey(Key.Space);
        public readonly PadKey tabKey = new PadKey(Key.Tab);
        public readonly PadKey upArrowKey = new PadKey(Key.UpArrow);
        public readonly PadKey wKey = new PadKey(Key.W);
        public readonly PadKey xKey = new PadKey(Key.X);
        public readonly PadKey yKey = new PadKey(Key.Y);
        public readonly PadKey zKey = new PadKey(Key.Z);
        public readonly PadKey numpadEnterKey = new PadKey(Key.NumpadEnter);

        PadKey[] all;
        static GameKeys inst;
        static int frame = -1;

        public static GameKeys current
        {
            get
            {
                if (inst == null) inst = new GameKeys();
                if (frame != Time.frameCount) { frame = Time.frameCount; inst.Step(); }
                return inst;
            }
        }

        GameKeys() { all = new[] { aKey, bKey, backspaceKey, dKey, downArrowKey, eKey, enterKey, escapeKey, f3Key, f4Key, f6Key, fKey, leftArrowKey, leftShiftKey, mKey, nKey, pKey, qKey, rKey, rightArrowKey, rightShiftKey, sKey, spaceKey, tabKey, upArrowKey, wKey, xKey, yKey, zKey, numpadEnterKey }; }

        bool[] prevButtons = new bool[12];

        // presses only count when a button goes down, so a context change under a held button (B running into a battle) doesn't fire "back"
        void Map(bool[] s, bool fresh)
        {
            bool up = s[0], down = s[1], left = s[2], right = s[3], a = s[4], b = s[5], x = s[6], y = s[7], start = s[8], select = s[9], l = s[10], r = s[11];
            System.Action<PadKey, bool> set = (k, v) => { if (!v) return; if (fresh) k.padFresh = true; else k.pad = true; };
            set(upArrowKey, up); set(downArrowKey, down); set(leftArrowKey, left); set(rightArrowKey, right);
            set(spaceKey, a); set(qKey, l); set(eKey, r);
            switch (Context)
            {
                case Ctx.World:
                    set(leftShiftKey, b);               // hold B to run, like Gen 3-5
                    set(escapeKey, x || start);         // X or Start opens the menu
                    set(rKey, y);                       // Y: get on / off the bike
                    set(nKey, select);                  // Select: region map
                    break;
                case Ctx.Dialog:
                    set(xKey, b);                       // B answers "no" on a yes/no question
                    set(zKey, b && !x);                 // ...and moves the text on
                    set(escapeKey, start);
                    break;
                default:
                    set(escapeKey, b || x || start);    // B backs out of menus and battle choices
                    break;
            }
        }

        void Step()
        {
            bool up = false, down = false, left = false, right = false, a = false, b = false, x = false, y = false, start = false, select = false, l = false, r = false;
            var gp = Gamepad.current;
            if (gp != null)
            {
                var s = gp.leftStick.ReadValue();
                up = gp.dpad.up.isPressed || s.y > 0.5f; down = gp.dpad.down.isPressed || s.y < -0.5f;
                left = gp.dpad.left.isPressed || s.x < -0.5f; right = gp.dpad.right.isPressed || s.x > 0.5f;
                a = gp.buttonSouth.isPressed; b = gp.buttonEast.isPressed; x = gp.buttonWest.isPressed; y = gp.buttonNorth.isPressed;
                start = gp.startButton.isPressed; select = gp.selectButton.isPressed;
                l = gp.leftShoulder.isPressed; r = gp.rightShoulder.isPressed;
            }
            else if (Joystick.current != null)
            {
                // a plain joystick: stick to move, trigger = A, then its other buttons in order = B, X, Y, Start
                var j = Joystick.current;
                var s = j.stick.ReadValue();
                up = s.y > 0.5f; down = s.y < -0.5f; left = s.x < -0.5f; right = s.x > 0.5f;
                a = j.trigger.isPressed;
                int n = 0;
                foreach (var c in j.allControls)
                {
                    var btn = c as ButtonControl;
                    if (btn == null || btn == j.trigger || c.parent != j) continue;
                    if (n == 0) b = btn.isPressed; else if (n == 1) x = btn.isPressed; else if (n == 2) y = btn.isPressed; else if (n == 3) start = btn.isPressed;
                    n++;
                }
            }
            PadConnected = gp != null || Joystick.current != null;

            var now = new[] { up, down, left, right, a, b, x, y, start, select, l, r };
            var fresh = new bool[now.Length];
            for (int i = 0; i < now.Length; i++) fresh[i] = now[i] && !prevButtons[i];
            prevButtons = now;
            Map(fresh, true);    // which keys a button was pressed for this frame
            Map(now, false);     // which keys are held
            var kb = Keyboard.current;
            foreach (var k in all) k.Step(kb);
        }
    }
}
