"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { BoutonCTA } from "@/components/ui/BoutonCTA";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { ErreurApi } from "@/lib/api";
import { confirmerAdresseEmail, confirmerReinitialisationMotDePasse, demanderReinitialisationMotDePasse, renvoyerVerificationEmail } from "@/lib/auth";
import { consommerJetonEmail } from "./email-token-bootstrap";

export type ModeParcoursEmail = "demande-reinitialisation" | "reinitialisation" | "verification";

const textes = {
  fr: {
    signin: "Se connecter", signup: "S’inscrire", back: "Retour à la connexion", email: "Adresse e-mail", password: "Nouveau mot de passe", confirmation: "Confirmer le mot de passe", submit: "Continuer", busy: "En cours…", resend: "Renvoyer le lien", titleRequest: "Mot de passe oublié", textRequest: "Saisis l’adresse e-mail associée à ton compte. Si elle est reconnue, tu recevras les instructions de récupération.", titleReset: "Choisir un nouveau mot de passe", textReset: "Choisis un mot de passe conforme aux règles de sécurité de Skkup.", titleVerify: "Vérifier l’adresse e-mail", textVerify: "Le lien de vérification confirme ton adresse e-mail et ne peut être utilisé qu’une fois.", textVerifyNoToken: "Ouvre le lien reçu par e-mail. Si tu es connecté, tu peux demander un nouvel envoi.", rules: "12 caractères minimum, une majuscule, une minuscule, un chiffre et un symbole.", genericRequest: "Si un compte correspond à cette adresse, la demande sera traitée.", requestSuccess: "Adresse e-mail vérifiée.", resetSuccess: "Le mot de passe a été modifié. Les sessions précédentes ont été révoquées.", resendSuccess: "La demande a été prise en compte. Si le service d’envoi est disponible, un nouveau lien suivra.", invalidLink: "Le lien est invalide ou a expiré. Demande un nouveau lien.", mismatch: "Les mots de passe ne correspondent pas.", passwordInvalid: "Le mot de passe ne respecte pas toutes les règles affichées.", genericFailure: "L’action n’a pas pu aboutir pour le moment. Réessaie plus tard.", requiredToken: "Le lien est incomplet. Ouvre le lien complet reçu par e-mail.",
  },
  en: {
    signin: "Log in", signup: "Sign up", back: "Back to log in", email: "Email address", password: "New password", confirmation: "Confirm password", submit: "Continue", busy: "Working…", resend: "Resend link", titleRequest: "Forgot password", textRequest: "Enter the email address linked to your account. If it is recognized, you will receive recovery instructions.", titleReset: "Choose a new password", textReset: "Choose a password that meets Skkup’s security requirements.", titleVerify: "Verify your email address", textVerify: "The verification link confirms your email address and can only be used once.", textVerifyNoToken: "Open the link received by email. If you are signed in, you can request a new one.", rules: "At least 12 characters, one uppercase letter, one lowercase letter, one number and one symbol.", genericRequest: "If an account matches this address, the request will be processed.", requestSuccess: "Email address verified.", resetSuccess: "Your password was changed. Previous sessions have been revoked.", resendSuccess: "Your request was received. A new link will follow if the sending service is available.", invalidLink: "This link is invalid or has expired. Request a new link.", mismatch: "Passwords do not match.", passwordInvalid: "The password does not meet all the displayed requirements.", genericFailure: "The action could not be completed right now. Please try again later.", requiredToken: "This link is incomplete. Open the full link received by email.",
  },
} as const;

