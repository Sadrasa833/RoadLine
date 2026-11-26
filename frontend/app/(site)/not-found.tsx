import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { Logo } from "@/components/site/logo";

export default function NotFound() {
  return (
    <section className="relative flex min-h-[70vh] items-center overflow-hidden bg-navy py-24">
      <div className="absolute inset-0 blueprint-grid opacity-40" />
      <div className="absolute -right-24 top-0 h-96 w-96 rounded-full bg-blue/20 blur-3xl" />
      <div className="container-shell relative z-10">
        <Logo inverted />
        <p className="mt-14 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-orange">
          404 · Route not found
        </p>
        <h1 className="display-title mt-4 max-w-3xl text-6xl text-white sm:text-7xl lg:text-8xl">
          This road
          <br />
          <span className="text-orange">does not go through.</span>
        </h1>
        <p className="mt-6 max-w-lg text-sm leading-7 text-white/55">
          The page may have moved or the address may be wrong. Head back to the
          main site, or call dispatch if you were trying to reach us about a
          service request.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className="btn btn-primary clip-corner">
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
          <Link href="/request" className="btn btn-outline">
            Start a request
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
