"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { BoutonCTA } from "@/components/ui/BoutonCTA";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { PopupAuth } from "@/components/auth/PopupAuth";
import {
  confirmerAdresseEmail,
  confirmerChangementEmail,
  confirmerReinitialisationMotDePasse,
  demanderReinitialisationMotDePasse,
  renvoyerVerificationEmail,
} from "@/lib/auth";
import { ErreurApi } from "@/lib/api";
import { consommerJetonEmail } from "@/components/auth/email-token-bootstrap";

type ModeParcours = "mot-de-passe-oublie" | "reinitialiser-mot-de-passe" | "verifier-email" | "confirmer-changement-email";

const textes = {
  fr: {
    signin: "Se connecter", signup: "S’inscrire", returnSignin: "Retour à la connexion", email: "Adresse e-mail", password: "Nouveau mot de passe", confirmation: "Confirmer le mot de passe", submit: "Continuer", busy: "En cours…", retry: "Renvoyer le lien", titleForgot: "Mot de passe oublié", textForgot: "Saisis l’adresse e-mail associée à ton compte. Si elle est reconnue, tu recevras les instructions de récupération.", titleReset: "Choisir un nouveau mot de passe", textReset: "Choisis un mot de passe conforme aux règles de sécurité de Skkup.", titleVerify: "Vérifier l’adresse e-mail", textVerify: "Ouvre le lien de vérification reçu pour confirmer ton adresse e-mail.", textVerifyReady: "Ouvre le lien reçu par e-mail ou demande un nouvel envoi depuis ta session connectée.", verifyAccepted: "La demande a été acceptée par le service d’envoi. Consulte ta boîte de réception et tes courriers indésirables.", verifyUnavailable: "Le lien n’a pas pu être envoyé pour le moment. Réessaie depuis cette fenêtre.", verifyResendAccepted: "Le service d’envoi a accepté la demande. La remise du message peut prendre quelques instants.", verifyResendUnavailable: "Le service d’envoi n’a pas accepté la demande. Réessaie plus tard.", titleEmailChange: "Confirmer le nouvel e-mail", textEmailChange: "Le lien permet de confirmer la nouvelle adresse e-mail associée à ton compte.", emailChangeDone: "La nouvelle adresse e-mail a été confirmée.", emailCollision: "Cette adresse est déjà utilisée. Retourne dans Mon compte et choisis une autre adresse.", backToAccount: "Retourner à Mon compte", genericReset: "Si un compte correspond à cette adresse, la demande sera traitée.", genericVerify: "La demande a été prise en compte. Si le service d’envoi est disponible, un nouveau lien suivra.", resetDone: "Le mot de passe a été modifié. Les sessions précédentes ont été révoquées.", verifyDone: "Adresse e-mail vérifiée.", invalidLink: "Le lien est invalide ou a expiré. Demande un nouveau lien.", mismatch: "Les mots de passe ne correspondent pas.", passwordRules: "12 caractères minimum, une majuscule, une minuscule, un chiffre et un symbole.", genericFailure: "L’action n’a pas pu aboutir pour le moment. Réessaie plus tard.", popupOk: "Compris", back: "Retour", close: "Fermer", passwordInvalid: "Le mot de passe ne respecte pas toutes les règles affichées.", resetSentTitle: "Demande prise en compte", successTitle: "Confirmation", errorTitle: "Action impossible", createAccount: "Créer un compte", verifyResend: "Demande de nouvel envoi prise en compte.",
  },
  en: {
    signin: "Log in", signup: "Sign up", returnSignin: "Back to log in", email: "Email address", password: "New password", confirmation: "Confirm password", submit: "Continue", busy: "Working…", retry: "Resend link", titleForgot: "Forgot password", textForgot: "Enter the email address linked to your account. If it is recognized, you will receive recovery instructions.", titleReset: "Choose a new password", textReset: "Choose a password that meets Skkup’s security requirements.", titleVerify: "Verify your email address", textVerify: "Open the verification link to confirm your email address.", textVerifyReady: "Open the link received by email or request a new one from your signed-in session.", verifyAccepted: "The sending service accepted the request. Check your inbox and spam folder.", verifyUnavailable: "The link could not be sent right now. Try again from this window.", verifyResendAccepted: "The sending service accepted the request. Delivery may take a few moments.", verifyResendUnavailable: "The sending service did not accept the request. Try again later.", titleEmailChange: "Confirm your new email", textEmailChange: "This link confirms the new email address for your account.", emailChangeDone: "Your new email address has been confirmed.", emailCollision: "This email address is already in use. Return to My account and choose another address.", backToAccount: "Return to My account", genericReset: "If an account matches this address, the request will be processed.", genericVerify: "Your request was received. A new link will follow if the sending service is available.", resetDone: "Your password was changed. Previous sessions have been revoked.", verifyDone: "Email address verified.", invalidLink: "This link is invalid or has expired. Request a new link.", mismatch: "Passwords do not match.", passwordRules: "At least 12 characters, one uppercase letter, one lowercase letter, one number and one symbol.", genericFailure: "The action could not be completed right now. Please try again later.", popupOk: "Got it", back: "Back", close: "Close", passwordInvalid: "The password does not meet all the displayed requirements.", resetSentTitle: "Request received", successTitle: "Confirmation", errorTitle: "Unable to complete action", createAccount: "Create an account", verifyResend: "Your resend request was received.",
  },
} as const;

