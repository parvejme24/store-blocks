"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { isValidEmail } from "@/lib/email";
import { apiPost } from "@/lib/api";
import { useStoreBasePath } from "../StoreProviders";
import { PasswordInput } from "./PasswordInput";

const FIELD = "h-12 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
type Step = "email" | "otp" | "password";
type RecoverySession = { email: string; expiresAt: number; resetToken?: string };

export function PasswordRecoveryForm({ step }: { step: Step }) {
  const basePath = useStoreBasePath();
  const router = useRouter();
  const storageKey = `storeblocks-recovery-${basePath}`;
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(step === "email");
  const [loading, setLoading] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (step === "email") return;
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as RecoverySession | null;
      if (!stored || !isValidEmail(stored.email) || (step === "password" && !stored.resetToken)) {
        router.replace(`${basePath}/forgot-password`); return;
      }
      setEmail(stored.email); setDeadline(stored.expiresAt);
      setCooldown(Math.max(0, Math.ceil((stored.expiresAt - Date.now()) / 1000)));
      setResetToken(stored.resetToken ?? ""); setReady(true);
    } catch { router.replace(`${basePath}/forgot-password`); }
  }, [step, storageKey, basePath, router]);

  useEffect(() => {
    if (step !== "otp" || !deadline) return;
    const update = () => setCooldown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [step, deadline]);

  async function requestCode(address: string): Promise<boolean> {
    // Check storage before sending so a blocked browser cannot lose its recovery session.
    sessionStorage.setItem(storageKey, JSON.stringify({ email: address, expiresAt: 0 }));
    const result = await apiPost<{ expiresIn: number }>("/api/auth/forgot-password", { email: address });
    if (!result.ok) { setError(result.message); return false; }
    const expiresAt = Date.now() + result.data.expiresIn * 1000;
    sessionStorage.setItem(storageKey, JSON.stringify({ email: address, expiresAt }));
    setDeadline(expiresAt); setCooldown(result.data.expiresIn); setOtp(""); setResetToken("");
    return true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(""); setLoading(true);
    try {
      if (step === "email") {
        const address = email.trim().toLowerCase();
        if (!isValidEmail(address)) { setError("Enter a valid email address."); return; }
        if (await requestCode(address)) router.push(`${basePath}/verify-otp`);
      } else if (step === "otp") {
        if (Date.now() >= deadline) { setCooldown(0); setError("Your code has expired. Resend a code to continue."); return; }
        if (!/^\d{6}$/.test(otp)) { setError("Enter the 6-digit verification code."); return; }
        const result = await apiPost<{ resetToken: string }>("/api/auth/verify-otp", { email, code: otp });
        if (!result.ok) { setError(result.message); return; }
        sessionStorage.setItem(storageKey, JSON.stringify({ email, expiresAt: deadline, resetToken: result.data.resetToken }));
        router.push(`${basePath}/reset-password`);
      } else {
        if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
        if (password !== confirm) { setError("Passwords do not match."); return; }
        const result = await apiPost("/api/auth/reset-password", { email, resetToken, password });
        if (!result.ok) { setError(result.message); return; }
        sessionStorage.removeItem(storageKey);
        setPassword(""); setConfirm(""); setResetToken(""); setDone(true);
      }
    } catch { setError("Allow browser session storage to continue with password recovery."); }
    finally { setLoading(false); }
  }

  async function resend() {
    if (loading || cooldown > 0) return;
    setLoading(true); setError("");
    try { await requestCode(email); }
    catch { setError("Unable to restart recovery. Please try again."); }
    finally { setLoading(false); }
  }

  if (!ready) return <p role="status" className="text-center text-sm text-muted-foreground">Loading recovery form…</p>;
  const expired = step === "otp" && cooldown <= 0;

  return (
    <Reveal immediate className="mx-auto max-w-md rounded-3xl border border-border bg-card p-6 sm:p-10">
      {done ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-bold">Password reset complete</h1>
          <p className="mt-3 text-sm text-muted-foreground">Sign in with your new password.</p>
          <Link href={`${basePath}/login`} className="btn-brand mt-6 w-full justify-center">Back to sign in</Link>
        </div>
      ) : (
        <>
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary">
            {step === "email" ? <Mail aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">{step === "email" ? "Forgot your password?" : step === "otp" ? "Check your email" : "Create a new password"}</h1>
          <p className="mt-3 break-words text-sm text-muted-foreground">
            {step === "email" ? "Enter your email address to request a password reset code." : <>Email: <span className="font-medium text-foreground">{email}</span></>}
          </p>
          <form onSubmit={submit} noValidate className="mt-6 space-y-5">
            {step === "email" ? (
              <div>
                <label htmlFor="recovery-email" className="mb-2 block text-sm font-medium">Email address</label>
                <input id="recovery-email" type="email" required disabled={loading} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} className={FIELD} aria-invalid={!!error} aria-describedby={error ? "recovery-error" : undefined} placeholder="you@example.com" />
              </div>
            ) : step === "otp" ? (
              <div>
                <label htmlFor="recovery-otp" className="mb-2 block text-sm font-medium">Verification code</label>
                <input id="recovery-otp" required disabled={expired || loading} inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} className={`${FIELD} text-center text-xl tracking-[0.4em] disabled:cursor-not-allowed`} aria-invalid={!!error} aria-describedby={error ? "recovery-error" : expired ? "otp-expired" : undefined} placeholder="000000" />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="recovery-password" className="mb-2 block text-sm font-medium">New password</label>
                  <PasswordInput id="recovery-password" required disabled={loading} minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={FIELD} aria-invalid={!!error} aria-describedby="password-hint" />
                  <p id="password-hint" className="mt-2 text-xs text-muted-foreground">Use at least 8 characters.</p>
                </div>
                <div>
                  <label htmlFor="recovery-confirm" className="mb-2 block text-sm font-medium">Confirm new password</label>
                  <PasswordInput id="recovery-confirm" required disabled={loading} maxLength={72} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className={FIELD} aria-invalid={!!error} aria-describedby={error ? "recovery-error" : undefined} />
                </div>
              </>
            )}
            {error && <p id="recovery-error" role="alert" className="text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={expired || loading} className="btn-brand w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">{loading ? "Please wait…" : step === "email" ? "Send reset code" : step === "otp" ? "Verify code" : "Reset password"}</button>
          </form>
          {step === "otp" && (
            <div className="mt-5 space-y-3 text-center text-sm">
              <button type="button" disabled={cooldown > 0 || loading} onClick={resend} className="rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground disabled:no-underline">
                {loading ? "Please wait…" : <>Resend code{cooldown > 0 && <>: <span className="tabular-nums">{String(Math.floor(cooldown / 60)).padStart(2, "0")}:{String(cooldown % 60).padStart(2, "0")}</span></>}</>}
              </button>
              {expired && <p id="otp-expired" role="status" className="text-muted-foreground">Your code has expired. Resend a code to continue.</p>}
            </div>
          )}
          <Link href={`${basePath}/login`} className="mt-7 flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to sign in</Link>
        </>
      )}
    </Reveal>
  );
}
