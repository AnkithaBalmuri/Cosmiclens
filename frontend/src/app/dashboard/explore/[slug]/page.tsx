import { ObjectDetail } from "@/components/workspace/LibraryViews";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <ObjectDetail slug={(await params).slug}/>;
}
