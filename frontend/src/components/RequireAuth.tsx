"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";

export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => { if (auth.status === "guest") router.replace("/account"); }, [auth.status, router]);
  if (auth.status === "error") return <div className="empty-state" role="alert">Unable to verify your session. <button className="space-button" onClick={() => void auth.refresh()}>Retry</button></div>;
  if (auth.status !== "authenticated") return <div className="empty-state">Checking your session…</div>;
  return children;
}
