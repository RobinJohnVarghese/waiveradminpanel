import { Suspense } from "react";
import { getNotificationsPage } from "@/actions/ride-cost";
import { Client } from "./_components/client";

export const dynamic = "force-dynamic";

interface Props {
  searchParams?: {
    page?: string;
    page_size?: string;
    search?: string;
    status?: string;
  };
}

export default async function PushNotificationPage({ searchParams }: Props) {
  const rawPage = Number(searchParams?.page || 1);
  const rawPageSize = Number(searchParams?.page_size || 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(Math.floor(rawPageSize), 100)
      : 10;
  const search = (searchParams?.search || "").trim();
  const status = (searchParams?.status || "").trim();

  const paginated = await getNotificationsPage({
    page,
    pageSize,
    search,
    status,
  });

  return (
    <div className="bg-white min-h-full p-4">
      <h2 className="text-2xl">PushNotification</h2>
      <Suspense fallback={null}>
        <Client
          data={paginated.results}
          pagination={{
            count: paginated.count,
            page: paginated.page,
            pageSize: paginated.page_size,
            totalPages: paginated.total_pages,
            next: paginated.next,
            previous: paginated.previous,
          }}
          initialSearch={search}
          initialStatus={status}
        />
      </Suspense>
    </div>
  );
}
