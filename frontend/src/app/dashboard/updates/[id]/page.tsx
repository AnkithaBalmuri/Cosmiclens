import { UpdateDetail } from "@/components/workspace/SpaceUpdates";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <UpdateDetail id={(await params).id}/>;
}
