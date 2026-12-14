"use client";

import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export default function MotDePasseOublieModal() {
  const { langue } = useLanguage();
  return <PublicRouteModal title={langue === "en" ? "Forgot password" : "Mot de passe oublié"} size="compact">
    <ParcoursEmailPublic mode="mot-de-passe-oublie" presentation="dialog" />
  </PublicRouteModal>;
}
