"use client";

import { useEffect, useState, useTransition } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CloudDownload,
  Search,
  X,
} from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { exportToCSV } from "@/lib/utils/csv";

export interface PaginationMeta {
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
  next: number | null;
  previous: number | null;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  pagination: PaginationMeta;
  initialSearch?: string;
  initialStatus?: string;
}

export function DataTable<TData, TValue>({
  columns,
  data = [],
  pagination,
  initialSearch = "",
  initialStatus = "",
}: DataTableProps<TData, TValue>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState(initialStatus || "ALL");

  useEffect(() => {
    setSearchTerm(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setStatusFilter(initialStatus || "ALL");
  }, [initialStatus]);

  const navigateWithParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname || "/notification");
    });
  };

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed === initialSearch.trim()) return;

    const timer = setTimeout(() => {
      navigateWithParams({
        search: trimmed || null,
        page: "1",
      });
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const rowOffset = Math.max(0, (pagination.page - 1) * pagination.pageSize);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: pagination.totalPages,
    meta: { rowOffset },
  });

  const handleDownload = () => {
    if (!data.length) return;
    exportToCSV(data, `notifications-page-${pagination.page}`);
  };

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    navigateWithParams({
      status: value === "ALL" ? null : value,
      page: "1",
    });
  };

  const handlePageSizeChange = (value: string) => {
    navigateWithParams({
      page_size: value,
      page: "1",
    });
  };

  const goToPage = (targetPage: number) => {
    if (
      targetPage < 1 ||
      (pagination.totalPages > 0 && targetPage > pagination.totalPages) ||
      targetPage === pagination.page
    ) {
      return;
    }
    navigateWithParams({ page: String(targetPage) });
  };

  const startItem = pagination.count === 0 ? 0 : rowOffset + 1;
  const endItem = Math.min(rowOffset + data.length, pagination.count);

  const visiblePageNumbers = (() => {
    const total = pagination.totalPages;
    const current = pagination.page;
    if (total <= 1) return total === 1 ? [1] : [];
    const delta = 2;
    const start = Math.max(1, current - delta);
    const end = Math.min(total, current + delta);
    const pages: number[] = [];
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  })();

  const renderPaginationControls = (compact = false) => (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        compact ? "py-2 text-sm" : "py-4"
      )}
    >
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span>
          Showing {startItem}–{endItem} of {pagination.count}
          {pagination.totalPages > 0 && ` (Page ${pagination.page} of ${pagination.totalPages})`}
        </span>
        <div className="flex items-center gap-2">
          <span>Rows:</span>
          <Select
            value={String(pagination.pageSize)}
            onValueChange={handlePageSizeChange}
          >
            <SelectTrigger className="h-8 w-[72px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center space-x-1">
        {!compact && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(1)}
            disabled={isPending || !pagination.previous}
            aria-label="First page"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => goToPage(pagination.page - 1)}
          disabled={isPending || !pagination.previous}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>

        {visiblePageNumbers.map((pageNum) => (
          <Button
            key={pageNum}
            variant={pageNum === pagination.page ? "default" : "outline"}
            size="sm"
            onClick={() => goToPage(pageNum)}
            disabled={isPending}
            className="min-w-[34px]"
          >
            {pageNum}
          </Button>
        ))}

        <Button
          variant="outline"
          size="sm"
          onClick={() => goToPage(pagination.page + 1)}
          disabled={isPending || !pagination.next}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
        {!compact && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(pagination.totalPages)}
            disabled={isPending || !pagination.next}
            aria-label="Last page"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex flex-row items-center space-x-2">
          <Link
            className={cn(buttonVariants({ variant: "default" }))}
            href="/notification/new"
          >
            Add New
          </Link>
          <Button
            variant="outline"
            onClick={handleDownload}
            disabled={data.length === 0}
          >
            <CloudDownload className="mr-2 h-4 w-4" />
            Download
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Status</SelectItem>
              <SelectItem value="ATV">Active</SelectItem>
              <SelectItem value="BCD">Blocked</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search message, location, receiver..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  navigateWithParams({
                    search: searchTerm.trim() || null,
                    page: "1",
                  });
                }
              }}
              className="pl-8 pr-8"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchTerm("");
                  navigateWithParams({ search: null, page: "1" });
                }}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {renderPaginationControls(true)}

      <div className={cn("rounded-md border", isPending && "opacity-60 transition-opacity")}>
        <Table>
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {renderPaginationControls(false)}
    </div>
  );
}
