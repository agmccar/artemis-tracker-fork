import {
  DEFAULT_PRESET_ID,
  deletePreset,
  emptyStoredPresetsState,
  getDefaultSnapshot,
  getSnapshotForPresetId,
  listPresetOptions,
  normalizeSnapshot,
  parseStoredPresetsState,
  saveNewPreset,
  SCHEMA_VERSION,
  setActivePresetId,
} from "@/lib/dashboard-layout-presets";
import { PANEL_DEFINITIONS } from "@/lib/panel-visibility";
import { TOPBAR_ITEM_DEFINITIONS } from "@/lib/topbar-visibility";

describe("dashboard-layout-presets", () => {
  test("normalizeSnapshot fills missing keys from defaults", () => {
    const d = getDefaultSnapshot();
    const partial = {
      panelVisibility: { orbitMap: false },
      panelColumns: {},
      topBarVisibility: { met: false },
    };
    const n = normalizeSnapshot(partial);
    expect(n.panelVisibility.orbitMap).toBe(false);
    expect(n.topBarVisibility.met).toBe(false);
    for (const { id } of PANEL_DEFINITIONS) {
      if (id !== "orbitMap") expect(n.panelVisibility[id]).toBe(d.panelVisibility[id]);
    }
    for (const { id } of TOPBAR_ITEM_DEFINITIONS) {
      if (id !== "met") expect(n.topBarVisibility[id]).toBe(d.topBarVisibility[id]);
    }
    for (const { id } of PANEL_DEFINITIONS) {
      expect(n.panelColumns[id]).toBe(d.panelColumns[id]);
    }
  });

  test("normalizeSnapshot ignores unknown keys in nested objects", () => {
    const n = normalizeSnapshot({
      panelVisibility: { fakePanel: true, orbitMap: false } as Record<string, boolean>,
      topBarVisibility: { fakeTop: false } as Record<string, boolean>,
    });
    expect("fakePanel" in n.panelVisibility).toBe(false);
    expect("fakeTop" in n.topBarVisibility).toBe(false);
    expect(n.panelVisibility.orbitMap).toBe(false);
  });

  test("normalizeSnapshot replaces invalid panel column with default for that panel", () => {
    const raw = {
      panelColumns: Object.fromEntries(
        PANEL_DEFINITIONS.map((r) => [r.id, "invalid"]),
      ),
    };
    const n = normalizeSnapshot(raw);
    const d = getDefaultSnapshot();
    for (const { id } of PANEL_DEFINITIONS) {
      expect(n.panelColumns[id]).toBe(d.panelColumns[id]);
    }
  });

  test("parseStoredPresetsState repairs orphan activePresetId", () => {
    const json = JSON.stringify({
      v: SCHEMA_VERSION,
      activePresetId: "missing-uuid",
      custom: {},
    });
    const s = parseStoredPresetsState(json);
    expect(s.activePresetId).toBe(DEFAULT_PRESET_ID);
  });

  test("listPresetOptions puts Default first then custom sorted by name", () => {
    const state = {
      v: SCHEMA_VERSION,
      activePresetId: DEFAULT_PRESET_ID,
      custom: {
        b: { name: "Beta", snapshot: getDefaultSnapshot() },
        a: { name: "Alpha", snapshot: getDefaultSnapshot() },
      },
    };
    const opts = listPresetOptions(state);
    expect(opts[0]).toMatchObject({ id: DEFAULT_PRESET_ID, isBuiltIn: true });
    expect(opts[1].name).toBe("Alpha");
    expect(opts[2].name).toBe("Beta");
  });

  test("saveNewPreset returns null for whitespace name", () => {
    const r = saveNewPreset("   ", getDefaultSnapshot(), emptyStoredPresetsState());
    expect(r).toBeNull();
  });

  test("deletePreset and setActivePresetId behavior", () => {
    const created = saveNewPreset("X", getDefaultSnapshot(), emptyStoredPresetsState());
    expect(created).not.toBeNull();
    const withCustom = created!.state;
    expect(withCustom.activePresetId).not.toBe(DEFAULT_PRESET_ID);

    const afterDelete = deletePreset(withCustom.activePresetId, withCustom);
    expect(afterDelete.activePresetId).toBe(DEFAULT_PRESET_ID);
    expect(Object.keys(afterDelete.custom)).toHaveLength(0);

    const snap = getSnapshotForPresetId(DEFAULT_PRESET_ID, afterDelete);
    expect(snap).toEqual(getDefaultSnapshot());
  });

  test("setActivePresetId resets to default for unknown custom id", () => {
    const s = emptyStoredPresetsState();
    const next = setActivePresetId("nope", s);
    expect(next.activePresetId).toBe(DEFAULT_PRESET_ID);
  });
});