function motDePasseValide(value: string) {
  return value.length >= 12 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

export function ParcoursEmailPublic({ mode }: { mode: ModeParcoursEmail }) {
  const { langue } = useLanguage();
  const t = textes[langue];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [verificationComplete, setVerificationComplete] = useState(false);
  const jetonLu = useRef<string | null>(null);
  const verificationLancee = useRef(false);

  useEffect(() => {
    if (mode !== "verification" && mode !== "reinitialisation") return;
    const value = jetonLu.current ?? (jetonLu.current = consommerJetonEmail());
    setToken(value);
    if (!value) {
      setMessage(t.requiredToken);
      setError(true);
      return;
    }
    if (mode === "verification" && !verificationLancee.current) {
      verificationLancee.current = true;
      setBusy(true);
      void confirmerAdresseEmail(value)
        .then(() => { setMessage(t.requestSuccess); setVerificationComplete(true); })
        .catch(() => { setMessage(t.invalidLink); setError(true); })
        .finally(() => setBusy(false));
    }
  }, [mode, t.invalidLink, t.requestSuccess, t.requiredToken]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      if (mode === "demande-reinitialisation") {
        await demanderReinitialisationMotDePasse(email);
        setMessage(t.genericRequest);
      } else {
        if (!token) throw new Error(t.requiredToken);
        if (!motDePasseValide(password)) throw new Error(t.passwordInvalid);
        if (password !== confirmation) throw new Error(t.mismatch);
        await confirmerReinitialisationMotDePasse({ token, nouveauMotDePasse: password });
        setPassword("");
        setConfirmation("");
        setMessage(t.resetSuccess);
        setVerificationComplete(true);
      }
    } catch (exception) {
      setMessage(exception instanceof ErreurApi
        ? (exception.statut === 400 ? t.invalidLink : t.genericFailure)
        : exception instanceof Error ? exception.message : t.genericFailure);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      await renvoyerVerificationEmail();
      setMessage(t.resendSuccess);
    } catch {
      setMessage(t.genericFailure);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "demande-reinitialisation" ? t.titleRequest : mode === "reinitialisation" ? t.titleReset : t.titleVerify;
  const description = mode === "demande-reinitialisation" ? t.textRequest : mode === "reinitialisation" ? t.textReset : t.textVerify;

  return (
    <main className="skuup-vitrine flex min-h-svh flex-col">
      <EnteteVitrine actionHref="/inscription" actionLabel={t.signup} />
      <section className="skuup-mail-page flex flex-1 items-center justify-center px-6 py-10">
        <CarteGlow className="skuup-auth-card w-full max-w-xl">
          <h1 className="text-3xl font-extrabold text-foreground">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-foreground-muted">{description}</p>
          {mode === "verification" ? (
            <div className="mt-6 grid gap-4">
              {message && <p role={error ? "alert" : "status"} aria-live="polite">{message}</p>}
              {!token && <p className="text-sm text-foreground-muted">{t.textVerifyNoToken}</p>}
              {(!token || (error && !verificationComplete)) && <BoutonCTA type="button" className="w-full" disabled={busy} onClick={() => void resendVerification()}>{busy ? t.busy : t.resend}</BoutonCTA>}
              {verificationComplete && <Link href="/connexion" className="text-center text-sm font-semibold text-accent-cta hover:underline">{t.back}</Link>}
            </div>
          ) : (
            <form className="mt-6 flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
              {mode === "demande-reinitialisation" ? (
                <div className="flex flex-col gap-2">
                  <label className="block text-sm font-medium text-foreground-muted" htmlFor="reset-email">{t.email}</label>
                  <input id="reset-email" className="w-full rounded-2xl border border-accent-violet-light/40 bg-background px-4 py-3 text-foreground placeholder:text-foreground-muted/60 outline-none transition focus:border-accent-violet-light focus:shadow-glow" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    <label className="block text-sm font-medium text-foreground-muted" htmlFor="new-password">{t.password}</label>
                    <input id="new-password" className="w-full rounded-2xl border border-accent-violet-light/40 bg-background px-4 py-3 text-foreground placeholder:text-foreground-muted/60 outline-none transition focus:border-accent-violet-light focus:shadow-glow" type="password" autoComplete="new-password" minLength={12} required disabled={!token || verificationComplete} value={password} onChange={(event) => setPassword(event.target.value)} aria-describedby="new-password-rules" />
                    <small id="new-password-rules" className="text-xs leading-5 text-foreground-muted">{t.rules}</small>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="block text-sm font-medium text-foreground-muted" htmlFor="confirm-password">{t.confirmation}</label>
                    <input id="confirm-password" className="w-full rounded-2xl border border-accent-violet-light/40 bg-background px-4 py-3 text-foreground placeholder:text-foreground-muted/60 outline-none transition focus:border-accent-violet-light focus:shadow-glow" type="password" autoComplete="new-password" minLength={12} required disabled={!token || verificationComplete} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                  </div>
                </>
              )}
              {message && <p role={error ? "alert" : "status"} aria-live="polite">{message}</p>}
              {!verificationComplete && <BoutonCTA type="submit" className="mt-1 w-full" disabled={busy || (mode === "reinitialisation" && !token)}>{busy ? t.busy : t.submit}</BoutonCTA>}
              <Link href="/connexion" className="text-center text-sm font-semibold text-accent-cta hover:underline">{t.back}</Link>
            </form>
          )}
        </CarteGlow>
      </section>
    </main>
  );
}
