"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabaseClient";

type FormState = {
  status: "idle" | "loading" | "success" | "error";
  message?: string;
};

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [formState, setFormState] = useState<FormState>({ status: "idle" });

  const supabase = useMemo(() => {
    try {
      return getSupabaseClient();
    } catch {
      return null;
    }
  }, []);

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();

      if (!supabase) {
        setFormState({ status: "error", message: "Supabase client not configured." });
        return;
      }

      if (password.length < 6) {
        setFormState({ status: "error", message: "Password must be at least 6 characters." });
        return;
      }

      if (password !== confirm) {
        setFormState({ status: "error", message: "Passwords do not match." });
        return;
      }

      setFormState({ status: "loading", message: "Updating password…" });

      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setFormState({ status: "error", message: error.message });
        return;
      }

      setFormState({ status: "success", message: "Password updated! Redirecting to login…" });
      setTimeout(() => router.replace("/login"), 2000);
    },
    [confirm, password, router, supabase]
  );

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10 text-zinc-900 dark:bg-black dark:text-zinc-50">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-zinc-200 bg-white/80 p-8 shadow-lg backdrop-blur dark:border-white/10 dark:bg-white/5">
        <h1 className="text-2xl font-semibold">Set new password</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Enter a new password for your account.
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-200">
            New password
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-200 dark:border-white/10 dark:bg-black/40 dark:text-zinc-50 dark:focus:border-sky-400 dark:focus:ring-sky-900/40"
            />
          </label>

          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-200">
            Confirm password
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              type="password"
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-200 dark:border-white/10 dark:bg-black/40 dark:text-zinc-50 dark:focus:border-sky-400 dark:focus:ring-sky-900/40"
            />
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400"
            disabled={formState.status === "loading"}
          >
            {formState.status === "loading" ? "Updating…" : "Update password"}
          </button>

          {formState.status === "error" ? (
            <p className="text-sm text-red-600 dark:text-red-400">{formState.message}</p>
          ) : null}

          {formState.status === "success" ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-300">{formState.message}</p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
