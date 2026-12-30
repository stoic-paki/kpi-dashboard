// app/signup/page.tsx
"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup } from "./action";

const input =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";

export default function SignupPage() {
  const [state, formAction, pending] = useActionState(signup, undefined);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md items-center p-4">
      <div className="card w-full space-y-5 sm:p-8">
        <div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="muted mt-1 text-sm">
            Track your store performance in one dashboard.
          </p>
        </div>

        <form action={formAction} className="space-y-4">
          {state?.error && (
            <p
              role="alert"
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ color: "var(--bad)", borderColor: "var(--bad)" }}
            >
              {state.error}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="orgName" className="text-sm font-medium">
              Business name
            </label>
            <input
              id="orgName"
              name="orgName"
              type="text"
              autoComplete="organization"
              required
              minLength={2}
              maxLength={100}
              defaultValue={state?.values?.orgName}
              className={input}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              defaultValue={state?.values?.email}
              className={input}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              className={input}
            />
            <p className="muted text-xs">At least 8 characters.</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm" className="text-sm font-medium">
              Confirm password
            </label>
            <input
              id="confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              className={input}
            />
          </div>

          {/* Honeypot: hidden from people, bots tend to fill it in */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="website">Website</label>
            <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-full px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--accent)" }}
          >
            {pending ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="muted text-center text-sm">
          Already have an account?{" "}
          <Link href="/login" className="underline" style={{ color: "var(--text)" }}>
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}