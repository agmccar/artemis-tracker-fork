import {
  PANEL_DEFINITIONS,
  defaultPanelColumns,
  defaultPanelVisibility,
  isColumnAssignable,
  isTypingTarget,
} from "@/lib/panel-visibility";

describe("panel-visibility", () => {
  test("defines 18 panels with unique ids", () => {
    expect(PANEL_DEFINITIONS).toHaveLength(18);
    const ids = PANEL_DEFINITIONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(18);
  });

  test("defaultPanelVisibility enables every panel", () => {
    const v = defaultPanelVisibility();
    expect(Object.keys(v)).toHaveLength(18);
    for (const { id } of PANEL_DEFINITIONS) {
      expect(v[id]).toBe(true);
    }
  });

  test("defaultPanelColumns matches group for each panel; timeline is placeholder", () => {
    const c = defaultPanelColumns();
    expect(Object.keys(c)).toHaveLength(18);
    for (const row of PANEL_DEFINITIONS) {
      if (row.group === "timeline") {
        expect(c[row.id]).toBe("center");
        expect(isColumnAssignable(row.id)).toBe(false);
      } else {
        expect(c[row.id]).toBe(row.group);
        expect(isColumnAssignable(row.id)).toBe(true);
      }
    }
  });

  test("isTypingTarget is false for null and non-HTMLElement", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({} as EventTarget)).toBe(false);
  });
});
