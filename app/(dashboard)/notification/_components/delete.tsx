"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { getBackendBaseUrl } from "@/utils/helper";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Trash } from "lucide-react";
import toast from "react-hot-toast";

interface Props {
  costId: string;
}

export const DeleteRideCost = ({ costId }: Props) => {
  const [name, setName] = useState<string>("");
  const session = useSession();
  const router = useRouter();
  const [open, setOpen] = useState<boolean>(false);

  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  async function deleteUser() {
    setIsDeleting(true);
    try {
      await axios.delete(
        `${getBackendBaseUrl()}/api/v1/staff/push-notification/?id=${encodeURIComponent(costId)}`,
        {
          headers: {
            Authorization: `Bearer ${session.data?.accessToken}`,
          },
        }
      );
      toast.success("Notification deleted");
      router.refresh();
      return true;
    } catch {
      toast.error("Failed to delete notification");
      return false;
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="icon">
          {" "}
          <Trash className="h-4 w-4 text-red-500" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isDeleting}
            onClick={async (event) => {
              event.preventDefault();
              const deleted = await deleteUser();
              if (deleted) {
                setOpen(false);
              }
            }}
            className={cn(buttonVariants({ variant: "destructive" }))}
          >
            {isDeleting ? "Deleting..." : "Confirm delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
