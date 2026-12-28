import { apiBase } from "@/lib/api";
import { authValidationErrors, type AuthFieldErrors } from "@/lib/auth-validation";

export type Preferences = { theme: "system" | "light" | "dark"; distance_unit: "km" | "mi" };
export type User = {
  id: string; email: string; display_name: string; bio: string | null;
  preferences: Preferences; created_at: string; updated_at: string;
};
export type AuthResult = { user: User; csrf_token: string };
export type UserPatch = { display_name?: string; bio?: string | null; preferences?: Partial<Preferences> };

export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors: AuthFieldErrors = {}) { super(message); }
}

export async function identityRequest<T>(path: string, options: RequestInit = {}, csrf?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (csrf) headers.set("X-CSRF-Token", csrf);
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, { ...options, headers, credentials: "include", cache: "no-store" });
  } catch {
    throw new ApiError(0, "Cannot reach the API. Check your connection and try again.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status === 401 && body?.detail === "Authentication required" && typeof window !== "undefined") {
      window.dispatchEvent(new Event("cosmiclens:session-expired"));
    }
    const fieldErrors = response.status === 422 ? authValidationErrors(body?.detail) : {};
    const message = response.status === 503 && typeof body?.detail === "string" && body.detail.startsWith("Database is ")
      ? "Account database is unavailable. Check the server's MongoDB configuration and permissions."
      : response.status === 503 ? (typeof body?.detail === "string" ? body.detail : "Service is temporarily unavailable. Please try again later.")
      : response.status === 429 ? `Too many attempts. Please try again in ${response.headers.get("Retry-After") ?? "a few"} seconds.`
      : response.status === 422 ? (Object.keys(fieldErrors).length ? "Please correct the highlighted fields." : "The submitted fields are invalid.")
      : typeof body?.detail === "string" ? body.detail : "The request could not be completed.";
    throw new ApiError(response.status, message, fieldErrors);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
