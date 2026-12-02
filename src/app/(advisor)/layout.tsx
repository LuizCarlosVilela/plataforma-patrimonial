import { ReactNode } from "react";
import { TopHeader } from "@/components/layout/top-header";
import { requireUser } from "@/server/auth/session";

export default async function AdvisorLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-4 py-4 max-w-5xl mx-auto w-full">
        <TopHeader userName={user.name} userRole={user.role} />
      </header>
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">{children}</main>
    </div>
  );
}
