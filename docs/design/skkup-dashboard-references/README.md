---
last_updated: 2026-10-29
owner: Mickael MUR
---

# Références visuelles des dashboards Skkup

Ce dossier regroupe les maquettes servant de référence pour la refonte des
parcours viewer et administrateur.

## Maquettes principales

- `dashboard-viewer-principal.png` : vue d’ensemble viewer, visionnage,
  points, série, cartes à gratter, tirages, historique et extension.
- `dashboard-admin-principal.png` : vue d’ensemble admin, tirages, lots,
  annonces, contenus, signalements et journal d’audit.

## Écrans secondaires

- `ecrans-secondaires-viewer.png` : catalogue de streams, tirages,
  récompenses et historique.
- `ecrans-secondaires-admin.png` : pilotage d’un tirage, gestion des lots,
  annonces/contenus, signalements et utilisateurs.

Les planches précédentes sont des vues de synthèse. Les références plein
écran détaillées sont désormais disponibles pour contrôler le niveau de
densité attendu :

- `viewer-streams-detaille.png` : parcours viewer complet du catalogue de
  streams.
- `viewer-tirages-detaille.png` : parcours viewer complet des tirages et de
  la participation.
- `viewer-recompenses-detaille.png` : parcours viewer complet des cartes à
  gratter et gains.
- `viewer-historique-detaille.png` : archive de l’ancien parcours viewer de
  l’historique complet des points et du visionnage. Ce parcours n’est plus
  disponible dans le produit; `/dashboard/historique` redirige vers l’activité
  récente de `/dashboard`.
- `viewer-extension-detaille.png` : parcours viewer complet d’installation,
  d’association et de gestion des appareils connectés.
- `admin-tirage-detaille.png` : parcours admin complet de pilotage d’un
  tirage.
- `admin-lots-detaille.png` : parcours admin complet de gestion des lots et
  du stock.
- `admin-annonces-contenus-detaille.png` : parcours admin complet d’édition,
  publication et archivage.
- `admin-signalements-utilisateurs-detaille.png` : parcours admin complet de
  modération, utilisateurs et audit.

Ces images sont des références de conception. Les données affichées dans le
produit doivent provenir des contrats backend et afficher un état vide,
chargement ou erreur lorsqu’elles ne sont pas disponibles.


## Maquettes Viewer approuvées le 20 novembre 2026

- [Récompenses](viewer-2026-11-20/recompenses.png)
- [Boutique](viewer-2026-11-20/boutique.png)
- [Tirages](viewer-2026-11-20/tirages.png)
- [Règlement](viewer-2026-11-20/reglement.png)
- [Extension](viewer-2026-11-20/extension.png)
- [Mon compte](viewer-2026-11-20/mon-compte.png)

La validation porte sur le design des six pages. Pour l’intégration, le code d’association se génère sur le site et se saisit dans l’extension. Les statuts des tirages suivent les dates réelles, et le règlement reprend les douze articles du dépôt.


## Maquettes Admin et accueils approuvés le 20 novembre 2026

- [Accueil Viewer](viewer-2026-11-20/accueil.png)
- [Accueil Admin avec la modale Nouvelle annonce](admin-2026-11-20/accueil.png)
- [Tirages Admin](admin-2026-11-20/tirages.png)
- [Boutique Admin](admin-2026-11-20/boutique.png)
- [Annonces Admin](admin-2026-11-20/annonces.png)
- [Signalements Admin](admin-2026-11-20/signalements.png)
- [Utilisateurs Admin](admin-2026-11-20/utilisateurs.png)

Les données montrées sont fictives. Pour l’intégration, Utilisateurs reprend uniquement les rôles existants et affiche l’action adaptée à l’état du compte. Signalements présente les alertes de fraude prises en charge par le produit.

## Maquettes des modales

- [Viewer · Gratter une carte](modales/viewer-grattage.png)
- [Viewer · Confirmer un échange](modales/viewer-confirmer-echange.png)
- [Admin · Nouvelle annonce](modales/admin-nouvelle-annonce.png)
- [Admin · Modifier un article](modales/admin-modifier-article.png)
- [Admin · Importer des codes](modales/admin-importer-codes.png)
- [Admin · Détail du signalement](modales/admin-detail-signalement.png)

La modale Signalements illustre une alerte technique. Le contenu fictif en arrière-plan ne décrit pas le périmètre fonctionnel.
