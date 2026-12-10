import { Suspense } from "react";

async function StoreDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <h1 className="text-2xl font-semibold">Store #{id}</h1>
      <p className="text-sm text-zinc-500 mt-1">Store details and menu items.</p>
    </>
  );
}

export default function StoreDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="p-6 max-w-5xl mx-auto">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading store...</p>}>
        <StoreDetailContent params={params} />
      </Suspense>
    </main>
  );
}
