import Link from "next/link";
import { NAV_ITEMS } from "@/components/layout/nav-items";

export default function MorePage() {
  return (
    <>
      <h1 className="text-xl font-bold text-white mb-4">Menu</h1>
      <div className="grid grid-cols-2 gap-3">
        {NAV_ITEMS.map(({ name, path, icon: Icon }) => (
          <Link key={path} href={path} className="flex items-center gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-4 text-sm text-slate-200">
            <Icon className="w-5 h-5 text-indigo-400" />
            {name}
          </Link>
        ))}
      </div>
    </>
  );
}
