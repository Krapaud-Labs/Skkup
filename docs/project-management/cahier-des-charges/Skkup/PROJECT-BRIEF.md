# Cahier des charges Skkup

## Statut

status: accepted
source: project_owner_chat (local attachment path and identifier omitted)
version: 1

## Vision

Skkup est une plateforme gratuite qui récompense l'activité de visionnage de streams par des points et des tickets de participation à des tirages au sort proposant des lots réels. Les points n'ont aucune valeur monétaire et la participation est gratuite sans obligation d'achat.

## Périmètre accepté

- Site public responsive, dashboard viewer séparé et dashboard administrateur.
- Inscription, connexion, déconnexion, points, streak, tickets, tirages et historique.
- Extension Chrome pour mesurer l'activité de visionnage authentifiée.
- Back-office pour les lots, annonces, tirages, contenus éditoriaux et signalements.
- Règlement, CGU, confidentialité, mentions légales et informations de transparence.
- Déploiement sur la branche `dev`, sans push direct sur `dev` ou `main`.

## Décisions de cadrage

- Territoire cible : France.
- Âge minimum de référence : 18 ans, sous validation juridique formelle.
- Tirage organisé manuellement par l'administrateur depuis le dashboard.
- Support par email, notification sous 7 jours, réponse sous 14 jours et pseudo anonymisé.
- Aucun retrait d'argent et aucune valeur monétaire des points.
- La source de vérité des points et de la durée validée est le backend.

## Baseline métier

Le streak utilise les paliers 1, 3, 7, 14 et 30 jours. Les bonus sont attribués une seule fois à chaque palier, un jour manqué remet le compteur à zéro et les récompenses déjà obtenues restent acquises.

Amendement du 2026-12-26, ADR-027 : cette baseline est remplacée pour les
récompenses de check-in. Chaque check-in quotidien attribue une carte à gratter
Classic au lieu de 5 points. Le jalon de série au 30e jour est remplacé par le
dernier jour du mois, après une connexion quotidienne continue chaque jour du
mois; il ajoute deux cartes Classic et deux Premium en plus de la carte
quotidienne. Les paliers 3, 7 et 14 restent ceux détaillés dans
[`docs/01-features.md`](../../../01-features.md). Le fuseau IANA du navigateur
est fixé au premier check-in sur le compte. Les tickets à gratter restent
distincts des tickets de loterie. Le document de référence actuel est
[`ADR-027`](../../../delivery/decision-log.md#adr-027-2026-12-26-remplacement-du-bonus-quotidien-et-palier-mensuel-du-streak).

## Suivi

Le choix initial de Trello est remplacé le 2026-10-18 par décision explicite du responsable : GitHub Projects est le suivi courant, Trello est désactivé. Le projet GitHub `Krapaud-Labs/Skkup`, Project `Skkup` (#1), est documenté dans `docs/project-management/github-project.md`. Les livraisons restent faites par branche dédiée puis Pull Request finale vers `dev` après validation complète. Cette modification porte uniquement sur l'outil de suivi, pas sur le périmètre produit accepté.
