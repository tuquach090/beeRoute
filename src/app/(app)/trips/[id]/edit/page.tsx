import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RouteForm } from "@/components/route-form";
import { getTrip } from "@/lib/trips/queries";
import { listOwnCompanies, listOwnGroups } from "@/lib/companies/queries";
import { vi } from "@/lib/i18n/vi";
import { getRouteAlgorithm } from "@/lib/route-algorithm";

export const metadata: Metadata = { title: vi.tripDetail.edit };

export default async function EditTripPage({
  params,
}: PageProps<"/trips/[id]/edit">) {
  const { id } = await params;
  const [trip, companies, groups] = await Promise.all([
    getTrip(id),
    listOwnCompanies(),
    listOwnGroups(),
  ]);

  if (!trip) notFound();

  return (
    <RouteForm
      companies={companies}
      groups={groups}
      trip={trip}
      algorithm={getRouteAlgorithm()}
    />
  );
}
