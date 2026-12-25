import PublicBoard from "@/components/board/PublicBoard";

type Props = {
  params: Promise<{ hash: string }>;
  searchParams: Promise<{ name?: string }>;
};

export default async function BrainPage({ params, searchParams }: Props) {
  const { hash } = await params;
  const { name } = await searchParams;
  return <PublicBoard hash={hash} initialName={name?.trim() || undefined} />;
}
