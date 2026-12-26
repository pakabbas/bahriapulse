"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../actions/auth";

export default function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, undefined);

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm text-muted">
        Username
        <input
          name="username"
          autoComplete="username"
          required
          className="mt-1 min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink"
        />
      </label>
      <label className="block text-sm text-muted">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink"
        />
      </label>
      {state?.error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
