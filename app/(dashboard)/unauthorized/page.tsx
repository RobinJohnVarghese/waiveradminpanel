import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";

import { authOptions } from "@/lib/auth";
import { getFirstAllowedPath } from "@/lib/permissions";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function UnauthorizedPage() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken || session?.error) {
    redirect("/login?clearSession=true");
  }

  const homePath = getFirstAllowedPath(
    session.user?.permissions,
    Boolean(session.user?.isAdmin)
  );

  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 text-center bg-white rounded-md border">
      <div className="bg-red-50 text-red-600 p-4 rounded-full mb-4">
        <ShieldAlert className="w-10 h-10" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">
        Access Denied
      </h2>
      <p className="text-sm text-gray-600 max-w-md mb-6">
        You do not have permission to view this section. Only Admin or staff with explicit access assigned in Role Management can open it.
      </p>
      {homePath !== "/unauthorized" ? (
        <Link href={homePath} className={buttonVariants({ variant: "default" })}>
          Go to Assigned Section
        </Link>
      ) : (
        <Link
          href="/login?clearSession=true"
          className={buttonVariants({ variant: "outline" })}
        >
          Switch Account
        </Link>
      )}
    </div>
  );
}
