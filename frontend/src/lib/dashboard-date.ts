export function formaterDateRelativeActivite(value: string, langue: "fr" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const maintenant = new Date();
  const jourDate = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const jourActuel = Date.UTC(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate(),
  );
  const ecart = Math.round((jourActuel - jourDate) / 86_400_000);

  if (ecart === 0) return langue === "en" ? "Today" : "Aujourd’hui";
  if (ecart === 1) return langue === "en" ? "Yesterday" : "Hier";
  if (ecart > 1) {
    return langue === "en" ? `${ecart} days ago` : `Il y a ${ecart} jours`;
  }
  if (ecart === -1) return langue === "en" ? "Tomorrow" : "Demain";
  const jours = Math.abs(ecart);
  return langue === "en" ? `In ${jours} days` : `Dans ${jours} jours`;
}

export function formaterDateRelativeAvecHeure(value: string, langue: "fr" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const jour = formaterDateRelativeActivite(value, langue);
  const heure = date.toLocaleTimeString(langue === "en" ? "en-GB" : "fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${jour}, ${heure}`;
}