const inputClass = "w-full rounded-2xl border border-accent-violet-light/40 bg-background px-4 py-3 text-foreground placeholder:text-foreground-muted/60 outline-none transition focus:border-accent-violet-light focus:shadow-glow";
const labelClass = "block text-sm font-medium text-foreground-muted";

function contraintesMotDePasse(value: string) {
  return value.length >= 12 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

export function ParcoursEmailPublic({ mode, presentation = "page", onReturnToLogin, initialEmailSent, onEmailSentChange, initialToken, onResetComplete }: { mode: ModeParcours; presentation?: "page" | "dialog"; onReturnToLogin?: () => void; initialEmailSent?: boolean; onEmailSentChange?: (emailSent: boolean) => void; initialToken?: string; onResetComplete?: () => void }) {
  const { langue } = useLanguage();
  const t = textes[langue];
  const routeur = useRouter();
  const [boutonSoumis, setBoutonSoumis] = useState<HTMLElement | null>(null);
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [token, setToken] = useState("");
  const [pret, setPret] = useState(mode !== "reinitialiser-mot-de-passe" && mode !== "verifier-email" && mode !== "confirmer-changement-email");
  const [enCours, setEnCours] = useState(false);
  const [emailSent, setEmailSent] = useState<boolean | null>(initialEmailSent ?? null);
  const [popup, setPopup] = useState<{ titre: string; message: string; erreur: boolean; action?: () => void; boutonSecondaire?: string; actionSecondaire?: () => void } | null>(null);

  useEffect(() => {
    if (mode !== "reinitialiser-mot-de-passe" && mode !== "verifier-email" && mode !== "confirmer-changement-email") return;
    const valeur = mode === "reinitialiser-mot-de-passe" && initialToken !== undefined
      ? initialToken
      : consommerJetonEmail();
    queueMicrotask(() => {
      setToken(valeur);
      setPret(true);
    });
    if (mode === "verifier-email" && valeur) {
      void confirmerAdresseEmail(valeur).then(() => {
        setPopup({ titre: t.successTitle, message: t.verifyDone, erreur: false, action: () => routeur.push("/connexion") });
      }).catch(() => {
        setPopup({ titre: t.errorTitle, message: t.invalidLink, erreur: true });
      });
    } else if (mode === "confirmer-changement-email" && valeur) {
      void confirmerChangementEmail(valeur).then(() => {
        setPopup({ titre: t.successTitle, message: t.emailChangeDone, erreur: false });
      }).catch((exception: unknown) => {
        const status = exception instanceof ErreurApi ? exception.statut : 0;
        if (status === 409) {
          setPopup({
            titre: t.errorTitle,
            message: t.emailCollision,
            erreur: true,
            boutonSecondaire: t.backToAccount,
            actionSecondaire: () => routeur.push("/dashboard/compte"),
          });
          return;
        }
        const message = status === 400 || status === 404 ? t.invalidLink : t.genericFailure;
        setPopup({ titre: t.errorTitle, message, erreur: true });
      });
    } else if (mode === "reinitialiser-mot-de-passe" && !valeur) {
      queueMicrotask(() => setPopup({ titre: t.errorTitle, message: t.invalidLink, erreur: true }));
    } else if (mode === "confirmer-changement-email" && !valeur) {
      queueMicrotask(() => setPopup({ titre: t.errorTitle, message: t.invalidLink, erreur: true }));
    }
    // Le jeton n'est jamais conservé dans la barre d'adresse après lecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const submitter = (evenement.nativeEvent as SubmitEvent).submitter;
    setBoutonSoumis(submitter instanceof HTMLElement ? submitter : null);
    if (mode === "reinitialiser-mot-de-passe") {
      if (!token) {
        setPopup({ titre: t.errorTitle, message: t.invalidLink, erreur: true });
        return;
      }
      if (!contraintesMotDePasse(motDePasse)) {
        setPopup({ titre: t.errorTitle, message: t.passwordInvalid, erreur: true });
        return;
      }
      if (motDePasse !== confirmation) {
        setPopup({ titre: t.errorTitle, message: t.mismatch, erreur: true });
        return;
      }
    }

    setEnCours(true);
    try {
      if (mode === "mot-de-passe-oublie") {
        await demanderReinitialisationMotDePasse(email);
        setPopup({ titre: t.resetSentTitle, message: t.genericReset, erreur: false });
      } else if (mode === "reinitialiser-mot-de-passe") {
        await confirmerReinitialisationMotDePasse({ token, nouveauMotDePasse: motDePasse });
        setPopup({ titre: t.successTitle, message: t.resetDone, erreur: false, action: () => { onResetComplete?.(); routeur.push("/connexion"); } });
      }
    } catch (exception) {
      const failure = t.genericFailure;
      const apiStatus = exception instanceof ErreurApi ? exception.statut : 0;
      const messageErreur = mode === "reinitialiser-mot-de-passe" && (apiStatus === 400 || apiStatus === 404)
        ? t.invalidLink
        : failure;
      setPopup({ titre: t.errorTitle, message: messageErreur, erreur: true, action: mode === "reinitialiser-mot-de-passe" && (apiStatus === 400 || apiStatus === 404) ? onResetComplete : undefined });
    } finally {
      setEnCours(false);
    }
  }

  async function renvoyer() {
    setEnCours(true);
    try {
      const resultat = await renvoyerVerificationEmail();
      setEmailSent(resultat.emailSent);
      onEmailSentChange?.(resultat.emailSent);
    } catch {
      setEmailSent(false);
      onEmailSentChange?.(false);
    } finally {
      setEnCours(false);
    }
  }

  const titre = mode === "mot-de-passe-oublie" ? t.titleForgot : mode === "reinitialiser-mot-de-passe" ? t.titleReset : mode === "verifier-email" ? t.titleVerify : t.titleEmailChange;
  const description = mode === "mot-de-passe-oublie" ? t.textForgot : mode === "reinitialiser-mot-de-passe" ? t.textReset : mode === "verifier-email" ? t.textVerify : t.textEmailChange;
  const ConteneurParcours = presentation === "page" ? "main" : "div";
  const resetDansDialogue = presentation === "dialog" && (mode === "mot-de-passe-oublie" || mode === "reinitialiser-mot-de-passe");
  const EnveloppeParcours = resetDansDialogue ? "div" : CarteGlow;
  const classeEnveloppeParcours = resetDansDialogue ? "skuup-reset-dialog-content" : "skuup-auth-card";
  const classeConteneurParcours = resetDansDialogue ? "skuup-vitrine--dialog-reset" : "";

  return (
    <ConteneurParcours className={`skuup-vitrine ${classeConteneurParcours} flex flex-col ${presentation === "page" ? "min-h-svh" : "min-h-0"}`}>
      {presentation === "page" && <EnteteVitrine actionHref="/connexion" actionLabel={t.signin} />}
      <section className={`skuup-mail-page flex ${resetDansDialogue ? "skuup-mail-page--dialog-reset" : ""} ${presentation === "page" ? "flex-1" : "min-h-0"} items-center`}>
        <EnveloppeParcours className={classeEnveloppeParcours}>
          <h1 className="text-3xl font-extrabold text-foreground">{titre}</h1>
          <p className="mt-2 text-sm leading-6 text-foreground-muted">{description}</p>

          {mode === "verifier-email" ? (
            <div className="mt-6 grid gap-4">
              {!token && <p role="status" className="text-sm text-foreground-muted">{emailSent === true ? t.verifyAccepted : emailSent === false ? t.verifyUnavailable : t.textVerifyReady}</p>}
              {!token && <BoutonCTA type="button" className="w-full" disabled={!pret || enCours} onClick={() => void renvoyer()}>{enCours ? t.busy : t.retry}</BoutonCTA>}
              <Link href="/connexion" onClick={onReturnToLogin ? (event) => { event.preventDefault(); onReturnToLogin(); } : undefined} className="text-center text-sm font-semibold text-accent-cta hover:underline">{t.returnSignin}</Link>
            </div>
          ) : mode === "confirmer-changement-email" ? (
            <div className="mt-6 grid gap-4">
              <Link href="/connexion" className="text-center text-sm font-semibold text-accent-cta hover:underline">{t.returnSignin}</Link>
            </div>
          ) : (
            <form className="mt-6 flex flex-col gap-5" onSubmit={(event) => void soumettre(event)}>
              {mode === "mot-de-passe-oublie" && <div className="flex flex-col gap-2"><label className={labelClass} htmlFor="email">{t.email}</label><input id="email" className={inputClass} type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></div>}
              {mode === "reinitialiser-mot-de-passe" && <>
                <div className="flex flex-col gap-2"><label className={labelClass} htmlFor="new-password">{t.password}</label><input id="new-password" className={inputClass} type="password" autoComplete="new-password" minLength={12} required value={motDePasse} onChange={(event) => setMotDePasse(event.target.value)} aria-describedby="new-password-rules" /><small id="new-password-rules" className="text-xs leading-5 text-foreground-muted">{t.passwordRules}</small></div>
                <div className="flex flex-col gap-2"><label className={labelClass} htmlFor="confirm-password">{t.confirmation}</label><input id="confirm-password" className={inputClass} type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
              </>}
              <BoutonCTA type="submit" className="mt-1 w-full" disabled={enCours || (mode === "reinitialiser-mot-de-passe" && !token)}>{enCours ? t.busy : t.submit}</BoutonCTA>
              <Link href="/connexion" onClick={onReturnToLogin ? (event) => { event.preventDefault(); onReturnToLogin(); } : undefined} className="text-center text-sm font-semibold text-accent-cta hover:underline">{mode === "mot-de-passe-oublie" ? t.returnSignin : t.back}</Link>
            </form>
          )}
        </EnveloppeParcours>
      </section>
      {popup && <PopupAuth titre={popup.titre} message={popup.message} type={popup.erreur ? "error" : "success"} bouton={t.popupOk} returnFocusTarget={boutonSoumis} onFermer={() => { const action = popup.action; setPopup(null); action?.(); }} boutonSecondaire={popup.boutonSecondaire} onActionSecondaire={popup.actionSecondaire ? () => { const action = popup.actionSecondaire; setPopup(null); action?.(); } : undefined} />}
    </ConteneurParcours>
  );
}
