export type Reference = { title: string; authors: string[]; year: number | null; journal: string | null; doi: string | null; url: string; abstract: string | null; kind: string };
export type Theory = {
  slug: string; name: string; category: string; proposed: string; year: string;
  history: string; beginner: string; advanced: string; principles: string[]; equation: string | null;
  evidence: string; observations: string; limitations: string; alternatives: string; acceptance: string;
  prediction: string;
  related: string[]; references: Reference[];
};
export type Progress = { slug: string; saved: boolean; completed: boolean; progress: number; notes: string; viewed_at: string | null; updated_at: string };
export type Update = {
  id: string; title: string; source: string; url: string; published: string | null; retrieved_at: string;
  summary: string; image: string | null; category: string; related_theory: string | null;
  authors?: string[]; doi?: string | null; journal?: string | null; kind?: string;
};
export type Feed = { items: Update[]; sources: Record<string, boolean> };
