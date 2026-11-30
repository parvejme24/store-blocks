"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { SelectField } from "@/components/ui/Select";
import { apiPost } from "@/lib/api";
import { isValidEmail } from "@/lib/email";

const SUBJECTS = [
  { value: "order", label: "Question about an order" },
  { value: "product", label: "Question about a product" },
  { value: "returns", label: "Returns and refunds" },
  { value: "wholesale", label: "Wholesale or bulk orders" },
  { value: "other", label: "Something else" }
] as const;

const schema = z.object({
  name: z.string().trim().min(1, "Your name is required.").max(80, "Name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required.")
    .refine(isValidEmail, "Enter a valid email address, e.g. name@gmail.com."),
  subject: z.enum(["order", "product", "returns", "wholesale", "other"], { errorMap: () => ({ message: "Choose a topic." }) }),
  message: z.string().trim().min(10, "Please write at least 10 characters.").max(1000, "Please keep it under 1,000 characters.")
});

type Values = z.infer<typeof schema>;

const FIELD =
  "w-full rounded-lg border border-input bg-background px-3 text-sm transition-colors placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive";

/** Customer messages are saved by the storefront API. */
export function ContactForm() {
  const [submitError, setSubmitError] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", subject: "order", message: "" }
  });
  const messageLength = watch("message")?.length ?? 0;

  const onSubmit = async (values: Values) => {
    setSubmitError("");
    const result = await apiPost("/api/storefront/contact", values);
    if (!result.ok) { setSubmitError(result.message); return; }
    setSentTo(values.email);
    reset();
  };

  if (sentTo) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-14 text-center" role="status">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden="true" />
        <h3 className="mt-4 text-xl font-bold">Message sent</h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Thanks for getting in touch. We will reply to <span className="font-medium text-foreground">{sentTo}</span> soon.
        </p>
        <button type="button" onClick={() => setSentTo(null)} className="btn-ghost mt-6">
          Send another message
        </button>
      </div>
    );
  }

  const label = (text: string, required = true) => (
    <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
      {text}
      {required && (
        <>
          <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
          <span className="sr-only"> (required)</span>
        </>
      )}
    </span>
  );
  const error = (message?: string) => message && <span role="alert" className="mt-1 block text-xs text-destructive">{message}</span>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Send us a message</h2>
        <p className="mt-1 text-sm text-muted-foreground">Fill in the form and our team will get back to you.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          {label("Your name")}
          <input {...register("name")} autoComplete="name" placeholder="e.g. Nusrat Jahan" className={`${FIELD} h-11`} aria-invalid={!!errors.name} />
          {error(errors.name?.message)}
        </label>
        <label className="block">
          {label("Email")}
          <input
            {...register("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            className={`${FIELD} h-11`}
            aria-invalid={!!errors.email}
          />
          {error(errors.email?.message)}
        </label>
        <div className="block sm:col-span-2">
          <span id="contact-subject-label">{label("Topic")}</span>
          <Controller
            control={control}
            name="subject"
            render={({ field }) => (
              <SelectField
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={[...SUBJECTS]}
                placeholder="Choose a topic"
                ariaLabel="Topic"
                invalid={!!errors.subject}
              />
            )}
          />
          {error(errors.subject?.message)}
        </div>
      </div>

      <label className="block">
        {label("Message")}
        <textarea
          {...register("message")}
          rows={5}
          placeholder="How can we help?"
          className={`${FIELD} min-h-32 resize-y py-2.5 leading-relaxed`}
          aria-invalid={!!errors.message}
        />
        <span className="mt-1 flex justify-between gap-3 text-xs">
          <span>{error(errors.message?.message)}</span>
          <span className={`tabular-nums ${messageLength > 1000 ? "text-destructive" : "text-muted-foreground"}`}>{messageLength}/1000</span>
        </span>
      </label>

      {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}
      <button type="submit" disabled={isSubmitting} className="btn-brand w-full justify-center sm:w-auto disabled:opacity-60">
        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
        {isSubmitting ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
