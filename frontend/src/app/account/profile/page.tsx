"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { type Preferences, type User } from "@/lib/identity";

export default function ProfilePage() {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (auth.status === "guest") router.replace("/account");
  }, [auth.status, router]);
  if (auth.status === "error") return <main className="account-shell"><div className="account-card">
    <p role="alert">Unable to verify your session.</p>
    <button className="account-submit mt-4" onClick={() => void auth.refresh()}>Retry</button>
  </div></main>;
  if (auth.status !== "authenticated" || !auth.user) return <main className="account-shell"><p>Checking your session…</p></main>;
  return <ProfileForm key={auth.user.id} user={auth.user} />;
}

function ProfileForm({ user }: { user: User }) {
  const auth = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user.display_name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [theme, setTheme] = useState<Preferences["theme"]>(user.preferences.theme);
  const [unit, setUnit] = useState<Preferences["distance_unit"]>(user.preferences.distance_unit);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await auth.update({ display_name: name, bio: bio || null, preferences: { theme, distance_unit: unit } });
      setMessage("Profile saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save profile."); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try { await auth.logout(); router.replace("/account"); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not log out."); }
    finally { setBusy(false); }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (newPassword !== confirmation) { setError("New passwords do not match."); return; }
    setBusy(true);
    try {
      await auth.request("/api/auth/password", { method: "POST", body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) });
      await auth.refresh(); router.replace("/account");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not change password."); }
    finally { setBusy(false); }
  }
  return <main className="account-shell"><div className="account-card">
    <Link href="/dashboard/overview" className="account-link">← Dashboard</Link>
    <h1 className="mt-6 text-3xl font-semibold">Your profile</h1>
    <p className="mt-2 text-slate-600">{user.email}</p>
    <form className="account-form mt-6" onSubmit={save}>
      <label>Display name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Bio<textarea maxLength={500} value={bio} onChange={e => setBio(e.target.value)} rows={3} /></label>
      <label>Pastel palette<select value={theme} onChange={e => setTheme(e.target.value as Preferences["theme"])}>
        <option value="system">Baby blue</option><option value="light">Cream</option><option value="dark">Lavender</option>
      </select></label>
      <label>Distance unit<select value={unit} onChange={e => setUnit(e.target.value as Preferences["distance_unit"])}>
        <option value="km">Kilometres</option><option value="mi">Miles</option>
      </select></label>
      {error && <p role="alert" className="account-error">{error}</p>}
      {message && <p role="status" className="text-sm text-violet-700">{message}</p>}
      <button className="account-submit" disabled={busy}>Save profile</button>
      <button type="button" className="account-link" disabled={busy} onClick={() => void logout()}>Log out</button>
    </form>
    <h2 className="mt-8 text-xl font-semibold">Change password</h2>
    <p className="mt-2 text-sm text-slate-600">Changing your password signs you out of all sessions.</p>
    <form className="account-form mt-4" onSubmit={changePassword}>
      <label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)}/></label>
      <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={e => setNewPassword(e.target.value)}/></label>
      <label>Confirm new password<input type="password" autoComplete="new-password" required value={confirmation} onChange={e => setConfirmation(e.target.value)}/></label>
      <button className="account-submit" disabled={busy}>Change password</button>
    </form>
  </div></main>;
}
