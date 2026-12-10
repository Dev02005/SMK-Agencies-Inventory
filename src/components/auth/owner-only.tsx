import { headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { RoleGuard } from "@/components/ui/sub-nav";
import { canUserOpen } from "@/lib/access";
import { getCurrentUser } from "@/lib/data";

/**
 * Shows its children only to the owner, or to users explicitly granted access to `path` via per-user access rules.
 */
export async function OwnerOnly({ what, path, children }: { what: string; path?: string; children: ReactNode }) {
  const denied = <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner can see {what}.</div>;
  const [user, headerStore] = await Promise.all([getCurrentUser(), headers()]);
  const currentPath = path ?? headerStore.get("x-ska-path") ?? undefined;
  const allowed = currentPath && user.accessPaths ? canUserOpen(user.role, currentPath, user.accessPaths) : user.role === "owner";
  if (!allowed) return denied;
  return (
    <RoleGuard roles={["owner"]} path={currentPath} fallback={denied}>
      {children}
    </RoleGuard>
  );
}

/** A whole page for the owner (or explicitly authorized user): for anyone else nothing of the page is rendered or sent. */
export function OwnerPage({ what, path, children }: { what: string; path?: string; children: ReactNode }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <OwnerOnly what={what} path={path}>
        {children}
      </OwnerOnly>
    </Suspense>
  );
}
