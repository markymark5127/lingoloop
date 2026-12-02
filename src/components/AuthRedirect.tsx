"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setUnauthorizedHandler } from "@/lib/client/api";

/** When an API call comes back 401 (the session expired), go to login and come back here after. */
export function AuthRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    setUnauthorizedHandler(() => router.push(`/login?next=${encodeURIComponent(pathname)}`));
    return () => setUnauthorizedHandler(null);
  }, [router, pathname]);
  return null;
}
