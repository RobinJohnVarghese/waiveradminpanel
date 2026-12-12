"use client"

import { DataTable } from "./data-table";
import { Column, columns } from "./columns";

interface ClientProps {
  data: Column[];
}

export const Client: React.FC<ClientProps> = ({ data }) => {
  const safeData = Array.isArray(data) ? data : [];

  return (
    <>
      <DataTable searchKey="fullname" columns={columns} data={safeData} />
    </>
  );
};
