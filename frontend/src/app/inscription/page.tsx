import type { Metadata } from "next";
import { FormulaireAuth } from "@/components/auth/FormulaireAuth";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { LocalizedAuthIntro } from "@/components/i18n/LocalizedAuthIntro";

export const metadata: Metadata = {
  title: "Inscription | Skkup",
  description:
    "Crée ton compte Skkup et gagne des points en regardant tes streams préférés.",
  alternates: { canonical: "/inscription" },
  robots: { index: false, follow: false },
};

export default function PageInscription() {
  return (
    <main className="skuup-vitrine skuup-auth-registration-page flex min-h-svh flex-col">
      <EnteteVitrine variant="home" accountPseudoSize="auth" actionHref="/connexion" actionLabel="Se connecter" />
      <section className="skuup-auth-page-layout skuup-auth-page-layout--inscription mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 content-center items-center justify-items-center gap-12 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_30rem]">
        <LocalizedAuthIntro mode="inscription" />
        <FormulaireAuth mode="inscription" />
      </section>
    </main>
  );
}
