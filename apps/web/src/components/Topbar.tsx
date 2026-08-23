import { LogOut } from "lucide-react";
import { auth, signOut } from "@/lib/auth";

export async function Topbar() {
  const session = await auth();
  const email = session?.user?.email ?? "";
  const initial = email.charAt(0).toUpperCase();

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-end border-b border-border bg-surface px-8">
      <form action={handleSignOut} className="flex items-center gap-3">
        <div className="flex items-center gap-2.5 rounded-full border border-border py-1 pl-1 pr-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
            {initial || "?"}
          </div>
          <span className="text-sm text-slate-600">{email}</span>
        </div>
        <button
          type="submit"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-700"
          title="Sign out"
        >
          <LogOut size={16} />
        </button>
      </form>
    </header>
  );
}
