import { TOPBAR_ITEM_DEFINITIONS, defaultTopBarVisibility } from "@/lib/topbar-visibility";

describe("topbar-visibility", () => {
  test("defaultTopBarVisibility enables every top bar item", () => {
    const v = defaultTopBarVisibility();
    expect(Object.keys(v)).toHaveLength(TOPBAR_ITEM_DEFINITIONS.length);
    for (const { id } of TOPBAR_ITEM_DEFINITIONS) {
      expect(v[id]).toBe(true);
    }
  });
});
