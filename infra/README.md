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
après une fusion. La vérification SSH a ensuite montré le checkout Dokploy au
SHA exact du merge; aucun journal webhook ni label de révision de l’image ne
prouve séparément l’événement ou le commit compilé. Le lien avec l’autodéploiement
est donc très probable. Les observations et leurs limites sont détaillées dans
`docs/08-docker-infra.md` et le journal qualité.

Les archives système révèlent des pointes CPU ponctuelles accompagnées de
swap, sans métriques historiques par processus. Elles ne permettent donc pas
d’attribuer les pointes à un conteneur précis.
