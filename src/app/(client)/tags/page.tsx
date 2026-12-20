import { TagManager } from "@/components/categories/tag-manager";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { parseMonth } from "@/lib/finance";
import { requireUser } from "@/server/auth/session";
import { getTags } from "@/server/queries/home";

export default async function TagsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  const tags = await getTags(user.id, month);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Tags</h1>
      <MonthPicker basePath="/tags" month={month} />
      <TagManager tags={tags} month={month} />
    </div>
  );
}
