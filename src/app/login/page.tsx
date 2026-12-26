import { safeNextPath } from "@/lib/auth";
import LoginForm from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="bp-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1a8a7e] to-[#17302b] text-sm font-bold text-white">
            BP
          </span>
          <div>
            <div className="font-display text-2xl text-ink">BahriaPulse</div>
            <div className="text-xs uppercase tracking-[0.18em] text-muted">Resident CRM</div>
          </div>
        </div>
        <h1 className="font-display mt-6 text-3xl text-ink">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Enter your workspace credentials to continue.</p>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
