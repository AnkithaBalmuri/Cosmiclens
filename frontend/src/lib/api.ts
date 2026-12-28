
export type Health = {
  status: "ok";
  service: string;
  version: string;
  database: "connected" | "unconfigured" | "unavailable";
};

export const apiBase = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? ""
).replace(/\/$/, "");

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch(`${apiBase}/api/health`, {
    signal,
    cache: "no-store",
  });

  if (!response.ok) throw new Error("Health check failed");

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    !("status" in data) ||
    data.status !== "ok" ||
    !("service" in data) ||
    typeof data.service !== "string" ||
    !("version" in data) ||
    typeof data.version !== "string" ||
    !("database" in data) ||
    !["connected", "unconfigured", "unavailable"].includes(
      String(data.database)
    )
  ) {
    throw new Error("Invalid health response");
  }

  return data as Health;
}
