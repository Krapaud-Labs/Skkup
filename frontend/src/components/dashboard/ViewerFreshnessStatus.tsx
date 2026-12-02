export function ViewerFreshnessStatus({ fresh, english = false }: { fresh: boolean | null; english?: boolean }) {
  if (fresh === null) return null;
  return <p className={`skuup-viewer-freshness-status${fresh ? " is-fresh" : " is-stale"}`} role="status" aria-live="polite">
    <span aria-hidden="true" />{fresh ? (english ? "Up to date" : "À jour") : (english ? "Connection interrupted" : "Vérification interrompue")}
  </p>;
}
