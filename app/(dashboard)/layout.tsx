import { Navbar } from "@/components/navbar";
import Sidebar from "@/components/sidebar";
import type { Metadata } from "next";

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken || session?.error) {
    redirect("/login?clearSession=true");
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Navbar />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar session={session} />

        <main className="flex-1 min-h-0 md:p-8 pt-2 p-4 overflow-y-auto bg-muted">
          {children}
        </main>
      </div>
    </div>
  );
}
