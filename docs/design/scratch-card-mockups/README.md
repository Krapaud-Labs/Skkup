---
last_updated: 2026-11-30
---

# Assets autorisés des cartes à gratter

Le produit utilise uniquement les deux images de ticket déjà livrées. Elles
servent à l’inventaire Home et au modal interactif de grattage. Le code ne crée
pas de variante d’illustration par palier et n’utilise pas de masque PNG dédié.

| Palier | Asset | Fichier |
| --- | --- | --- |
| 3–13 jours | Classic | `frontend/public/assets/dashboard/rewards/scratch-ticket-classic.png` |
| 14 jours et plus | Premium | `frontend/public/assets/dashboard/rewards/scratch-ticket-premium.png` |

`frontend/src/lib/scratch-card-reward.ts` associe le palier au PNG Classic ou
Premium. La feuille argentée du modal utilise une zone géométrique commune:
`left: 11%`, `top: 48%`, `width: 78%`, `height: 28%`. Le canvas calcule le
pourcentage gratté dans cette zone et conserve la validation du gain par l’API.
Home montre au plus les trois premières cartes disponibles, dans l’ordre
retourné par l’inventaire; chaque vignette utilise l’asset de son palier. Le CTA
garde l’action réelle de grattage.
