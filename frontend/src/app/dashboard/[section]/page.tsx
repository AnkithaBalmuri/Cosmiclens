import { notFound } from "next/navigation";
import { DashboardContent } from "@/components/workspace/DashboardContent";

const sections = ["overview", "explore", "upload", "discoveries", "assistant", "knowledge", "research", "theories", "updates"] as const;
export type Section = typeof sections[number];

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  return <DashboardContent section={section as Section}/>;
}
