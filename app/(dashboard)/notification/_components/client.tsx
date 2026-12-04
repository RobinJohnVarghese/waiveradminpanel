"use client";

import { DataTable, PaginationMeta } from "./data-table";
import { Column, columns } from "./columns";

interface ClientProps {
  data: Column[];
  pagination: PaginationMeta;
  initialSearch?: string;
  initialStatus?: string;
}

export const Client: React.FC<ClientProps> = ({
  data,
  pagination,
  initialSearch = "",
  initialStatus = "",
}) => {
  return (
    <DataTable
      columns={columns}
      data={data}
      pagination={pagination}
      initialSearch={initialSearch}
      initialStatus={initialStatus}
    />
  );
};
