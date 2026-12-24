/** Ajoute des mois calendaires en UTC, en bornant au dernier jour du mois cible. */
export function ajouterMoisCalendairesUTC(date: Date, mois: number): Date {
  const resultat = new Date(date);
  const jour = resultat.getUTCDate();
  resultat.setUTCDate(1);
  resultat.setUTCMonth(resultat.getUTCMonth() + mois);
  const dernierJour = new Date(
    Date.UTC(
      resultat.getUTCFullYear(),
      resultat.getUTCMonth() + 1,
      0,
      resultat.getUTCHours(),
      resultat.getUTCMinutes(),
      resultat.getUTCSeconds(),
      resultat.getUTCMilliseconds(),
    ),
  ).getUTCDate();
  resultat.setUTCDate(Math.min(jour, dernierJour));
  return resultat;
}
