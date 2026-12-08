import { LoadingAnnounce, Skeleton } from "@/components/skeleton";
import { vi } from "@/lib/i18n/vi";

export default function Loading() {
  return (
    <div className="space-y-3 pb-24">
      <LoadingAnnounce label={vi.common.loading} />
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-[calc(100dvh-15rem)] min-h-80 w-full rounded-2xl" />
    </div>
  );
}
