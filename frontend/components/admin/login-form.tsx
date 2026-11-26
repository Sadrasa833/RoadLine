"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";

import { ApiError, getStoredUser, login } from "@/lib/client-api";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (getStoredUser() && window.localStorage.getItem("roadline_access")) {
      router.replace("/admin");
    }
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace("/admin");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to sign in. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function useDemoCredentials() {
    setEmail("admin@roadline.example");
    setPassword("AdminPass!2026");
    setError("");
  }

  return (
    <div>
      <div className="mb-8">
        <span className="grid h-11 w-11 place-items-center bg-navy text-orange">
          <LockKeyhole className="h-5 w-5" />
        </span>
        <h1 className="display-title mt-6 text-4xl text-navy sm:text-5xl">
          Staff sign in.
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Access the dispatch console with your staff account. Public users do
          not have access to these tools.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div>
          <label className="field-label" htmlFor="admin-email">
            Email address
          </label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            className="field-input"
            required
          />
        </div>
        <div className="mt-4">
          <label className="field-label" htmlFor="admin-password">
            Password
          </label>
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              className="field-input pr-12"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center text-slate-400 hover:text-navy"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 border border-red-200 bg-red-50 p-3 text-[0.76rem] leading-5 text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary clip-corner mt-6 w-full"
        >
          {loading ? (
            <>
              Signing in
              <Loader2 className="h-4 w-4 animate-spin" />
            </>
          ) : (
            <>
              Sign in to console
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border border-dashed border-slate-300 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              Demo account
            </p>
            <p className="mt-1 font-mono text-[0.7rem] text-slate-600">
              admin@roadline.example
            </p>
            <p className="font-mono text-[0.7rem] text-slate-600">
              AdminPass!2026
            </p>
          </div>
          <button
            type="button"
            onClick={useDemoCredentials}
            className="shrink-0 border border-slate-300 bg-white px-3 py-2 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:border-navy"
          >
            Fill
          </button>
        </div>
      </div>

      <p className="mt-7 text-center text-[0.65rem] leading-5 text-slate-400">
        By signing in, you agree to follow the operating company&apos;s access
        and data-handling policies.
      </p>
    </div>
  );
}
