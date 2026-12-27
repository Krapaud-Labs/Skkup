"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BoutonCTA } from "@/components/ui/BoutonCTA";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { ErreurApi } from "@/lib/api";
import { connexion, inscription } from "@/lib/auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LegalDocumentContent, type LegalDocumentKind } from "@/components/legal/LegalDocumentContent";
import { PopupAuth } from "@/components/auth/PopupAuth";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";
import { consommerJetonEmail } from "@/components/auth/email-token-bootstrap";

/**
 * Formulaire partagé entre la connexion et l'inscription : les deux pages
 * n'ont ni champs ni comportement réellement différents, seul le pseudo
 * s'ajoute à l'inscription. Un composant unique évite de dupliquer la
 * gestion d'erreur et l'état de soumission.
 */

export type ModeAuth = "connexion" | "inscription";

interface FormulaireAuthProps {
  mode: ModeAuth;
  accountDeleted?: boolean;
  openPasswordRecovery?: boolean;
}

// ─── Textes par mode ─────────────────────────────────────────────────────────

const textes = {
  fr: { connexion: { titre: "Connexion", sousTitre: "Retrouve tes points, ta série et tes cartes à gratter.", bouton: "Je me connecte", boutonEnCours: "Connexion en cours...", invite: "Pas encore de compte ?", lien: "/inscription", libelleLien: "Créer un compte" }, inscription: { titre: "Créer un compte", sousTitre: "Gagne des points en regardant tes streams préférés.", bouton: "Je crée mon compte", boutonEnCours: "Création en cours...", invite: "Tu as déjà un compte ?", lien: "/connexion", libelleLien: "Se connecter" }, pseudo: "Pseudo", email: "Adresse email", password: "Mot de passe", confirmPassword: "Confirmer le mot de passe", referralCode: "Code de parrainage (facultatif)", passwordRules: ["12 caractères minimum", "Une majuscule", "Une minuscule", "Un chiffre", "Un symbole"], passwordInvalid: "Le mot de passe ne respecte pas encore toutes les contraintes.", rulesTitle: "Documents légaux", rulesDescription: "Consulte les deux textes français dans leur version du 26 décembre 2026 avant de créer ton compte.", cguTab: "CGU", rulesTab: "Règlement", acceptCgu: "J’ai lu et j’accepte les Conditions générales d’utilisation du 26 décembre 2026.", acceptRules: "J’ai lu et j’accepte le règlement des récompenses du 26 décembre 2026.", ageResidenceAttestation: "Je déclare sur l’honneur avoir 18 ans révolus et résider habituellement en France métropolitaine, Corse comprise, en Guadeloupe, Martinique, Guyane, à La Réunion ou à Mayotte.", acceptRulesAction: "J’accepte les deux textes et je continue", refuseRules: "Refuser et retourner à la vitrine", closeRules: "Fermer les documents légaux" },
  en: { connexion: { titre: "Log in", sousTitre: "Find your points, streak and scratch cards.", bouton: "Log in", boutonEnCours: "Logging in...", invite: "Do not have an account yet?", lien: "/inscription", libelleLien: "Create an account" }, inscription: { titre: "Create an account", sousTitre: "Earn points while watching your favourite streams.", bouton: "Create my account", boutonEnCours: "Creating account...", invite: "Already have an account?", lien: "/connexion", libelleLien: "Log in" }, pseudo: "Username", email: "Email address", password: "Password", confirmPassword: "Confirm password", referralCode: "Referral code (optional)", passwordRules: ["At least 12 characters", "One uppercase letter", "One lowercase letter", "One number", "One symbol"], passwordInvalid: "The password does not meet all requirements yet.", rulesTitle: "Legal documents", rulesDescription: "Review both official French texts, dated 26 December 2026, before creating your account.", cguTab: "Terms of use", rulesTab: "Rewards Rules", acceptCgu: "I have read and accept the Terms of Use dated 26 December 2026.", acceptRules: "I have read and accept the Rewards Rules dated 26 December 2026.", ageResidenceAttestation: "I solemnly declare that I am at least 18 years old and habitually reside in metropolitan France (including Corsica), Guadeloupe, Martinique, French Guiana, Réunion or Mayotte.", acceptRulesAction: "Accept both documents and continue", refuseRules: "Decline and return to the homepage", closeRules: "Close legal documents" },
} as const;
// ─── Styles de champ ─────────────────────────────────────────────────────────

