// Port of WorldData.cs: every map from maps.json. Positions count y UP from the bottom row.
import { Resources, Mathf } from "./engine.js";
import { Dex, ElementTypeNames } from "./GameData.js";

export class Zone { constructor() { this.Method = "grass"; this.Types = []; this.MinLevel = 0; this.MaxLevel = 0; this.Pool = []; } }

export const World = {
  Maps: new Map(),
  Cur: null,
  StartMap: "", StartX: 0, StartY: 0, BadgeNames: [], MapVersion: 0,
  FoundOn: new Map(),

  get W() { return this.Cur.W; },
  get H() { return this.Cur.H; },
  get Rows() { return this.Cur.rows; },
  get Npcs() { return this.Cur.npcs; },

  Load() {
    this.Maps.clear();
    const file = JSON.parse(Resources.Load("maps").text);
    this.StartMap = file.start; this.StartX = file.startX; this.StartY = file.startY;
    this.MapVersion = file.mapVersion | 0;
    this.Region = file.region || null;
    this.FoundOn.clear();
    this.BadgeNames = file.badges || [];
    for (const m of file.maps) {
      m.H = m.rows.length; m.W = m.rows[0].length;
      m.warps = m.warps || []; m.npcs = m.npcs || []; m.signs = m.signs || [];
      for (const n of m.npcs) { for (const k of ["needFlag", "hideFlag", "setFlag", "item", "defeat", "after", "cap", "shirt", "hair"]) if (n[k] == null) n[k] = ""; n.lines = n.lines || []; n.team = n.team || []; }
      m.Zones = new Map(); m.WaterZones = new Map();
      for (const g of m.grass || []) {
        const types = (g.types || []).map((t) => ElementTypeNames.indexOf(t));
        const z = new Zone();
        Object.assign(z, { Types: types, MinLevel: g.min, MaxLevel: g.max, Method: g.method || "grass" });
        if (g.species && g.species.length) {
          for (const id of g.species) {
            if (id < 0 || id >= Dex.Count) continue;
            for (let r = 0; r < Math.max(1, Dex.Species[id].Rarity); r++) z.Pool.push(id);
            if (!this.FoundOn.has(id)) this.FoundOn.set(id, []);
            const where = m.name + " (" + World.MethodName(z.Method) + ")";
            if (!this.FoundOn.get(id).includes(where)) this.FoundOn.get(id).push(where);
          }
        } else
          for (const id of Dex.WildPool) {
            const s = Dex.Species[id];
            if (types.includes(s.Type) || (s.HasType2 && types.includes(s.Type2))) z.Pool.push(id);
          }
        if (!z.Pool.length) continue;
        if (z.Method === "grass") m.Zones.set(g.tile[0], z); else m.WaterZones.set(z.Method, z);
      }
      this.Maps.set(m.id, m);
    }
    this.Cur = this.Maps.get(this.StartMap);
  },

  MethodName(method) { return { surf: "surfing", rod1: "Fishing Rod", rod2: "Better Rod", rod3: "Expert Rod" }[method] || "tall grass"; },

  get IsLava() { return this.Cur.theme === "volcanic"; },

  TileAt(x, y) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return "T";
    return this.Cur.rows[this.H - 1 - y][x];
  },

  Walkable(c) { return ".,;:\"=SBFHmGoEJDux%^$&+".includes(c); },

  SignAt(x, y) { for (const s of this.Cur.signs) if (s.x === x && s.y === y) return s; return null; },
  WarpAt(x, y) { for (const w of this.Cur.warps) if (w.x === x && w.y === y) return w; return null; },

  get IsDark() { return ["forest", "marsh", "volcanic", "hideout", "spire", "cave"].includes(this.Cur.theme); },
};
