import { describe, expect, it } from "vitest";
import { phoneForClipboard, zaloUrl } from "./contact-links";

describe("zaloUrl", () => {
  it("uses the local number", () => {
    expect(zaloUrl("0901234567")).toBe("https://zalo.me/0901234567");
  });

  it("turns +84 into a leading 0", () => {
    expect(zaloUrl("+84901234567")).toBe("https://zalo.me/0901234567");
  });

  it("accepts a number typed with spaces or dashes", () => {
    expect(zaloUrl("090 123-4567")).toBe("https://zalo.me/0901234567");
  });

  it("gives no link for an invalid or empty number", () => {
    expect(zaloUrl("12345")).toBeNull();
    expect(zaloUrl("")).toBeNull();
  });
});

describe("phoneForClipboard", () => {
  it("strips separators", () => {
    expect(phoneForClipboard("090 123.45-67")).toBe("0901234567");
    expect(phoneForClipboard("(028) 3812 3456")).toBe("02838123456");
  });
});
