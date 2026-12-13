# Infra

Ce dossier accueille les fichiers d'infrastructure complémentaires qui ne
vivent pas à la racine. La topologie Docker opérationnelle est actuellement
définie par :

- `docker-compose.yml` pour les services communs ;
- `docker-compose.override.yml` pour le développement local ;
- `docker-compose.prod.yml` pour Traefik, TLS et le routage de production ;
- `docker-compose.dokploy.yml` pour un VPS piloté par Dokploy, sans second
  reverse proxy ;
- `frontend/Dockerfile`, `backend/Dockerfile` et
  `backend/Dockerfile.worker` pour les images applicatives.

Voir `docs/08-docker-infra.md` pour le détail de la topologie et des variables
d'environnement.

Avant toute fusion vers `dev`, vérifier si Dokploy associe cette branche à un
déploiement automatique de production. Une observation du 2026-12-13 a relevé
`dev` avec `Autodeploy / On Push` et un build du frontend de production juste
après une fusion; le lien est fortement probable, mais le webhook et le SHA
construit restent à confirmer. Les observations et la limite sont détaillées
dans `docs/08-docker-infra.md` et le journal qualité.
