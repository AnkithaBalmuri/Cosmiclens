export type AuthMode = "login" | "register";
export type AuthField = "email" | "password" | "display_name" | "confirm_password";
export type AuthFieldErrors = Partial<Record<AuthField, string>>;
export type AuthFields = Record<AuthField, string>;

export function validateAuth(mode: AuthMode, fields: AuthFields): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const email = fields.email.trim();
  const passwordLength = Array.from(fields.password).length;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address, such as name@example.com.";
  }
  if (passwordLength < (mode === "register" ? 12 : 1)) {
    errors.password = mode === "register" ? "Use at least 12 characters for your password." : "Enter your password.";
  } else if (passwordLength > 128) {
    errors.password = "Use no more than 128 characters for your password.";
  }
  if (mode === "register" && (!fields.display_name.trim() || Array.from(fields.display_name.trim()).length > 80)) {
    errors.display_name = "Enter a display name between 1 and 80 characters.";
  }
  if (mode === "register" && fields.confirm_password !== fields.password) errors.confirm_password = "Passwords must match.";
  return errors;
}

export function authValidationErrors(detail: unknown): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!Array.isArray(detail)) return errors;
  for (const item of detail) {
    if (!item || !Array.isArray(item.loc) || item.loc[0] !== "body" || typeof item.msg !== "string") continue;
    const field: unknown = item.loc[1];
    if (field === "email" || field === "password" || field === "display_name" || field === "confirm_password") errors[field] = item.msg;
  }
  return errors;
}
