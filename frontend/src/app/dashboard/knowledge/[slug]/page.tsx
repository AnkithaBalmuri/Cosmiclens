import { GuideDetail } from "@/components/workspace/LibraryViews";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <GuideDetail slug={(await params).slug}/>;
}
