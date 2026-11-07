import { useCallback, useState } from "react";
import {
  getAdminAccess,
  sessionExpiresAt,
  type SessionQuery,
  type VerifiedAdmin,
} from "./access";

// The owner snapshot contains only sanitized user fields and verified expiry.
// observed/invalidated reference Better Auth's query snapshot for transitions;
// no credentials are copied into the owner or persisted outside React memory.
// Query snapshots identify completed verifications; cleared error + cached data
// while refetching is not a new successful authorization (notably after 403).
export function useAdminAccess(query: SessionQuery) {
  const [memory, setMemory] = useState<{
    observed: SessionQuery | null;
    owner: VerifiedAdmin | null;
    invalidated: SessionQuery | null;
  }>({ observed: null, owner: null, invalidated: null });
  const freshAfterLogout =
    memory.invalidated !== null &&
    query !== memory.invalidated &&
    !query.error &&
    !query.isPending &&
    !query.isRefetching;
  const access =
    memory.invalidated && !freshAfterLogout
      ? { kind: "anonymous" as const }
      : getAdminAccess(query, Date.now(), memory.owner);
  const expiresAt =
    access.kind === "admin"
      ? sessionExpiresAt(query.data)
      : access.kind === "revalidating" || access.kind === "interrupted"
        ? Math.min(
            memory.owner?.expiresAt ?? 0,
            sessionExpiresAt(query.data) ?? 0,
          )
        : null;
  const owner =
    access.kind === "admin" && expiresAt !== null
      ? { user: access.user, expiresAt }
      : access.kind === "revalidating" || access.kind === "interrupted"
        ? memory.owner
        : null;
  // Adjust before children render, rather than allowing one committed render
  // with obsolete ownership. This is React's conditional snapshot-state pattern.
  if (
    query !== memory.observed ||
    (memory.owner !== null && owner === null) ||
    freshAfterLogout
  )
    setMemory({
      observed: query,
      owner,
      invalidated: freshAfterLogout ? null : memory.invalidated,
    });
  const invalidate = useCallback(() => {
    // Logout may finish after another verification: invalidate the latest
    // snapshot, not the snapshot captured when the logout request started.
    setMemory((current) => ({
      observed: current.observed,
      owner: null,
      invalidated: current.observed,
    }));
  }, []);
  return { access, expiresAt, invalidate };
}