const classeChamp =
  "w-full rounded-2xl border border-accent-violet-light/40 bg-background px-4 py-3 " +
  "text-foreground placeholder:text-foreground-muted/60 outline-none transition " +
  "focus:border-accent-violet-light focus:shadow-glow";

const classeLabel = "block text-sm font-medium text-foreground-muted";

// ─── Composant ───────────────────────────────────────────────────────────────

export function FormulaireAuth({ mode, accountDeleted = false, openPasswordRecovery = false }: FormulaireAuthProps) {
  const router = useRouter();
  const { langue } = useLanguage();
  const t = textes[langue][mode];
  const estAnglais = langue === "en";
  const classeFormulaire = mode === "inscription" ? "mt-5 flex flex-col gap-5" : "flex flex-col gap-5";

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmationMotDePasse, setConfirmationMotDePasse] = useState("");
  const [pseudo, setPseudo] = useState("");
  const [codeParrainage, setCodeParrainage] = useState("");
  const [cguLu, setCguLu] = useState(false);
  const [reglementLu, setReglementLu] = useState(false);
  const [ageResidenceAtteste, setAgeResidenceAtteste] = useState(false);
  const [documentLegalActif, setDocumentLegalActif] = useState<LegalDocumentKind>("reglement");
  const [reglementAccepte, setReglementAccepte] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [boutonSoumis, setBoutonSoumis] = useState<HTMLElement | null>(null);
  const [recuperationOuverte, setRecuperationOuverte] = useState(openPasswordRecovery);
  const [reinitialisationOuverte, setReinitialisationOuverte] = useState(false);
  const [jetonReinitialisation, setJetonReinitialisation] = useState<string | null>(null);
  const [verificationOuverte, setVerificationOuverte] = useState(false);
  const [inscriptionTerminee, setInscriptionTerminee] = useState(false);
  const [emailVerificationSent, setEmailVerificationSent] = useState(false);
  const reglementCheckboxRef = useRef<HTMLInputElement>(null);
  const fermerRecuperation = useCallback(() => {
    setRecuperationOuverte(false);
    if (openPasswordRecovery) router.replace("/connexion", { scroll: false });
  }, [openPasswordRecovery, router]);
  const fermerVerification = useCallback(() => setVerificationOuverte(false), []);
  const actualiserResultatVerification = useCallback((emailSent: boolean) => {
    setEmailVerificationSent(emailSent);
  }, []);
  function naviguerEntreDocuments(evenement: React.KeyboardEvent<HTMLButtonElement>) {
    if (evenement.key !== "ArrowLeft" && evenement.key !== "ArrowRight") return;
    evenement.preventDefault();
    const prochain = documentLegalActif === "reglement" ? "cgu" : "reglement";
    setDocumentLegalActif(prochain);
    document.getElementById(prochain === "cgu" ? "legal-document-cgu-tab" : "legal-document-rules-tab")?.focus();
  }

  useEffect(() => {
    if (mode !== "inscription" || reglementAccepte) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mode, reglementAccepte]);

  useEffect(() => {
    if (mode !== "inscription" || reglementAccepte) return;
    reglementCheckboxRef.current?.focus({ preventScroll: true });
  }, [mode, reglementAccepte]);


  useEffect(() => {
    if (mode !== "connexion") return;
    const jeton = consommerJetonEmail();
    if (!jeton) return;
    queueMicrotask(() => {
      setJetonReinitialisation(jeton);
      setReinitialisationOuverte(true);
    });
  }, [mode]);

  const terminerReinitialisation = useCallback(() => {
    setJetonReinitialisation(null);
    setReinitialisationOuverte(false);
  }, []);

  const reglesMotDePasse = [motDePasse.length >= 12, /[A-Z]/.test(motDePasse), /[a-z]/.test(motDePasse), /\d/.test(motDePasse), /[^A-Za-z0-9]/.test(motDePasse)];
  const motDePasseValide = reglesMotDePasse.every(Boolean);

  function refuserReglement() {
    router.push("/");
  }

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const submitter = (evenement.nativeEvent as SubmitEvent).submitter;
    setBoutonSoumis(submitter instanceof HTMLElement ? submitter : null);
    setErreur(null);

    if (mode === "inscription" && motDePasse !== confirmationMotDePasse) {
      setErreur(estAnglais ? "Passwords do not match." : "Les mots de passe ne correspondent pas.");
      return;
    }
    if (mode === "inscription" && !motDePasseValide) {
      setErreur(textes[langue].passwordInvalid);
      return;
    }
    if (mode === "inscription" && (!cguLu || !reglementLu || !ageResidenceAtteste)) {
      setErreur(estAnglais ? "You must accept both documents and confirm your eligibility." : "Tu dois accepter les deux textes et confirmer ton éligibilité.");
      return;
    }

    setEnCours(true);

    try {
      if (mode === "inscription") {
        const resultat = await inscription({ email, motDePasse, pseudo, accepteCgu: true, accepteReglement: true, attesteMajoriteResidence: true, ...(codeParrainage.trim() ? { codeParrainage: codeParrainage.trim().toUpperCase() } : {}) });
        setEmailVerificationSent(resultat.emailVerificationSent === true);
        setInscriptionTerminee(true);
        setVerificationOuverte(true);
        router.refresh();
      } else {
        await connexion({ email, motDePasse });
        router.push("/dashboard");
        router.refresh();
      }
    } catch (exception) {
      setErreur(
        exception instanceof ErreurApi
          ? exception.message
          : estAnglais ? "Something went wrong. Please try again." : "Une erreur est survenue. Merci de réessayer.",
      );
      setEnCours(false);
    }
  }

  return (
    <>
    <CarteGlow className={`skuup-auth-card skuup-auth-card--${mode} w-full max-w-md`}>
      <h2 className="text-3xl font-extrabold text-foreground">
        {t.titre}
      </h2>
      {mode === "connexion" && <p className="mt-2 text-sm text-foreground-muted">{t.sousTitre}</p>}
      {mode === "connexion" && accountDeleted && (
        <p className="skuup-account-deletion-success" role="status" aria-live="polite">
          {estAnglais ? "Your Skkup account was deleted and your session was closed." : "Ton compte Skkup a été supprimé et ta session a été fermée."}
        </p>
      )}

      {mode === "inscription" && inscriptionTerminee ? (
        <div className="mt-6 grid gap-4">
          <p role="status" className="text-sm text-foreground-muted">
            {estAnglais
              ? "Your account is ready. Verify your email address to finish setup."
              : "Ton compte est créé. Vérifie ton adresse e-mail pour terminer la configuration."}
          </p>
          <BoutonCTA type="button" className="w-full" onClick={() => setVerificationOuverte(true)}>
            {estAnglais ? "Open email verification" : "Ouvrir la vérification e-mail"}
          </BoutonCTA>
        </div>
      ) : <>

      {mode === "inscription" && !reglementAccepte && (
        <div className="skuup-public-modal-backdrop" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reglement-inscription-title"
            aria-describedby="reglement-inscription-description"
            onKeyDown={(evenement) => {
              if (evenement.key === "Escape") refuserReglement();
            }}
            className="skuup-public-modal skuup-auth-rules-dialog flex flex-col overflow-hidden rounded-3xl"
          >
            <div className="skuup-auth-rules-header flex items-start justify-between gap-4 border-b border-accent-violet-light/20 px-6 py-5 sm:px-8">
              <div>
                <h2 id="reglement-inscription-title" className="text-2xl font-extrabold text-foreground">{textes[langue].rulesTitle}</h2>
              <p id="reglement-inscription-description" className="mt-2 text-sm text-foreground-muted">
                {textes[langue].rulesDescription}
              </p>
                <p className="mt-2 text-sm text-foreground-muted">
                  {estAnglais ? "Please also read the " : "Lis aussi la "}
                  <a href="/confidentialite" target="_blank" rel="noreferrer" className="text-accent-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-violet-light">
                    {estAnglais ? "privacy policy" : "politique de confidentialité"}
                  </a>
                  {estAnglais ? " in a separate tab." : " dans un onglet séparé."}
                </p>
              </div>
              <button type="button" aria-label={textes[langue].closeRules} className="skuup-auth-rules-action skuup-auth-rules-action--close inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-foreground-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-violet-light" onClick={refuserReglement}><SkkupIcon name="close" size={16} /></button>
            </div>
            <div role="tablist" aria-label={estAnglais ? "French legal documents" : "Documents légaux français"} className="flex shrink-0 gap-2 border-b border-accent-violet-light/20 px-6 py-3 sm:px-8">
              <button id="legal-document-rules-tab" type="button" role="tab" aria-controls="legal-document-panel" aria-selected={documentLegalActif === "reglement"} tabIndex={documentLegalActif === "reglement" ? 0 : -1} onKeyDown={naviguerEntreDocuments} onClick={() => setDocumentLegalActif("reglement")} className="skuup-button skuup-button-outline">{textes[langue].rulesTab}</button>
              <button id="legal-document-cgu-tab" type="button" role="tab" aria-controls="legal-document-panel" aria-selected={documentLegalActif === "cgu"} tabIndex={documentLegalActif === "cgu" ? 0 : -1} onKeyDown={naviguerEntreDocuments} onClick={() => setDocumentLegalActif("cgu")} className="skuup-button skuup-button-outline">{textes[langue].cguTab}</button>
            </div>
            <div id="legal-document-panel" role="tabpanel" aria-labelledby={documentLegalActif === "cgu" ? "legal-document-cgu-tab" : "legal-document-rules-tab"} tabIndex={0} className="skuup-auth-rules-scroll skuup-violet-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-6 py-5 text-left text-sm text-foreground-muted sm:px-8">
              <LegalDocumentContent document={documentLegalActif} />
            </div>
            <div className="skuup-auth-rules-footer border-t border-accent-violet-light/20 px-6 py-5 sm:px-8">
              <label className="flex items-start gap-3 text-sm text-foreground-muted" htmlFor="acceptCgu">
                <input id="acceptCgu" name="acceptCgu" type="checkbox" checked={cguLu} onChange={(evenement) => setCguLu(evenement.target.checked)} autoFocus={false} className="mt-1 size-4 accent-accent-violet-light" />
                <span>{textes[langue].acceptCgu}</span>
              </label>
              <label className="flex items-start gap-3 text-sm text-foreground-muted" htmlFor="acceptReglement">
                <input ref={reglementCheckboxRef} id="acceptReglement" name="acceptReglement" type="checkbox" checked={reglementLu} onChange={(evenement) => setReglementLu(evenement.target.checked)} className="mt-1 size-4 accent-accent-violet-light" />
                <span>{textes[langue].acceptRules}</span>
              </label>
              <label className="mt-3 flex items-start gap-3 text-sm text-foreground-muted" htmlFor="attestationAgeResidence">
                <input id="attestationAgeResidence" name="attestationAgeResidence" type="checkbox" checked={ageResidenceAtteste} onChange={(evenement) => setAgeResidenceAtteste(evenement.target.checked)} className="mt-1 size-4 accent-accent-violet-light" />
                <span>{textes[langue].ageResidenceAttestation}</span>
              </label>
              <BoutonCTA type="button" className="skuup-auth-rules-action mt-4 w-full disabled:cursor-not-allowed disabled:opacity-60" disabled={!cguLu || !reglementLu || !ageResidenceAtteste} onClick={() => { setReglementAccepte(true); setErreur(null); }}>
                {textes[langue].acceptRulesAction}
              </BoutonCTA>
              <button type="button" className="skuup-auth-rules-action mt-3 w-full text-sm text-foreground-muted underline-offset-4 hover:text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-violet-light" onClick={refuserReglement}>
                {textes[langue].refuseRules}
              </button>
            </div>
          </section>
        </div>
      )}

      {mode === "inscription" && reglementAccepte && (
        <div className="mt-4 flex flex-col gap-2">
          <label htmlFor="codeParrainage" className={classeLabel}>{textes[langue].referralCode}</label>
          <input id="codeParrainage" name="codeParrainage" autoComplete="off" maxLength={12} value={codeParrainage} onChange={(evenement) => setCodeParrainage(evenement.target.value.replace(/[^a-fA-F0-9]/g, "").slice(0, 12))} className={classeChamp} />
        </div>
      )}

      {(mode === "connexion" || reglementAccepte) && <form className={classeFormulaire} onSubmit={soumettre}>
        {mode === "inscription" && (
          <div className="flex flex-col gap-2">
            <label className={classeLabel} htmlFor="pseudo">
              {textes[langue].pseudo}
            </label>
            <input
              id="pseudo"
              name="pseudo"
              type="text"
              className={classeChamp}
              value={pseudo}
              onChange={(evenement) => setPseudo(evenement.target.value)}
              autoComplete="username"
              minLength={2}
              required
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label className={classeLabel} htmlFor="email">
            {textes[langue].email}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={classeChamp}
            value={email}
            onChange={(evenement) => setEmail(evenement.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className={classeLabel} htmlFor="motDePasse">
            {textes[langue].password}
          </label>
          <input
            id="motDePasse"
            name="motDePasse"
            type="password"
            className={classeChamp}
            value={motDePasse}
            onChange={(evenement) => setMotDePasse(evenement.target.value)}
            autoComplete={
              mode === "inscription" ? "new-password" : "current-password"
            }
              minLength={mode === "inscription" ? 12 : undefined}
              pattern={mode === "inscription" ? "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{12,}" : undefined}
              aria-describedby={mode === "inscription" ? "motDePasseContraintes" : undefined}
              required
            />
          {mode === "inscription" && (
            <div id="motDePasseContraintes" className="space-y-1 text-xs text-foreground-muted" aria-live="polite">
              <ul className="skuup-auth-password-rules grid grid-cols-3 gap-x-3 gap-y-1">
                {textes[langue].passwordRules.map((regle, index) => {
                  const valide = reglesMotDePasse[index];
                  return <li key={regle} className={`flex items-center gap-1.5 ${valide ? "text-emerald-300" : "text-foreground-muted"}`}><SkkupIcon name={valide ? "check" : "statusPending"} size={14} /> {regle}</li>;
                })}
              </ul>
            </div>
          )}
          {mode === "connexion" && (
            <button type="button" onClick={() => setRecuperationOuverte(true)} className="self-end text-xs font-semibold text-accent-cta hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-300 focus-visible:outline-offset-2">
              {estAnglais ? "Forgot your password?" : "Mot de passe oublié ?"}
            </button>
          )}
        </div>

        {mode === "inscription" && (
          <div className="flex flex-col gap-2">
            <label className={classeLabel} htmlFor="confirmationMotDePasse">
              {textes[langue].confirmPassword}
            </label>
            <input
              id="confirmationMotDePasse"
              name="confirmationMotDePasse"
              type="password"
              className={classeChamp}
              value={confirmationMotDePasse}
              onChange={(evenement) => setConfirmationMotDePasse(evenement.target.value)}
              autoComplete="new-password"
              minLength={12}
              required
              aria-invalid={confirmationMotDePasse.length > 0 && motDePasse !== confirmationMotDePasse}
            />
          </div>
        )}

        <BoutonCTA
          type="submit"
          className={`${mode === "inscription" ? "skuup-auth-submit" : ""} mt-2 w-full disabled:cursor-not-allowed disabled:opacity-60`}
          disabled={enCours}
        >
          {enCours ? t.boutonEnCours : t.bouton}
        </BoutonCTA>
      </form>}

      <p className="mt-6 text-left text-sm text-foreground-muted">
        {t.invite}{" "}
        <Link
          href={t.lien}
          className="font-semibold text-accent-cta hover:underline"
        >
          {t.libelleLien}
        </Link>
      </p>
      </>}
    </CarteGlow>
    {mode === "connexion" && jetonReinitialisation && !reinitialisationOuverte && (
      <button type="button" className="mx-auto mt-4 text-sm font-semibold text-accent-cta hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-300 focus-visible:outline-offset-2" onClick={() => setReinitialisationOuverte(true)}>
        {estAnglais ? "Reopen password reset" : "Rouvrir la réinitialisation"}
      </button>
    )}
    {mode === "connexion" && recuperationOuverte && (
      <PublicRouteModal title={estAnglais ? "Forgot password" : "Mot de passe oublié"} size="compact" onClose={fermerRecuperation}>
        <ParcoursEmailPublic mode="mot-de-passe-oublie" presentation="dialog" onReturnToLogin={fermerRecuperation} />
      </PublicRouteModal>
    )}
    {mode === "connexion" && reinitialisationOuverte && (
      <PublicRouteModal title={estAnglais ? "Choose a new password" : "Choisir un nouveau mot de passe"} size="compact" className="skuup-password-reset-dialog" onClose={() => setReinitialisationOuverte(false)}>
        <ParcoursEmailPublic mode="reinitialiser-mot-de-passe" presentation="dialog" initialToken={jetonReinitialisation ?? ""} onResetComplete={terminerReinitialisation} onReturnToLogin={() => setReinitialisationOuverte(false)} />
      </PublicRouteModal>
    )}
    {mode === "inscription" && verificationOuverte && (
      <PublicRouteModal
        title={estAnglais ? "Verify your email address" : "Vérifier ton adresse e-mail"}
        size="compact"
        onClose={fermerVerification}
      >
        <ParcoursEmailPublic
          mode="verifier-email"
          presentation="dialog"
          initialEmailSent={emailVerificationSent}
          onEmailSentChange={actualiserResultatVerification}
          onReturnToLogin={() => {
            fermerVerification();
            router.push("/connexion");
          }}
        />
      </PublicRouteModal>
    )}
    {erreur && <PopupAuth titre={estAnglais ? "Unable to continue" : "Action impossible"} message={erreur} type="error" bouton={estAnglais ? "Close" : "Fermer"} returnFocusTarget={boutonSoumis} onFermer={() => setErreur(null)} />}
    </>
  );
}
