"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Le bootstrap global capture et retire d'abord le fragment du jeton. */
export function RedirectionConnexion() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/connexion");
  }, [router]);

  return null;
}
