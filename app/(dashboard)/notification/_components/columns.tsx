"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatImageUrl } from "@/utils/helper";
import { DeleteRideCost } from "./delete";

export type Column = {
  id: string;
  status?: string;
  name?: string;
  content?: string;
  image?: string | null;
  image_url?: string;
  location?: string | number | null;
  location_name?: string;
  receiver?: string | null;
  receiver_name?: string;
  send_time?: string | null;
  created_at?: string;
  sent_at?: string | null;
  notification_status: string;
};

function NotificationThumbnail({
  image,
  imageUrl,
  alt,
}: {
  image?: string | null;
  imageUrl?: string;
  alt: string;
}) {
  const [hasError, setHasError] = useState(false);
  const src = formatImageUrl(imageUrl || image);

  if (!src || hasError) {
    return (
      <div
        className="flex h-10 w-10 items-center justify-center rounded border bg-muted text-muted-foreground"
        title="No image"
      >
        <ImageOff className="h-4 w-4" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      height={40}
      width={40}
      unoptimized
      className="h-10 w-10 rounded border object-cover"
      onError={() => setHasError(true)}
    />
  );
}

function formatDateTime(sendTime?: string | null, createdAt?: string) {
  if (sendTime) {
    const parsed = new Date(sendTime);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString();
    }
  }
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      const hasTime = createdAt.includes("T") || createdAt.includes(":");
      return `${hasTime ? parsed.toLocaleString() : parsed.toLocaleDateString()} (Immediate)`;
    }
  }
  return "—";
}

export const columns: ColumnDef<Column>[] = [
  {
    header: "No",
    cell: ({ row, table }) => {
      const meta = table.options.meta as { rowOffset?: number } | undefined;
      return <>{(meta?.rowOffset ?? 0) + row.index + 1}</>;
    },
  },
  {
    accessorKey: "receiver_name",
    header: "Send To",
    cell: ({ row }) => <span>{row.original.receiver_name || "—"}</span>,
  },
  {
    accessorKey: "image",
    header: "Image",
    cell: ({ row }) => (
      <NotificationThumbnail
        image={row.original.image}
        imageUrl={row.original.image_url}
        alt={row.original.content || "Notification image"}
      />
    ),
  },
  {
    accessorKey: "location_name",
    header: "Location",
    cell: ({ row }) => <span>{row.original.location_name || "—"}</span>,
  },
  {
    accessorKey: "content",
    header: "Message",
    cell: ({ row }) => (
      <span className="line-clamp-2 max-w-md">{row.original.content || "—"}</span>
    ),
  },
  {
    accessorKey: "send_time",
    header: "Date & Time",
    cell: ({ row }) => (
      <p>{formatDateTime(row.original.send_time, row.original.created_at)}</p>
    ),
  },
  {
    accessorKey: "notification_status",
    header: "Status",
    cell: ({ row }) => {
      const isActive = row.original.notification_status === "ATV";
      return (
        <Badge className={cn(isActive ? "bg-green-500" : "bg-red-500")}>
          {isActive ? "Active" : "Blocked"}
        </Badge>
      );
    },
  },
  {
    header: "Action",
    cell: ({ row }) => (
      <div className="flex w-fit flex-row items-center space-x-2">
        <Link
          href={`/notification/${row.original.id}`}
          className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <DeleteRideCost costId={row.original.id} />
      </div>
    ),
  },
];
