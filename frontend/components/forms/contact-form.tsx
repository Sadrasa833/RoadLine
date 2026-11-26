"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";

import { ApiError, PUBLIC_API_URL } from "@/lib/client-api";

type FormState = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  consent: boolean;
  company_website: string;
};

const initialForm: FormState = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
  consent: false,
  company_website: "",
};

export function ContactForm() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!form.name || !form.email || !form.subject || !form.message) {
      setError("Please complete the required fields.");
      return;
    }
    if (!form.consent) {
      setError("Please confirm that we may contact you about this enquiry.");
      return;
    }
    setSending(true);
    try {
      const response = await fetch(`${PUBLIC_API_URL}/contact/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, source_page: "contact" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          data?.error?.message || "Your message could not be sent.",
          response.status,
          data?.error?.details,
        );
      }
      setSent(true);
      setForm(initialForm);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Your message could not be sent. Please call dispatch instead.",
      );
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="border border-emerald-200 bg-emerald-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h3 className="mt-5 font-display text-3xl font-bold uppercase text-navy">
          Message received.
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-600">
          Thank you. The team will review your message and respond using the
          contact details provided.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="btn btn-outline-dark mt-6"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="contact-name">
            Name <span className="text-orange">*</span>
          </label>
          <input
            id="contact-name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            autoComplete="name"
            className="field-input"
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="contact-email">
            Email <span className="text-orange">*</span>
          </label>
          <input
            id="contact-email"
            type="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            autoComplete="email"
            className="field-input"
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="contact-phone">
            Phone
          </label>
          <input
            id="contact-phone"
            type="tel"
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            autoComplete="tel"
            className="field-input"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="contact-subject">
            Subject <span className="text-orange">*</span>
          </label>
          <input
            id="contact-subject"
            value={form.subject}
            onChange={(event) => update("subject", event.target.value)}
            className="field-input"
            required
          />
        </div>
      </div>

      <div className="mt-5">
        <label className="field-label" htmlFor="contact-message">
          Message <span className="text-orange">*</span>
        </label>
        <textarea
          id="contact-message"
          value={form.message}
          onChange={(event) => update("message", event.target.value)}
          rows={5}
          className="field-input"
          placeholder="Include the vehicle, location, and what you need help with."
          required
        />
      </div>

      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          tabIndex={-1}
          value={form.company_website}
          onChange={(event) => update("company_website", event.target.value)}
          autoComplete="off"
        />
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-[0.75rem] leading-6 text-slate-500">
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(event) => update("consent", event.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-blue"
        />
        <span>
          I agree that the team may contact me about this enquiry and I have
          read the{" "}
          <Link
            href="/privacy-policy"
            className="font-semibold text-navy underline decoration-slate-300 underline-offset-2 hover:text-orange"
          >
            Privacy Policy
          </Link>
          . <span className="text-orange">*</span>
        </span>
      </label>

      {error && (
        <div className="mt-5 flex items-start gap-2.5 border border-red-200 bg-red-50 p-3 text-[0.76rem] leading-5 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={sending}
        className="btn btn-primary clip-corner mt-6 w-full sm:w-auto"
      >
        {sending ? "Sending message..." : "Send message"}
        {!sending && <Send className="h-4 w-4" />}
      </button>
      <p className="mt-3 text-[0.66rem] text-slate-400">
        For an active emergency or immediate assistance, call dispatch rather
        than using this form.
      </p>
    </form>
  );
}
