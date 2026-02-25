/**
 * useSentryUserSync
 *
 * Syncs the authenticated user to Sentry when user state changes.
 * Only sends id and role — no email for PHI compliance.
 */

import { useEffect } from "react";
import { setSentryUser } from "@/lib/sentry";
import type { User } from "@/contexts/auth/types";

export function useSentryUserSync(user: User | null) {
  useEffect(() => {
    if (user) {
      setSentryUser({
        id: user.id,
        role: user.role,
      });
    } else {
      setSentryUser(null);
    }
  }, [user]);
}
