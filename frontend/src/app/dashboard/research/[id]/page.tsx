import { PaperDetail } from "@/components/workspace/LibraryViews";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PaperDetail id={(await params).id}/>;
}
