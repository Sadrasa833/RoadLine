import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/site/logo";

export const metadata = {
  title: "Staff Sign In",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-ink lg:block">
        <Image
          src="/images/hero-tow-truck.jpg"
          alt="SAM Services Group tow truck at work"
          fill
          priority
          sizes="55vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
        <div className="blueprint-grid absolute inset-0 opacity-30" />
        <div className="relative z-10 flex h-full min-h-screen flex-col justify-between p-10 xl:p-14">
          <Logo inverted />
          <div>
            <span className="eyebrow">Operations console</span>
            <h2 className="display-title mt-5 max-w-xl text-5xl text-white xl:text-6xl">
              The work behind
              <br />
              <span className="text-blue-soft">every coordinated job.</span>
            </h2>
            <p className="mt-6 max-w-md text-sm leading-7 text-white/50">
              Review requests, confirm jobs, assign drivers and equipment, and
              keep the customer handoff clear.
            </p>
          </div>
          <div className="flex items-center gap-2 border-t border-white/10 pt-6 text-[0.68rem] text-white/35">
            <ShieldCheck className="h-4 w-4 text-blue-soft" />
            Staff-only access for SAM Services Group operations.
          </div>
        </div>
      </section>

      <section className="flex flex-col">
        <div className="flex items-center justify-between p-5 sm:p-8 lg:justify-end">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[0.66rem] font-bold uppercase tracking-[0.08em] text-slate-500 transition hover:text-navy"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to website
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-14 sm:px-8">
          <div className="w-full max-w-[420px]">
            <LoginForm />
          </div>
        </div>
      </section>
    </div>
  );
}
