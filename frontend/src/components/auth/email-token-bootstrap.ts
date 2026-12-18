export const EMAIL_TOKEN_BOOTSTRAP = `(() => {
  const path = window.location.pathname;
  if (path !== "/verifier-email" && path !== "/reinitialiser-mot-de-passe" && path !== "/confirmer-changement-email" && path !== "/connexion") return;
  const fragment = window.location.hash;
  if (!fragment) return;
  const raw = fragment.slice(1);
  const token = new URLSearchParams(raw).get("token") || raw;
  if (token) window.__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = token;
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
})();`;

export function consommerJetonEmail(): string {
  const target = window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string };
  const token = target.__SKKUP_EMAIL_LIFECYCLE_TOKEN__ ?? "";
  delete target.__SKKUP_EMAIL_LIFECYCLE_TOKEN__;
  if (token) return token;

  const fragment = window.location.hash;
  if (!fragment) return "";
  const raw = fragment.slice(1);
  const fallbackToken = new URLSearchParams(raw).get("token") || raw;
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  return fallbackToken;
}
