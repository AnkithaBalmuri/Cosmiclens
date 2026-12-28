"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ApiError } from "@/lib/identity";
import { validateAuth, type AuthField, type AuthFieldErrors } from "@/lib/auth-validation";

export default function AccountPage() {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [busy, setBusy] = useState(false);

  function clearField(field: AuthField) {
    setFieldErrors(previous => { const next = { ...previous }; delete next[field]; return next; });
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = { email: email.trim(), password, display_name: name.trim(), confirm_password: confirmPassword };
    const errors = validateAuth(mode, fields);
    setFieldErrors(errors); setError("");
    function focusFirst(items: AuthFieldErrors) {
      const first = Object.keys(items)[0];
      const input = first && form.elements.namedItem(first);
      if (input instanceof HTMLInputElement) input.focus();
    }
    if (Object.keys(errors).length) { focusFirst(errors); return; }
    setBusy(true);
    try {
      await auth.authenticate(mode, { email: fields.email, password, ...(mode === "register" ? { display_name: fields.display_name, confirm_password: confirmPassword } : {}) });
      setPassword(""); setConfirmPassword(""); router.push("/dashboard/overview");
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setFieldErrors(err.fieldErrors); focusFirst(err.fieldErrors);
      } else setError(err instanceof Error ? err.message : "Request failed.");
    }
    finally { setBusy(false); }
  }

  return <main className="account-shell"><div className="account-card">
    <Link href="/" className="account-link">← CosmicLens</Link>
    <h1 className="mt-6 text-3xl font-semibold">Your account</h1>
    {auth.status === "loading" ? <p className="mt-4">Checking your session…</p> : auth.status === "authenticated" ?
      <p className="mt-4">Signed in as {auth.user?.email}. <Link href="/dashboard/overview" className="account-link">Open dashboard</Link></p> : <>
      {auth.status === "error" && <p role="alert" className="account-error">Session service unavailable. <button className="account-link" onClick={() => void auth.refresh()}>Retry</button></p>}
      <div className="my-5 flex gap-4">
        <button type="button" disabled={busy} className={mode === "login" ? "account-selected" : "account-link"} onClick={() => { setMode("login"); setError(""); setFieldErrors({}); setPassword(""); }}>Log in</button>
        <button type="button" disabled={busy} className={mode === "register" ? "account-selected" : "account-link"} onClick={() => { setMode("register"); setError(""); setFieldErrors({}); setPassword(""); }}>Register</button>
      </div>
      <form onSubmit={submit} noValidate className="account-form">
        {mode === "register" && <label>Display name<input name="display_name" required maxLength={80} autoComplete="name" value={name}
          aria-invalid={!!fieldErrors.display_name} aria-describedby={fieldErrors.display_name ? "name-error" : undefined}
          onChange={e => { setName(e.target.value); clearField("display_name"); }} />
          {fieldErrors.display_name && <span id="name-error" className="account-error" role="alert">{fieldErrors.display_name}</span>}</label>}
        <label>Email<input name="email" required type="email" autoComplete="username" value={email}
          aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? "email-error" : undefined}
          onChange={e => { setEmail(e.target.value); clearField("email"); }} />
          {fieldErrors.email && <span id="email-error" className="account-error" role="alert">{fieldErrors.email}</span>}</label>
        <label>Password<input name="password" required type="password" maxLength={256} autoComplete={mode === "register" ? "new-password" : "current-password"}
          aria-invalid={!!fieldErrors.password} aria-describedby={fieldErrors.password ? "password-error" : undefined}
          value={password} onChange={e => { setPassword(e.target.value); clearField("password"); }} />
          {fieldErrors.password && <span id="password-error" className="account-error" role="alert">{fieldErrors.password}</span>}</label>
        {mode === "register" && <label>Confirm password<input name="confirm_password" required type="password" autoComplete="new-password"
          value={confirmPassword} aria-invalid={!!fieldErrors.confirm_password} aria-describedby={fieldErrors.confirm_password ? "confirm-error" : undefined}
          onChange={e => { setConfirmPassword(e.target.value); clearField("confirm_password"); }} />
          {fieldErrors.confirm_password && <span id="confirm-error" className="account-error" role="alert">{fieldErrors.confirm_password}</span>}</label>}
        {mode === "register" && <p className="text-sm text-slate-600">Use at least 12 characters.</p>}
        {error && <p role="alert" className="account-error">{error}</p>}
        <button className="account-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
      </form>
    </>}
  </div></main>;
}
