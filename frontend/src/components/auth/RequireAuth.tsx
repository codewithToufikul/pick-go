"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";

function RequireAuthInner({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, user, router, pathname]);

  if (isLoading || !user) {
    return (
      <div className="card-surface p-8 text-center text-sm text-[#78716C]">
        Checking your session...
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="card-surface p-8 text-center text-sm text-[#78716C]">
          Checking your session...
        </div>
      }
    >
      <RequireAuthInner>{children}</RequireAuthInner>
    </Suspense>
  );
}
