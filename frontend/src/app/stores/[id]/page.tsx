import { redirect } from "next/navigation";
import { Suspense } from "react";

async function StoreRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/shop/${id}`);
  return null;
}

export default function StoreRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <StoreRedirect params={params} />
    </Suspense>
  );
}
