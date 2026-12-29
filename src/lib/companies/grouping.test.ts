import { describe, expect, it } from "vitest";
import {
  groupCompanies,
  membershipChanges,
  orderForGroupEditor,
} from "./grouping";

const company = (
  id: string,
  display_name: string,
  group_id: string | null,
  address = "TP.HCM",
) => ({ id, display_name, group_id, address, company_contacts: [] });

const groups = [
  { id: "bd", name: "Bình Dương", is_far: true },
  { id: "td", name: "Thủ Đức", is_far: false },
  { id: "empty", name: "Đồng Nai", is_far: false },
];

const companies = [
  company("kisoo", "Kisoo", "bd", "KCN Tân Uyên"),
  company("dai", "Đại Hoa", "bd"),
  company("delta", "Delta", "td"),
  company("lone", "Chí Hùng", null),
  company("craft", "Craft", null),
];

const ids = <T extends { id: string }>(rows: T[]) => rows.map((r) => r.id);

describe("groupCompanies", () => {
  it("puts each company in its group and the rest ungrouped, all by name", () => {
    const r = groupCompanies(companies, groups);
    expect(r.groups.map((g) => g.group.id)).toEqual(["bd", "empty", "td"]);
    expect(ids(r.groups[0].companies)).toEqual(["dai", "kisoo"]);
    expect(ids(r.ungrouped)).toEqual(["lone", "craft"]);
  });

  it("sorts Vietnamese names with their letter, not after Z", () => {
    const r = groupCompanies(companies, groups);
    // Đ sorts right after D, so "Đồng Nai" lands between Bình Dương and Thủ Đức.
    expect(r.groups[1].group.name).toBe("Đồng Nai");
  });

  it("keeps an empty group when not searching, so a new group is visible", () => {
    const r = groupCompanies(companies, groups);
    expect(r.groups.find((g) => g.group.id === "empty")?.companies).toEqual([]);
  });

  it("drops groups with no match while searching", () => {
    const r = groupCompanies(companies, groups, "delta");
    expect(r.groups.map((g) => g.group.id)).toEqual(["td"]);
    expect(r.ungrouped).toEqual([]);
  });

  it("lists a whole group when the search names the group", () => {
    const r = groupCompanies(companies, groups, "binh duong");
    expect(r.groups).toHaveLength(1);
    expect(ids(r.groups[0].companies)).toEqual(["dai", "kisoo"]);
  });

  it("still searches company fields inside groups", () => {
    const r = groupCompanies(companies, groups, "tan uyen");
    expect(ids(r.groups[0].companies)).toEqual(["kisoo"]);
  });

  it("shows a company whose group is unknown as ungrouped, not hidden", () => {
    const r = groupCompanies([company("x", "X", "gone")], groups);
    expect(ids(r.ungrouped)).toEqual(["x"]);
  });
});

describe("membershipChanges", () => {
  it("adds the newly ticked and removes the unticked", () => {
    expect(membershipChanges(["a", "b"], ["b", "c"])).toEqual({
      add: ["c"],
      remove: ["a"],
    });
  });

  it("changes nothing when nothing changed", () => {
    expect(membershipChanges(["a"], ["a"])).toEqual({ add: [], remove: [] });
  });

  it("empties the group when nothing is ticked", () => {
    expect(membershipChanges(["a", "b"], [])).toEqual({
      add: [],
      remove: ["a", "b"],
    });
  });

  it("ignores a company sent twice", () => {
    expect(membershipChanges([], ["a", "a"])).toEqual({
      add: ["a"],
      remove: [],
    });
  });
});

describe("orderForGroupEditor", () => {
  it("lists the group's members first, then ungrouped companies, by name", () => {
    const order = orderForGroupEditor(companies, "bd").map((c) => c.id);
    expect(order).toEqual(["dai", "kisoo", "lone", "craft"]);
  });

  it("leaves out companies that belong to another group", () => {
    const order = orderForGroupEditor(companies, "bd").map((c) => c.id);
    // Delta sits in Thủ Đức; it must not be offered here.
    expect(order).not.toContain("delta");
  });
});
