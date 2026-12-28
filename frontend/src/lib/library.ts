import { useAuth } from "@/components/AuthProvider";
import { useRemote, type NasaImage } from "./workspace";

export type ObjectGuide = { slug: string; name: string; category: string; distance: string; constellation: string; size: string; discovery: string; explanation: string; characteristics: string; fact: string; source: string; esa: string | null; aliases: string[]; theories: string[]; related: string[]; image?: NasaImage | null };
export type Guide = { slug: string; title: string; category: string; intro: string; beginner: string[]; advanced: string; principles: string[]; equation: string; observation: string; fact: string; source: string; theory: string; related: string[]; references: { title: string; url: string }[]; image?: string | null; image_credit?: string | null; image_source?: string | null };
export type Paper = { id: string; title: string; authors: string[]; year: number | null; journal: string | null; doi: string | null; abstract: string; keywords: string[]; url: string; source: string; sections?: { methodology?: string; findings?: string; limitations?: string } };
export type LibraryState = { kind: "object" | "guide" | "paper"; id: string; saved: boolean; progress: number; notes: string; item: ObjectGuide | Guide | Paper | null };
export function useLibrary() {
  const { request } = useAuth();
  const state = useRemote<LibraryState[]>("/api/library/state");
  async function save(value: Omit<LibraryState, "item">) {
    await request("/api/library/state", { method: "PATCH", body: JSON.stringify(value) });
    state.reload();
  }
  return { ...state, save };
}
