import { JournalDetail } from "@/components/workspace/JournalViews";

export default async function DiscoveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JournalDetail id={id}/>;
}
