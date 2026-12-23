// Port of SpriteFactory.Field.cs: field obstacles (small trees, cracked rocks, boulders, gates), puzzle floors and the Bike.
import { Color32 } from "./engine.js";
import { SpriteFactory, Canvas, H, Mix } from "./SpriteFactory.js";

const Ink = new Color32(40, 36, 44, 255);
const Lt = (c, k) => Mix(c, new Color32(255, 255, 255, 255), k);

Object.assign(SpriteFactory, {
  // a thing standing on the map that a field move can clear (drawn like an NPC, 16x16)
  FieldObject(kind) {
    const cv = new Canvas(16, 16);
    switch (kind) {
      case "cut":
        cv.Ellipse(8, 1.5, 5, 1.4, new Color32(20, 40, 20, 90));
        cv.Rect(7, 1, 8, 5, H("#7A4E2C"));
        cv.Ellipse(8, 9, 5.6, 5.4, Ink);
        cv.Ellipse(8, 9, 4.7, 4.5, H("#3E8A3E"));
        cv.Ellipse(7, 10.5, 3, 2.4, H("#5DB052"));
        cv.Ellipse(6, 11.5, 1.3, 1, H("#9CDB7E"));
        cv.Line(5, 7, 7, 9, H("#2C6A2E")); cv.Line(11, 7, 9, 9, H("#2C6A2E"));
        break;
      case "rock":
        cv.Ellipse(8, 2, 6.5, 1.6, new Color32(20, 30, 20, 90));
        cv.Ellipse(8, 7, 7, 6, Ink);
        cv.Ellipse(8, 7, 6.1, 5.1, H("#A08872"));
        cv.Ellipse(8, 5.5, 5.6, 3.2, H("#866E58"));
        cv.Ellipse(6, 9.5, 2.6, 1.8, H("#C8B49E"));
        cv.Line(8, 12, 7, 9, Ink); cv.Line(7, 9, 9, 7, Ink); cv.Line(9, 7, 8, 4, Ink); cv.Line(9, 7, 12, 6, Ink);
        cv.Line(4, 7, 6, 6, Ink);
        break;
      case "boulder":
        cv.Ellipse(8, 1.5, 7.4, 1.6, new Color32(20, 30, 20, 100));
        cv.Ellipse(8, 7.5, 7.6, 7, Ink);
        cv.Ellipse(8, 7.5, 6.7, 6.1, H("#8E8A86"));
        cv.Ellipse(8, 5.5, 6.2, 3.8, H("#6E6A66"));
        cv.Ellipse(5.5, 10.5, 2.6, 2, H("#BAB6B0"));
        cv.Set(5, 11, H("#E6E2DC"));
        cv.Line(10, 3, 13, 6, H("#55524E"));
        break;
      case "soil0": case "soil1": case "soil2": case "soil3": case "soil4": {
        // soft soil, then a sprout, a young plant, a flowering plant and a plant full of berries
        const st = kind.charCodeAt(4) - 48;
        cv.Ellipse(8, 4, 7, 3.6, H("#4A3020"));
        cv.Ellipse(8, 4.5, 6.2, 2.8, H("#7A5236"));
        cv.Set(5, 5, H("#9A7050")); cv.Set(10, 4, H("#9A7050")); cv.Set(7, 3, H("#5E3C26"));
        const leaf = H("#4CAF50"), leafL = H("#8BD66E");
        if (st >= 1) { cv.Rect(8, 5, 8, 7, leaf); cv.Set(7, 7, leafL); cv.Set(9, 8, leafL); }
        if (st >= 2) { cv.Rect(8, 5, 8, 11, leaf); cv.Ellipse(6, 9, 2, 1.2, leaf); cv.Ellipse(10.5, 10, 2, 1.2, leaf); cv.Set(6, 9, leafL); }
        if (st === 3) { cv.Ellipse(8, 12.5, 2, 2, H("#F48FB1")); cv.Set(8, 12, H("#FFF59D")); }
        if (st === 4) {
          cv.Ellipse(8, 12, 4.5, 3, leaf);
          const b = H("#3F7EDC");
          cv.Ellipse(5.5, 11, 1.4, 1.4, b); cv.Ellipse(10, 13, 1.4, 1.4, b); cv.Ellipse(8.5, 9.5, 1.4, 1.4, b);
          cv.Set(5, 12, H("#FFFFFF")); cv.Set(10, 14, H("#FFFFFF"));
        }
        break;
      }
      case "gateA":
      case "gateB": {
        const c = kind === "gateA" ? H("#E2504A") : H("#3F7EDC"), l = Lt(c, 0.45);
        cv.Rect(1, 1, 3, 14, Ink); cv.Rect(12, 1, 14, 14, Ink);
        cv.Rect(2, 2, 2, 13, H("#9AA0A8")); cv.Rect(13, 2, 13, 13, H("#9AA0A8"));
        for (let y = 3; y <= 12; y += 3) { cv.Rect(3, y, 12, y + 1, c); cv.Rect(4, y + 1, 11, y + 1, l); }
        cv.Rect(1, 14, 3, 15, c); cv.Rect(12, 14, 14, 15, c);
        break;
      }
    }
    return cv.ToTexture();
  },

  // a door standing open: what you see for a moment as you step through it
  OpenDoor() {
    const cv = new Canvas(16, 16);
    cv.Rect(3, 0, 12, 13, Ink);
    cv.Rect(4, 0, 11, 12, H("#1C1820"));
    cv.Rect(4, 0, 11, 3, H("#3A3242"));
    cv.Rect(4, 0, 11, 0, H("#6A5A48"));
    return cv.ToTexture();
  },

  // footprints in sand or snow: two small marks, drawn for one step
  Footprints(snow) {
    const cv = new Canvas(16, 16);
    const c = snow ? new Color32(150, 170, 200, 170) : new Color32(150, 120, 70, 150);
    cv.Ellipse(5.5, 9, 1.6, 2.2, c); cv.Ellipse(10.5, 6, 1.6, 2.2, c);
    return cv.ToTexture();
  },

  IceFloorTile(cv, ox, oy, col, r) {
    cv.Rect(ox, oy, ox + 15, oy + 15, H("#BFE6F5"));
    cv.Rect(ox, oy, ox + 15, oy, H("#9ED2E8")); cv.Rect(ox, oy, ox, oy + 15, H("#9ED2E8"));
    const s = (col * 5 + r * 3) % 6;
    cv.Line(ox + 2 + s, oy + 12, ox + 5 + s, oy + 9, H("#F2FBFF"));
    cv.Line(ox + 8, oy + 5 - (s & 1), ox + 10, oy + 3, H("#F2FBFF"));
  },

  WarpPadTile(cv, ox, oy, f) {
    cv.Ellipse(ox + 8, oy + 7.5, 7, 6, Ink);
    cv.Ellipse(ox + 8, oy + 7.5, 6.2, 5.2, H("#7A68A6"));
    cv.Ellipse(ox + 8, oy + 7.5, 4.4, 3.6, (f & 1) === 0 ? H("#C9B8F2") : H("#E8DEFF"));
    cv.Ellipse(ox + 8, oy + 7.5, 2.2, 1.6, H("#FFFFFF"));
  },

  FloorSwitchTile(cv, ox, oy) {
    cv.Rect(ox + 2, oy + 2, ox + 13, oy + 13, Ink);
    cv.Rect(ox + 3, oy + 3, ox + 12, oy + 12, H("#5E6670"));
    cv.Rect(ox + 5, oy + 5, ox + 10, oy + 10, H("#F2C14E"));
    cv.Rect(ox + 5, oy + 10, ox + 10, oy + 10, H("#FFE38A"));
    cv.Line(ox + 8, oy + 9, ox + 7, oy + 7, Ink); cv.Line(ox + 7, oy + 7, ox + 9, oy + 7, Ink); cv.Line(ox + 9, oy + 7, ox + 8, oy + 5, Ink);
  },

  // The Bike, under the player: 0 facing down, 1 up, 2 sideways (flip for left)
  Bike(f) {
    const cv = new Canvas(24, 16);
    const frame = H("#E2504A"), tyre = H("#2A2830"), rim = H("#B8BEC6");
    if (f === 2) {
      cv.Ellipse(5, 4, 4, 4, tyre); cv.Ellipse(5, 4, 2.4, 2.4, rim); cv.Ellipse(5, 4, 1.2, 1.2, tyre);
      cv.Ellipse(19, 4, 4, 4, tyre); cv.Ellipse(19, 4, 2.4, 2.4, rim); cv.Ellipse(19, 4, 1.2, 1.2, tyre);
      cv.Line(5, 4, 11, 4, frame); cv.Line(11, 4, 15, 8, frame); cv.Line(5, 4, 9, 8, frame); cv.Line(9, 8, 15, 8, frame);
      cv.Line(15, 8, 19, 4, frame); cv.Line(16, 8, 17, 11, Ink); cv.Rect(16, 11, 19, 11, Ink);
      cv.Rect(8, 9, 11, 9, Ink);
    } else {
      cv.Rect(10, 0, 13, 7, tyre); cv.Rect(11, 1, 12, 6, rim);
      cv.Rect(11, 7, 12, 11, frame);
      cv.Rect(5, 11, 18, 12, Ink); cv.Rect(6, 11, 17, 11, H("#5E6670"));
      cv.Rect(4, 11, 5, 13, H("#3A3A3A")); cv.Rect(18, 11, 19, 13, H("#3A3A3A"));
      if (f === 1) cv.Rect(10, 13, 13, 14, frame);
    }
    return cv.ToTexture();
  },
});
