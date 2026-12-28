import { TheoryDetail } from "@/components/workspace/TheoryExplorer";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <TheoryDetail key={slug} slug={slug}/>;
}
