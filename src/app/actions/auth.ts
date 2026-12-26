"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionToken, credentialsMatch, safeNextPath, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";

export type LoginState = { error?: string } | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? "/"));

  if (!(await credentialsMatch(username, password))) {
    return { error: "Those credentials did not match." };
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  redirect(next);
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
