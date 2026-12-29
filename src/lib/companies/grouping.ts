import { companySearchFields, matchesSearch } from "./match";

export type GroupLite = {
  id: string;
  name: string;
  /** Marked "tỉnh xa": trips calling here show as far on the calendar. */
  is_far: boolean;
};

type Groupable = {
  id: string;
  group_id: string | null;
  display_name: string;
  address: string;
  company_contacts: { contact_name: string | null; phone: string | null }[];
};

export type GroupedCompanies<T> = {
  /** Groups by name, each with its companies by name. */
  groups: { group: GroupLite; companies: T[] }[];
  /** Companies in no group, by name — shown after the groups, same level. */
  ungrouped: T[];
};

/** Vietnamese collation, so "Đại Hoa" sorts with the Ds rather than after Z. */
const byVi = (a: string, b: string) => a.localeCompare(b, "vi");

/**
 * Splits companies into their groups for the accordion lists (the companies
 * page and the route picker), applying the search on the way.
 *
 * A search also looks at the group's name, so typing a group's name lists
 * every company in it. While searching, groups with nothing to show are
 * dropped; with no search, empty groups stay, or a group created a moment ago
 * would be invisible until something was filed in it.
 */
export function groupCompanies<T extends Groupable>(
  companies: T[],
  groups: GroupLite[],
  query = "",
): GroupedCompanies<T> {
  const searching = query.trim() !== "";
  const nameById = new Map(groups.map((g) => [g.id, g.name]));
  const members = new Map<string, T[]>(groups.map((g) => [g.id, []]));
  const ungrouped: T[] = [];

  for (const c of companies) {
    // A group_id this list does not know (should not happen) falls back to
    // ungrouped rather than hiding the company.
    const groupName = c.group_id ? nameById.get(c.group_id) : undefined;
    if (!matchesSearch([...companySearchFields(c), groupName], query)) continue;
    if (c.group_id && groupName !== undefined) members.get(c.group_id)!.push(c);
    else ungrouped.push(c);
  }

  const byName = (a: T, b: T) => byVi(a.display_name, b.display_name);

  return {
    groups: [...groups]
      .sort((a, b) => byVi(a.name, b.name))
      .map((group) => ({
        group,
        companies: members.get(group.id)!.sort(byName),
      }))
      .filter((g) => !searching || g.companies.length > 0),
    ungrouped: ungrouped.sort(byName),
  };
}

/**
 * What saving the group editor has to change: who joins, who leaves.
 * Computed on the server from the group's members as they are NOW, not as the
 * browser last saw them, so a stale screen cannot undo someone else's move.
 */
export function membershipChanges(
  currentIds: string[],
  wantedIds: string[],
): { add: string[]; remove: string[] } {
  const current = new Set(currentIds);
  const wanted = new Set(wantedIds);
  return {
    add: [...wanted].filter((id) => !current.has(id)),
    remove: [...current].filter((id) => !wanted.has(id)),
  };
}

/**
 * The group editor's checklist: the group's own members first, then the
 * companies in no group, each by name. Companies already in ANOTHER group are
 * left out — a company sits in one group only, and the rider wants that
 * settled where it is, not stolen from here (29/11/2026).
 *
 * Decided once when the editor opens, so a row does not jump away from the
 * thumb the moment it is ticked.
 */
export function orderForGroupEditor<
  T extends { group_id: string | null; display_name: string },
>(companies: T[], groupId: string): T[] {
  const byName = (a: T, b: T) => byVi(a.display_name, b.display_name);
  const inGroup = companies.filter((c) => c.group_id === groupId).sort(byName);
  const free = companies.filter((c) => c.group_id === null).sort(byName);
  return [...inGroup, ...free];
}
