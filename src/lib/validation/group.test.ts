import { describe, expect, it } from "vitest";
import { GROUP_NAME_MAX, groupNameSchema } from "./group";

describe("groupNameSchema", () => {
  it("trims and collapses spaces", () => {
    expect(groupNameSchema.parse("  Bình   Dương ")).toBe("Bình Dương");
  });

  it("normalises decomposed input to the composed form", () => {
    expect(groupNameSchema.parse("Thủ Đức")).toBe("Thủ Đức");
  });

  it("rejects a blank name", () => {
    expect(groupNameSchema.safeParse("   ").success).toBe(false);
  });

  it("caps the length like the database does", () => {
    expect(groupNameSchema.safeParse("a".repeat(GROUP_NAME_MAX)).success).toBe(
      true,
    );
    expect(
      groupNameSchema.safeParse("a".repeat(GROUP_NAME_MAX + 1)).success,
    ).toBe(false);
  });

  it("re-parses its own output", () => {
    const once = groupNameSchema.parse(" Kho  sáng ");
    expect(groupNameSchema.parse(once)).toBe(once);
  });
});
