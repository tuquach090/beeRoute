import { companySearchFields, matchesSearch } from "./match";

export type GroupLite = { id: string; name: string };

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
