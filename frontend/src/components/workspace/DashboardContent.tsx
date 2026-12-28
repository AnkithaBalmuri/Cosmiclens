"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { Section } from "@/app/dashboard/[section]/page";
import { Overview } from "./ExploreViews";
import { Assistant } from "./ResearchViews";
import { ExploreLibrary, GuideLibrary, PaperLibrary } from "./LibraryViews";
import { Journal, UploadModes } from "./JournalViews";
import { Loading } from "./Shared";
import { TheoryExplorer } from "./TheoryExplorer";
import { SpaceUpdates } from "./SpaceUpdates";

function QuerySection({ section }: { section: "knowledge" | "assistant" | "research" }) {
  const params = useSearchParams();
  return section === "knowledge" ? <GuideLibrary key={params.get("q") ?? ""} initialQuery={params.get("q") ?? ""}/> :
    section === "research" ? <PaperLibrary key={params.get("q") ?? ""} initialQuery={params.get("q") ?? ""}/> :
    <Assistant key={`${params.get("discovery") ?? ""}:${params.get("theory") ?? ""}`}
      discoveryId={params.get("discovery")} theorySlug={params.get("theory")}/>;
}
export function DashboardContent({ section }: { section: Section }) {
  switch (section) {
    case "overview": return <Overview/>;
    case "explore": return <ExploreLibrary/>;
    case "upload": return <UploadModes/>;
    case "discoveries": return <Journal/>;
    case "theories": return <TheoryExplorer/>;
    case "updates": return <SpaceUpdates/>;
    case "knowledge": case "assistant": case "research": return <Suspense fallback={<Loading/>}><QuerySection section={section}/></Suspense>;
  }
}
