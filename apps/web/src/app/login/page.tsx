import { redirect } from "next/navigation";
import { ScanLine, AlertCircle } from "lucide-react";
import { signIn } from "@/lib/auth";

async function loginAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email"));
  const password = String(formData.get("password"));

  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch {
    redirect("/login?error=1");
  }
  redirect("/dashboard");
}

// Demo credentials are only pre-filled in development, never on a deployed site.
const DEMO = process.env.NODE_ENV !== "production";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shadow-card">
            <ScanLine size={22} />
          </div>
          <div className="text-center">
            <h1 className="text-lg font-semibold tracking-tight text-ink">Invoice Parser Pro</h1>
            <p className="text-sm text-slate-500">Sign in to your workspace</p>
          </div>
        </div>

        <div className="card p-7">
          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-700">
              <AlertCircle size={15} className="shrink-0" />
              Invalid email or password, or too many attempts. Try again shortly.
            </div>
          )}

          <form action={loginAction} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input name="email" type="email" required defaultValue={DEMO ? "owner@demo.co" : undefined} autoComplete="email" className="input" />
            </div>
            <div>
              <label className="label">Password</label>
              <input name="password" type="password" required defaultValue={DEMO ? "password123" : undefined} autoComplete="current-password" className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">
              Sign in
            </button>
          </form>
        </div>

        {DEMO && (
          <p className="mt-5 text-center text-xs text-slate-400">
            Demo credentials pre-filled. Seed with <code className="rounded bg-slate-100 px-1 py-0.5">npm run db:seed</code>.
          </p>
        )}
      </div>
    </div>
  );
}
