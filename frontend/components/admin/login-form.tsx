"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";

import { ApiError, login } from "@/lib/client-api";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email.trim().toLowerCase(), password);
      router.replace(
        user.role === "executive" ? "/admin/executive" : "/admin",
      );
      router.refresh();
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

      <p className="mt-7 text-center text-[0.65rem] leading-5 text-slate-400">
        By signing in, you agree to follow the operating company&apos;s access
        and data-handling policies.
      </p>
    </div>
  );
}
