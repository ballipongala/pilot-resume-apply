"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabaseClient";

type FormState = {
  status: "idle" | "loading" | "success" | "error";
  message?: string;
};

type AuthMode = "login" | "signup" | "forgot-password";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formState, setFormState] = useState<FormState>({ status: "idle" });

  const supabase = useMemo(() => {
    try {
      return getSupabaseClient();
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/upload");
    });
  }, [router, supabase]);

  const switchMode = useCallback((next: AuthMode) => {
    setMode(next);
    setFormState({ status: "idle" });
  }, []);

  const handleForgotPassword = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!supabase) {
        setFormState({ status: "error", message: "Supabase client not configured." });
        return;
      }
      if (!emailRegex.test(email)) {
        setFormState({ status: "error", message: "Please enter a valid email." });
        return;
      }
      setFormState({ status: "loading" });
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setFormState({ status: "error", message: error.message });
        return;
      }
      setFormState({ status: "success", message: "Reset link sent! Check your inbox." });
    },
    [email, supabase]
  );

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!supabase) {
        setFormState({ status: "error", message: "Supabase client not configured." });
        return;
      }
      if (!emailRegex.test(email)) {
        setFormState({ status: "error", message: "Please enter a valid email." });
        return;
      }
      if (!password.trim()) {
        setFormState({ status: "error", message: "Password is required." });
        return;
      }
      setFormState({ status: "loading" });
      let error;
      if (mode === "login") {
        ({ error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim(),
        }));
      } else {
        ({ error } = await supabase.auth.signUp({
          email: email.trim(),
          password: password.trim(),
        }));
      }
      if (error) {
        setFormState({ status: "error", message: error.message });
        return;
      }
      if (mode === "login") {
        setFormState({ status: "success", message: "Signed in! Redirecting…" });
        router.push("/upload");
      } else {
        setFormState({
          status: "success",
          message: "Account created! Check your email to confirm, then sign in.",
        });
        setMode("login");
      }
    },
    [email, mode, password, router, supabase]
  );

  const heading =
    mode === "login" ? "Welcome back" : mode === "signup" ? "Create an account" : "Reset your password";

  const subheading =
    mode === "login"
      ? "Sign in to continue to ResumeAI"
      : mode === "signup"
      ? "Start parsing and saving your resumes"
      : "Enter your email and we'll send you a link";

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-4">
      {/* Gradient orbs */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-violet-600/10 blur-3xl" />

      {/* Logo */}
      <div className="relative mb-8 flex flex-col items-center gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-600/40">
          <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
          </svg>
        </div>
        <span className="text-lg font-bold tracking-tight text-white">ResumeAI</span>
      </div>

      {/* Card */}
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl">
        {/* Card header */}
        <div className="mb-7 text-center">
          <h1 className="text-xl font-semibold text-white">{heading}</h1>
          <p className="mt-1 text-sm text-slate-400">{subheading}</p>
        </div>

        {mode === "forgot-password" ? (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <Field label="Email">
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                suppressHydrationWarning
                className={inputClass}
              />
            </Field>

            <SubmitButton loading={formState.status === "loading"}>
              Send reset link
            </SubmitButton>

            <Feedback state={formState} />
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email">
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                suppressHydrationWarning
                className={inputClass}
              />
            </Field>

            <Field label="Password">
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                placeholder="••••••••"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                suppressHydrationWarning
                className={inputClass}
              />
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => switchMode("forgot-password")}
                  className="mt-1.5 block text-right text-xs text-indigo-400 transition hover:text-indigo-300"
                >
                  Forgot password?
                </button>
              )}
            </Field>

            <SubmitButton loading={formState.status === "loading"}>
              {mode === "login" ? "Sign in" : "Create account"}
            </SubmitButton>

            <Feedback state={formState} />
          </form>
        )}

        {/* Footer link */}
        <p className="mt-6 text-center text-sm text-slate-400">
          {mode === "login" ? (
            <>
              {"Don't have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="font-semibold text-indigo-400 transition hover:text-indigo-300"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              {mode === "signup" ? "Already have an account?" : "Remember your password?"}{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-semibold text-indigo-400 transition hover:text-indigo-300"
              >
                Log in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

const inputClass =
  "mt-1.5 block w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-300">{label}</label>
      {children}
    </div>
  );
}

function SubmitButton({
  loading,
  children,
}: {
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 disabled:opacity-60"
    >
      {loading && (
        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {loading ? "Please wait…" : children}
    </button>
  );
}

function Feedback({ state }: { state: FormState }) {
  if (state.status === "error") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400">
        <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
        {state.message}
      </div>
    );
  }
  if (state.status === "success") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-400">
        <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
        {state.message}
      </div>
    );
  }
  return null;
}
