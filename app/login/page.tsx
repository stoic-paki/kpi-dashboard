"use client";

import { useActionState } from "react";
import { login } from "./action";

const input = {
  background: "var(--bg)",
  borderColor: "var(--border)",
  color: "var(--text)",
};

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={action} className="card w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Sign in</h1>
          <p className="muted text-sm">View your store performance</p>
        </div>
        <input
          name="email"
          type="email"
          placeholder="Email"
          required
          className="w-full rounded-lg border px-3 py-2"
          style={input}
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
          className="w-full rounded-lg border px-3 py-2"
          style={input}
        />
        {state?.error && <p className="chip-down text-sm">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="pill w-full py-2"
          data-active="true"
        >
          {pending ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}