"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { apiPost } from "@/lib/api";
import { PasswordInput } from "./PasswordInput";
import { useStoreBasePath } from "../StoreProviders";

const FIELD =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").min(8, "Password must be at least 8 characters.").max(72, "Password must be at most 72 characters.")
});

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
    password: z.string().min(1, "Password is required.").min(8, "Password must be at least 8 characters.").max(72, "Password must be at most 72 characters."),
    confirmPassword: z.string(),
    terms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms to continue." }) })
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match."
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

/** Storefront sign-in and registration use the authentication API. */
export function AuthForm({ mode, storeName }: { mode: "login" | "register"; storeName: string }) {
  const basePath = useStoreBasePath();
  const [apiError, setApiError] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const isLogin = mode === "login";

  const login = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const register = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "", terms: undefined as unknown as true }
  });

  if (done) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 text-center sm:p-10">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden="true" />
        <h1 className="mt-5 text-2xl font-bold tracking-tight">{done}</h1>
        <p className="mt-2 text-sm text-muted-foreground">You are signed in and ready to shop.</p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href={`${basePath}/products`} className="btn-brand justify-center">Start shopping</Link>
          <Link href="/account" className="btn-ghost justify-center">My account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-6 sm:p-10">
      <p className="text-sm font-medium text-primary">{storeName}</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{isLogin ? "Sign in to your account" : "Create your account"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {isLogin ? "Track orders, save favourites and check out faster." : "Save your details for faster checkout and order tracking."}
      </p>

      {isLogin ? (
        <form
          noValidate
          onSubmit={login.handleSubmit(async (values) => {
            setApiError("");
            const result = await apiPost("/api/auth/login", values);
            if (result.ok) { if (!basePath) await apiPost("/api/cart/merge-guest", {}); window.dispatchEvent(new Event("store-auth-changed")); setDone("Welcome back!"); } else setApiError(result.message);
          })}
          className="mt-8 space-y-5"
        >
          <Field label="Email" error={login.formState.errors.email?.message}>
            <input {...login.register("email")} id="auth-email" required type="email" autoComplete="email" className={FIELD} aria-invalid={!!login.formState.errors.email} />
          </Field>
          <div className="space-y-2">
            <Field label="Password" error={login.formState.errors.password?.message}>
              <PasswordInput {...login.register("password")} id="auth-password" required autoComplete="current-password" className={FIELD} aria-invalid={!!login.formState.errors.password} />
            </Field>
            <div className="text-right">
              <Link href={`${basePath}/forgot-password`} className="text-sm font-medium text-primary underline underline-offset-4">Forgot password?</Link>
            </div>
          </div>
          {apiError && <p role="alert" className="text-sm text-destructive">{apiError}</p>}
          <button type="submit" disabled={login.formState.isSubmitting} className="btn-brand w-full justify-center disabled:opacity-60">
            Sign in
          </button>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={register.handleSubmit(async (values) => {
            setApiError("");
            const result = await apiPost("/api/auth/register", { name: values.fullName, email: values.email, password: values.password });
            if (result.ok) { if (!basePath) await apiPost("/api/cart/merge-guest", {}); window.dispatchEvent(new Event("store-auth-changed")); setDone("Account created!"); } else setApiError(result.message);
          })}
          className="mt-8 space-y-5"
        >
          <Field label="Full name" error={register.formState.errors.fullName?.message}>
            <input {...register.register("fullName")} id="auth-full-name" autoComplete="name" className={FIELD} aria-invalid={!!register.formState.errors.fullName} />
          </Field>
          <Field label="Email" error={register.formState.errors.email?.message}>
            <input {...register.register("email")} id="auth-email" type="email" autoComplete="email" className={FIELD} aria-invalid={!!register.formState.errors.email} />
          </Field>
          <Field label="Password" error={register.formState.errors.password?.message}>
            <PasswordInput {...register.register("password")} id="auth-password" required autoComplete="new-password" className={FIELD} aria-invalid={!!register.formState.errors.password} />
          </Field>
          <Field label="Confirm password" error={register.formState.errors.confirmPassword?.message}>
            <PasswordInput {...register.register("confirmPassword")} id="auth-confirm-password" required autoComplete="new-password" className={FIELD} aria-invalid={!!register.formState.errors.confirmPassword} />
          </Field>
          <div>
            <label className="flex items-start gap-3 text-sm text-muted-foreground">
              <input type="checkbox" {...register.register("terms")} className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" />
              <span>I agree to the terms and privacy policy.</span>
            </label>
            {register.formState.errors.terms && (
              <p role="alert" className="mt-1.5 text-xs text-destructive">{register.formState.errors.terms.message}</p>
            )}
          </div>
          {apiError && <p role="alert" className="text-sm text-destructive">{apiError}</p>}
          <button type="submit" disabled={register.formState.isSubmitting} className="btn-brand w-full justify-center disabled:opacity-60">
            Create account
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={`${basePath}/${isLogin ? "register" : "login"}`} className="font-medium text-foreground underline underline-offset-4">
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="block space-y-1.5">
      <label htmlFor={`auth-${label.toLowerCase().replaceAll(" ", "-")}`} className="block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
      {error && <span role="alert" className="block text-xs text-destructive">{error}</span>}
    </div>
  );
}
