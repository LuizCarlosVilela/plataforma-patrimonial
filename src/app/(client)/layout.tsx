import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { requireUser } from "@/server/auth/session";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 pb-24 md:pb-8">
          <TopHeader userName={user.name} userRole={user.role} showMobileMenu={false} />
          {children}
        </main>
        <MobileBottomNav role={user.role} />
      </div>
    </div>
  );
}
