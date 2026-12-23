export type FaqQuestion = readonly [question: string, answer: string];

export const faqParDefaut = {
  fr: [
    ["Qu’est-ce que Skkup ?", "Skkup permet de suivre tes visionnages éligibles avec l’extension et d’utiliser les points obtenus pour les cartes et participations, selon le règlement."],
    ["Comment sont validés les points ?", "L’extension Skkup valide le temps de visionnage actif sur Twitch et Kick lorsque les conditions du règlement sont réunies. Les points crédités figurent dans l’historique de ton compte."],
    ["Pourquoi les visionnages sur YouTube ne rapportent-ils pas de points ?", "Les règles applicables aux services API YouTube interdisent d’offrir une récompense en échange du visionnage. Skkup suspend donc les points pour les visionnages sur cette plateforme afin de respecter ces règles. Les points restent disponibles sur Twitch et Kick, selon le règlement."],
    ["Comment associer l’extension à mon compte ?", "Ouvre la page Extension depuis ton tableau de bord, génère un code d’association, puis saisis-le dans l’extension Chrome. Le code est temporaire et associe ton navigateur à ton compte."],
    ["Où retrouver mes points et mon activité ?", "Ton tableau de bord affiche ton solde et l’historique des opérations créditées. Une session n’apparaît comme validée qu’après son traitement selon les règles Skkup."],
    ["Dois-je acheter quelque chose ?", "Non. La participation est gratuite et aucun achat n’est nécessaire pour utiliser le service."],
    ["Où voir les lots et les tirages ?", "Les lots, tirages et résultats publiés se consultent dans les espaces dédiés de Skkup."],
  ],
  en: [
    ["What is Skkup?", "Skkup tracks eligible viewing through its extension and lets you use the points earned for scratch cards and draw entries, according to the rules."],
    ["How are points validated?", "The Skkup extension validates active viewing time on Twitch and Kick when the rules’ conditions are met. Credited points appear in your account history."],
    ["Why don’t YouTube views earn points?", "The rules for YouTube API Services prohibit offering a reward in exchange for viewing. Skkup therefore suspends points for viewing on that platform to comply with those rules. Points remain available on Twitch and Kick under Skkup’s rules."],
    ["How do I pair the extension with my account?", "Open the Extension page from your dashboard, generate a pairing code, then enter it in the Chrome extension. The temporary code pairs your browser with your account."],
    ["Where can I find my points and activity?", "Your dashboard shows your balance and the history of credited transactions. A viewing session appears as validated only after it has been processed under Skkup’s rules."],
    ["Do I need to buy anything?", "No. Participation is free and no purchase is required to use the service."],
    ["Where can I see prizes and draws?", "Prizes, draws and published results are available in Skkup’s dedicated sections."],
  ],
} satisfies Record<"fr" | "en", readonly FaqQuestion[]>;

export function fusionnerFaq(langue: "fr" | "en", managed: readonly FaqQuestion[]): FaqQuestion[] {
  const normaliser = (question: string) => question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase(langue).replace(/[^a-z0-9]+/g, " ").trim();
  const presentes = new Set(managed.map(([question]) => normaliser(question)));
  return [...managed, ...faqParDefaut[langue].filter(([question]) => !presentes.has(normaliser(question)))];
}
