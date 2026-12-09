Warning: truncated output (original token count: 38082)
Total output lines: 2044

# Frontend Skkup

Application web Next.js de Skkup. Elle fournit l'interface gamer
néon, l'authentification par cookie de session et le visionnage des chaînes
partenaires.

## Démarrage

```bash
npm install
npm run dev
```

L'application est accessible sur <http://localhost:3000>. La passe responsive
isolée peut utiliser <http://localhost:3100>. L'API backend doit être
disponible à l'adresse définie par `NEXT_PUBLIC_API_URL`, et l'origine exacte
utilisée doit figurer dans `CORS_ORIGINS`.

Le frontend utilise une pile de polices système afin que le build et le rendu
initial ne dépendent pas d'un téléchargement depuis Google Fonts.

## Référencement naturel

Les routes publiques déclarent leurs métadonnées et leur URL canonique. Les
routes privées (`/connexion`, `/inscription`, `/dashboard` et `/admin`) sont
marquées `noindex` et les mêmes zones sont exclues de `robots.txt`. Le sitemap
est généré par Next.js pour les routes publiques effectivement disponibles.
La page d'accueil expose uniquement les données structurées vérifiables
(`Organization` et `WebSite`) ; aucune note, promesse commerciale ou donnée
non prouvée n'est ajoutée.

La langue est actuellement choisie côté client entre FR et EN, avec le sélecteur
visible dans les en-têtes public et dashboard, sans variantes d'URL `/en` ni alternates `hreflang`. La métadonnée serveur et le sitemap sont
donc en français jusqu'à la mise en place d'une architecture URL localisée.
La validation Search Console, les métriques de performance réelles et la
soumission externe restent hors du contrôle du build.

## Design system

Les icônes d'interface sont servies au format PNG par le registre
`src/components/ui/SkkupIcon.tsx`; les 52 sources néon V1 sont dans
[`public/assets/dashboard/icons/`](public/assets/dashboard/icons/). L'unique
exception volontaire est la pièce `points.png`, conservée sans modification
dans [`public/assets/icons/ui/`](public/assets/icons/ui/). Les deux illustrations
Extension du lot propriétaire sont servies depuis
[`public/assets/dashboard/illustrations/`](public/assets/dashboard/illustrations/).
L'illustration de récompense qui figurait auparavant dans ce dossier a été
retirée du runtime le 2026-11-03; les vues récompenses utilisent le pictogramme
`scratchCard` et les visuels propres aux cartes.
Le pictogramme `draws` est partagé par les navigations Viewer et Admin. `points.png`
est la monnaie fournie avec son emblème S déjà intégré et reste inchangée. Le
pack V1 apporte 53 fichiers, dont `points.png`; les 52 autres sont copiés sans
retouche dans le dossier officiel des icônes dashboard. Les aliases du registre
réutilisent ces sources lorsqu'elles décrivent le même motif. Le bouton favoris de `/streams` conserve ses libellés accessibles et son état
`aria-pressed`; faute de motif cœur V1, il ne rend plus de PNG décoratif. La
série utilise `trendingUp`, et les accents décoratifs et la FAQ utilisent
`activity`. Les anciens PNG remplacés ont été supprimés; `points.png` est le
seul fichier qui reste dans `public/assets/icons/ui/`.
Les empreintes de cache sont transmises en paramètre `?v=` aux sources de
`next/image`; un fragment `#v=` est retiré du src HTML, car l’optimiseur le
encode dans le chemin local et ne peut alors plus ouvrir le PNG. Cela garde
l’optimisation et le rechargement des actifs versionnés.
Les chevrons, boutons fermer/ajouter, information, édition et avertissement
utilisent désormais leurs motifs V1 dédiés. Le S intégré à `points.png` est
préservé. Les liens Boutique Viewer et Admin utilisent `SkkupIcon name="shop"`,
servi depuis `public/assets/dashboard/icons/store-bag.png`.
Les KPI Viewer Série actuelle et Tickets de tirage affichent leurs pictogrammes
`trendingUp` et ticket à la hauteur de la pièce, en conservant le ratio des PNG et en
fournissant à Next Image leur largeur d’affichage pour éviter le suragrandissement
d’une variante optimisée trop petite. Les icônes restent centrées au-dessus de
leur libellé et valeur.
Sous 680 px, le KPI Tickets de tirage repasse lui aussi à une colonne avec une
icône de 1,8 rem, afin de préserver la largeur du libellé sur mobile.
La cloche de notification de la topbar Viewer s’affiche en 28 px dans sa zone
cliquable de 44 px.
La topbar des dashboards reste transparente pendant le défilement et utilise
un flou d’arrière-plan pour laisser apparaître le décor tout en masquant le
contenu qui passe dessous. Sur desktop, elle s’étend sur la colonne entière,
du bord de la navigation latérale jusqu’au bord droit.
Les titres des pages Viewer et Admin utilisent un panneau d’en-tête partagé;
aucun des deux blocs titre n’affiche le mark S et les KPI restent séparés.
Sur la page Admin Utilisateurs desktop, la composition laisse une marge resserrée
depuis la navigation latérale, sous la topbar et à droite, puis étend les panneaux
jusqu'au bas utile du viewport. Le tableau
remplit son panneau et garde les titres et données à gauche; la sélection utilise
uniquement le fond violet Skkup, sans trait rose sur les cellules sélectionnées;
le focus clavier conserve son contour visible propre et distinct.
Les petits écrans gardent leur mise en page et leurs règles de défilement dédiées.
Sur la page Admin Modération desktop, les KPI commencent près de la topbar et
la grille liste/détail occupe la hauteur restante, y compris lorsque le GET
renvoie zéro alerte. À partir de 1600 px, la règle de route cible directement
le contenu Admin afin de primer sur la grille desktop générale, puis répartit
la page en rangée KPI et workspace extensible. Les panneaux liste/détail gardent
la même hauteur et les données longues défilent à l'intérieur de leurs panneaux.
Le premier rendu rose/violet historique reste archivé dans
`../docs/archive/design/ui-icons-before-neutral-2026-11-09.tar.gz`. Le mapping,
la méthode déterministe de recoloration, la matrice des fonds observés et les
règles d'accessibilité sont documentés dans
`../docs/design/dashboard-icon-usage.md`.
Pour reproduire le rendu neutre du pack initial, extraire l’archive historique
des 29 anciens pictogrammes puis lancer le script depuis la racine du dépôt.
Cette procédure ne génère pas les 28 sources fournies en 2026-11; elles restent
distinctes. Sharp est fourni par Next.js; le script écrit et
valide les PNG dans `/private/tmp`, sans écraser les fichiers runtime:

```bash
mkdir -p /private/tmp/skkup-icons-original /private/tmp/skkup-icons-neutral
tar -xzf docs/archive/design/ui-icons-before-neutral-2026-11-09.tar.gz -C /private/tmp/skkup-icons-original --strip-components=1
node frontend/scripts/recolor-ui-icons-neutral.mjs /private/tmp/skkup-icons-original /private/tmp/skkup-icons-neutral
```

Le log confirme les dimensions, l’absence de chroma RGB et l’alpha identique
pour les 29 sources de l'ancien pack neutre. Les noms et chemins runtime restent
stables; les icônes ajoutées, PNG de marque/plateforme et illustrations ne sont
pas traités par ce script.
Exception de marque demandée le 2026-11-09 : les actifs dans
`public/assets/brand/marks/` utilisent l’image Skkup fournie par le propriétaire. Les
trois PNG ont une toile RGBA 1254 × 1254 et sont strictement identiques. Le mark
a été recentré par translation de pixels `dx=-49, dy=-48`, sans redessin ni
recoloration. La boîte alpha ≥16 passe de `x=173..1179, y=96..1253` à
`x=124..1130, y=48..1205`; aucun pixel à ce seuil n'est coupé. Seuls 5 161
pixels d'alpha 1/255 au bord sortent de la toile. Le favicon ICO conserve sa
toile 64 × 64; son mark a été translaté de `dx=-2, dy=-2` et seuls deux pixels
d'alpha 1/255 sont coupés. La palette violet/rose de cette marque est
conservée et reste distincte des 33 pictogrammes fonctionnels du registre, dont
les nouvelles sources violet/rose ou or sont conservées telles quelles. Les
quatre anciens actifs sont archivés dans
`../docs/archive/design/brand-marks-before-owner-art-2026-11-09.tar.gz`.
Pour les surfaces de recherche, les deux fichiers de `public/assets/brand/search/`
(`skkup-favicon.png` et `skkup-organization-logo.png`) sont des copies exactes
du mark original `public/assets/brand/marks/skkup-s-favicon.png` (1254 × 1254 px).
Le favicon HTML et le logo Organization des données JSON-LD utilisent donc le
fichier identique à Marks, recentré avec la même translation et sans
recoloration ni redessin. Next.js sert statiquement ces deux fichiers depuis
`public/assets/`. Cette intégration ne garantit pas le délai de recrawl ou
l’affichage effectif par Google Search.
Le titre principal des dashboards Viewer et Admin utilise un pictogramme
fonctionnel sans mark S; les autres marques de l’interface gardent la palette
fournie par le propriétaire. Les titres des pages secondaires
continuent d’utiliser le glyphe fonctionnel du registre correspondant à leur route.
Viewer : Récompenses `gift`, Boutique `shop`, Historique des points `points`, Compte `users`,
Tirages `draws`, Règlement `rules` et Extension `extension`. Admin : Tirages
`draws`, Boutique `shop`, Annonces `megaphone`, Signalements `flag`, Utilisateurs
`users`. Le journal d’audit n’est pas exposé sur le site. Pages publiques : accueil
`streams`, streams `streams`, tirages `draws`, règlement `rules`, FAQ `activity`,
confidentialité `shield`, connexion et inscription `users`, extension
`extension`. Les illustrations marketing et métier restent dans leurs zones
visuelles dédiées; les titres affichent uniquement les pictogrammes du registre.

La Boutique Viewer est disponible dans `/dashboard/boutique`; elle affiche le
solde, le catalogue paginé, les limites d’achat et l’historique. L’achat demande
confirmation et utilise une clé d’idempotence; un code attribué est récupéré
uniquement à la demande depuis l’endpoint propriétaire et reste en mémoire de
la page, sans stockage persistant. Le focus reste contenu dans la confirmation,
y compris pendant l’attente de validation, puis revient au déclencheur à la
fermeture. La Boutique Admin est disponible dans
`/admin/shop`; elle permet de créer, modifier, désactiver les offres, fixer le
prix et la limite par compte, importer des codes numériques et consulter les
métadonnées d’achat. Les codes saisis sont effacés après import et les réponses
Admin n’affichent jamais leur valeur. La route historique `/admin/lots`
redirige vers la Boutique en conservant `?lot=<id>` pour ouvrir l’édition de
l’article correspondant; l’ouverture seule ne sauvegarde rien. Sans identifiant,
la destination reste `/admin/shop`. Les lots physiques restent gérés depuis
Tirages et Sponsors. Ces écrans requièrent respectivement une session Viewer ou Admin et
les routes backend boutique correspondantes; l’activation publique de la vente
de tickets reste soumise aux validations métier et juridiques prévues par la
conception. Une offre numérique désactivée par stock insuffisant ou une limite
atteinte utilise un état de bouton visiblement atténué. La livraison V1 apparaît
dans Mes achats; aucun email n’est envoyé.

La page `/dashboard/boutique` attend le profil avant de charger son catalogue et
son historique. Les comptes `VIEWER` et `ADMIN` peuvent utiliser ce parcours
personnel, y compris les achats et la consultation des achats; la navigation
Admin de `/admin/shop` reste séparée et sert à gérer les articles. Les endpoints
de boutique personnelle relisent le rôle en base et acceptent uniquement
`VIEWER` ou `ADMIN`; les routes de gestion restent protégées par `AdminGuard`.
Si le profil est absent ou porte un rôle non autorisé, la Boutique affiche
l’erreur et son bouton Réessayer dans un en-tête en colonne lisible; elle
n’appelle pas le catalogue ni l’historique personnels avant le contrôle du rôle.
Sous 900 px, les panneaux catalogue, détail et historique s’empilent dans le flux
de page; les conteneurs shell s’étendent avec leur contenu pour garder toutes
les actions visibles et éviter que l’historique recouvre le détail après achat.
Sous 360 px, les métadonnées d’achat (titre, date, coût, statut et action) sont
empilées et les titres longs se replient; le code reste masqué jusqu’à sa demande.
Si le profil ne peut pas être vérifié ou ne contient pas de rôle reconnu, la
page affiche une erreur et permet de relancer le chargement du profil, sans
envoyer les requêtes boutique.

Les pages Viewer Récompenses, Boutique, Compte et Extension actualisent leurs
données REST à l’ouverture, au retour sur l’onglet, à la reconnexion et toutes
les 30 secondes lorsque la page reste visible. Elles indiquent l’heure de la
dernière vérification et l’état de reconnexion; les autres écrans sans données
dynamiques n’ajoutent pas de polling.
Quand l’actualisation échoue après un chargement réussi, Récompenses et Boutique
gardent visibles les dernières données confirmées et affichent l’erreur avec une
action de réessai. L’accueil conserve aussi ses valeurs confirmées et signale
l’état de reconnexion si le rattrapage REST déclenché par le WebSocket échoue.
Sur l’accueil, « À jour » n’est affiché que si profil, résumé et tickets ont
tous répondu avec succès; les tickets indisponibles gardent une valeur inconnue
et un message d’erreur, jamais un total nul par défaut.
Sur Compte, Récompenses et Extension, l’indicateur du shell reflète le dernier
GET requis par la route; il reste absent avant la première réponse et passe en
état d’avertissement après un échec. Aucun de ces écrans ne rend un état vert
statique.
Le shell Viewer desktop garde les libellés de navigation sur une ligne, affiche
le pseudo seul dans la topbar et assombrit le fond brique pour conserver le
contraste des cartes. La page Compte localise le solde avec séparateurs de
milliers et présente la date d’inscription en format long français.

La page `/dashboard/compte` affiche le code de parrainage personnel du compte
connecté via `GET /auth/referral-code` et permet de le copier. À l’inscription,
un nouveau membre peut saisir facultativement le code d’un parrain; l’interface
limite la saisie aux 12 caractères hexadécimaux du code et l’envoie en
majuscules. Le parrainage n’accorde aucun point ni bonus. Le code est récupéré
depuis l’API à l’ouverture de Mon compte et n’est pas stocké localement. Les
retours d’échec de chargement ou de copie apparaissent dans une notification
temporaire. Ces fonctions nécessitent une session authentifiée pour afficher
son propre code et le presse-papiers du navigateur pour le copier.

L’historique des points reconnaît aussi le type de transaction `SHOP_PURCHASE`.
Il apparaît comme « Achat boutique » en français et « Shop purchase » en
anglais dans l’activité récente et le tableau Historique des points; le filtre
par type permet de l’isoler. Son activité récente utilise l’icône points.

Le glyphe logique `draws` affiche le visuel ticket étoilé validé dans les
maquettes depuis `public/assets/dashboard/icons/raffle-ticket.png`, sans mark
superposé, dans les navigations Viewer et Admin ainsi que dans les KPI, états
vides et lignes de participation qui utilisent ce pictogramme. La page Extension utilise l’illustration portable
violette `public/assets/dashboard/illustrations/extension-laptop-premium.png`;
les marques Twitch, YouTube et Kick viennent des actifs existants de
`public/assets/platforms/`. Le pictogramme puzzle conserve son actif source,
avec un traitement violet/blanc dans les cartes Extension.
`next/image` optimise les PNG à la demande pour les tailles d'affichage des
composants; les sources haute résolution demeurent inchangées. Le runtime
standalone inclut Sharp pour le traitement local des images.
Les illustrations laptop et installation en tête de la page Extension chargent
immédiatement, même dans le shell desktop à hauteur fixe; les vues mobiles
conservent leur mise en page empilée. À hauteur desktop standard, la grille
place désormais davantage de hauteur sur la première rangée de cartes, comme
dans la maquette, et réserve une emprise plus compacte à la rangée inférieure.
Les titres et textes des cartes reprennent une échelle plus proche de la
référence; un voile sombre sur le fond brique réduit son contraste derrière le
contenu. Le rendu post-build reste à confirmer visuellement.
Pour le glyphe `points`, la pièce `Monnaie_fond_transparent.png` fournie le
2026-11-19 est copiée sans retouche dans `public/assets/icons/ui/points.png` (RGBA,
1254 × 1254 px); son S reste intégré à la pièce. Les
tailles `sizes` des KPI admin, des navigations et de la topbar points suivent
leurs dimensions CSS responsives afin que l'optimiseur ne serve pas une source
trop petite.
La topbar du Viewer et de l’Admin commence à y=0 et reste sticky pendant le
défilement. Son contenu garde un inset vertical symétrique de 0,5 rem; le
conteneur principal n’ajoute pas de padding supérieur.

La vitrine d’accueil s’arrête sur trois sections (intro avec navigation, lots,
parcours « Comment ça marche » avec CTA/footer). Le bloc chiffres d’origine,
avec ses quatre messages et icônes, est placé après les cartes lots dans la
section « Ce que Skkup rend visible », sans arrêt de snap séparé. Le snap vertical
est limité à cette route et s’applique au scroll racine. La molette utilise le
contrôleur progressif; le tactile et le clavier conservent le défilement natif
du navigateur avec scroll-snap CSS. Pour éviter le snap natif trop rapide, le
contrôleur anime les
transitions de molette sur 760 ms avec une courbe progressive, sans timer de
verrouillage. Un marqueur temporel de 180 ms de silence distingue la fin d’une
rafale de molette: ses impulsions de momentum ne déclenchent pas une autre
section après l’animation. Une impulsion nettement plus forte (au moins 48 px
normalisés et 2,5 fois le delta récent) peut aussi démarrer immédiatement une transition;
un geste distinct après 180 ms de silence reste accepté. Les deltas exprimés
en lignes et pages sont normalisés en pixels avant comparaison. `WheelEvent`
ne fournissant pas de phase de geste standard, deux rafales
identiques sans pause ni impulsion distincte restent indiscernables. Un geste
en sens inverse réoriente immédiatement l’animation. Chaque transition reste
limitée à une section. Le snap
CSS est suspendu uniquement pendant cette animation. Les zones verticales
imbriquées restent utilisables, les sections plus hautes que la fenêtre gardent
leur défilement natif, et `prefers-reduced-motion` conserve un défilement
immédiat natif. Le contrôleur bloque les impulsions descendantes résiduelles
lorsque la dernière section a atteint le bas réel de la vitrine. Les sections ont une hauteur minimale de
100svh et peuvent grandir avec leur contenu pour rester entièrement parcourables
sur mobile. Au dernier arrêt, les impulsions résiduelles
de molette vers le bas sont bloquées à la limite de la section et ne font pas
défiler le document au-delà de la vitrine. Sur mobile, les grilles des trois lots
et des quatre étapes gardent 2 rem autour et leur hauteur reste naturelle. Sur
desktop, les sections « Ce que Skkup rend visible » et « Comment ça marche ? »
gardent des marges verticales élargies entre le titre, les cartes Lots, les
statistiques et les cartes étapes. Les cartes, les blocs statistiques et les
visuels d’étapes conservent leurs dimensions naturelles d’origine. Le CTA
« Prêt à commencer ? » garde le titre et le descriptif à
gauche; sur desktop, le bouton se place à leur droite, puis passe sous le texte
sur mobile. Le pied de page reste centré. La dernière section n’ajoute pas de
réserve verticale après le pied de page; à partir du breakpoint desktop, sa
hauteur libre est répartie avant le CTA, tandis que le premier bloc garde son
positionnement centré et le CTA reste accolé au pied de page en bas du dernier
arrêt.
Sur desktop, l’espace flexible après les étapes est réduit pour équilibrer leur
espacement avec le CTA sans changer l’ordre des lignes.
Dans la première section, le hero se centre verticalement dans l’espace entre
l’en-tête et l’indicateur de défilement.
Les pages publiques
secondaires ne sont pas affectées. La détection des zones imbriquées ignore les
ancêtres génériques `body` et `main`, afin que plusieurs gestes de molette
repartent depuis le même point du pointeur.

Chaque section d'accueil a un repère fléché positionné à son bord inférieur;
un espace réservé évite qu'il masque le contenu, le CTA ou le pied de page.
Le repère est masqué au vrai bord inférieur du document, et reste visible tant
qu'un défilement est possible. Sa visibilité se met à jour pendant le scroll,
au redimensionnement et lorsque la hauteur du contenu change. L'animation du
chevron est désactivée lorsque `prefers-reduced-motion` est activé; son nom
accessible est traduit en français et en anglais.

Le hero de l’accueil utilise deux calques de 1740 × 904 : les courbes
lumineuses `hero-light-curves-generated-v1.webp` et le coffre avec son ombre
intégrée `treasure-hero-integrated-shadow-v3.png`, référencés dans
`src/app/page.tsx`. Le WebP sans perte remplace le PNG de 266 740 octets par un
fichier de 139 986 octets, en conservant le canal alpha et les pixels visibles.
Il est servi directement avec `unoptimized`; le coffre passe par l’optimiseur
Next.js. Les anciens calques devenus inutilisés ont été retirés. Les deux assets
hero versionnés reçoivent un cache source d’un an : le WebP des courbes est livré
directement avec `Cache-Control: public, max-age=31536000, immutable`. Pour le
coffre, la ressource PNG source a ce même cache immuable, puis l’optimiseur Next
sert la variante demandée avec `Cache-Control: public, max-age=31536000,
must-revalidate`; la réponse optimisée est donc cacheable un an, sans être
marquée `immutable`. Une requête locale de 1920 px avec négociation WebP a
retourné 63 762 octets (`image/webp`). Incrémenter la version dans le nom et
mettre à jour la référence lorsqu’une image change. Le Dockerfile copie
`frontend/public/` dans l’image de production.

Les calques décoratifs sont superposés dans un artboard responsive de 1740 × 904 :
les courbes restent derrière le coffre et les deux images portent `aria-hidden`.
Sur desktop, l’artboard est centré et reste visible hors de son cadre; les images
occupent la même toile sans transformations CSS propres aux anciens calques
séparés. À partir de 1600 px, le coffre reçoit un léger fondu à son bord
inférieur. Sur mobile, l’artboard est ancré en bas et s’étend sur toute la
largeur, avec une hauteur de 65.9vw. Les règles responsives gardent le rendu
proportionnel.
Le hero conserve son titre, ses traductions et ses liens existants à gauche; le
coffre domine à droite et déborde du cadre desktop selon la référence fournie.
Les deux boutons du hero sont textuels, sans icône; leurs libellés et
destinations restent inchangés.
Le sous-titre français affiche maintenant la promesse, puis un saut de ligne
avant « 100% Gratuit | Sans achat | Simple et transparent »; les retours visuels
s’adaptent à la largeur. Le texte anglais reste inchangé.
Le voile violet assombri est limité à la section d’introduction. Sur mobile,
l’image reste dans le flux sous le texte et les actions, sans débordement
horizontal. Aucune référence mobile n’a été fournie; cette disposition est le
repli responsive de la composition desktop. L’en-tête de la page d’accueil a
une variante de largeur et de taille de logo dédiée; sur desktop, le haut du
contrôle droit s’aligne sur le haut visible du logo. Le menu de compte garde son
état et ses données réels. L’en-tête partagé des autres pages reste inchangé,
comme les autres sections et le comportement de défilement.
Les métadonnées Open Graph et Twitter conservent actuellement l’illustration
produits précédente.

Le hero est rendu directement, sans attendre l’observateur des animations au
défilement; son image prioritaire et ses textes ne restent donc pas masqués
pendant l’hydratation. Les animations au défilement restent actives pour les
sections suivantes. Ce réglage ne change pas le contenu ni le défilement des
sections de la vitrine.

La page d'accueil utilise le mur de briques néon violet fourni comme fond fixe
du viewport. L'asset `public/assets/marketing/backgrounds/vitrine-neon-brick.webp`
est un WebP de 1672 × 941 px; un voile sombre uniforme garde le texte lisible
sur les zones éclairées. Les surfaces des cartes, les espacements, les sections
et leurs comportements de défilement restent inchangés.

Les dashboards Viewer et Admin réutilisent cette texture dans leur shell partagé.
Le contenu central laisse voir le fond entre les cartes; un voile sombre garde
le contraste, la navigation latérale reste opaque et les cartes conservent
leurs propres surfaces.

Le cockpit Admin et le dashboard Viewer partagent leurs tokens de surface,
typographie (dont l’approche des titres), boutons et espacements dans
`design-tokens.css`. Les KPI Admin reprennent le cadre segmenté du Viewer,
avec des séparateurs adaptés aux grilles de quatre, deux ou une colonne. Les panneaux Admin conservent leurs
séparateurs pleine largeur tout en alignant le contenu sur l’inset partagé de
1 rem. Le `line-height` des titres et boutons est également défini par des
tokens communs. Les mesures navigateur après rebuild restent nécessaires pour
confirmer le rendu final et le responsive.

Les blocs Viewer n'utilisent plus d'illustration PNG dédiée aux récompenses;
la précédente a été retirée le 2026-11-03. La série actuelle utilise le
pictogramme V1 `trendingUp`; l'ancienne icône flamme et l'illustration de série ont été retirées.
L’état vide Cartes à gratter de l’accueil Viewer utilise le glyphe
`scratchCard` blanc/argent. La page Récompenses utilise aussi ce glyphe dans
l’en-tête de la collection Cartes à gratter. Le KPI Admin « Lots disponibles »
utilise le pictogramme `gift` blanc/argent; les illustrations grand format
restent réservées aux contenus qui peuvent les afficher lisiblement.
Sur `/dashboard/recompenses`, chaque tuile et le détail affichent directement
l’image Classic ou Premium choisie selon le palier de la carte, à son ratio
natif 4:3. Une carte utilisée garde le même visuel avec un badge; la page ne
reconstruit pas le ticket en CSS et ne charge pas d’image de palier. Le S de
ces visuels reste le logo officiel.
La grille propriétaire reste la référence de forme; la recoloration neutre du
pack courant préserve ses silhouettes sans ajouter de calque du S. Voir
[`dashboard-icon-usage.md`](../docs/design/dashboard-icon-usage.md) et les
résultats de vérification liés. Le thème CSS des pages est distinct des pixels
des icônes.
Les titres des dashboards Viewer et Admin reprennent un pictogramme fonctionnel
adapté à leur page. Le dashboard Viewer principal reprend `analytics`, comme
l’entrée Dashboard de sa navigation; aucun mark S décoratif n’est affiché dans
le bloc titre.

La palette néon Skkup et les composants réutilisables (`CarteGlow`,
`BoutonCTA`, `BandeauStats`, `BarreProgressionStreak`) vivent dans
`src/components/ui/`; les tokens canoniques sont définis dans
`src/app/design-tokens.css` et consommés par les feuilles de page et de shell
des dashboards.
La vitrine conserve ses règles dans `src/app/storefront.css`. Les styles propres
aux pages publiques sont isolés par route: FAQ dans `src/app/faq/faq.css`,
confidentialité dans `src/app/confidentialite/privacy.css` et règlement dans
`src/app/reglement/rules.css`. Le lien Contact ouvre directement le client mail
et ne nécessite pas de feuille CSS de page. Les pages connexion et inscription
gardent leurs règles existantes dans `src/app/auth/auth-pages.css`.
Les surfaces violet nuit et les accents violets gardent l'identité néon dans
un équilibre sobre et lisible, cohérent avec les maquettes validées des
dashboards Viewer et Administration.
Les espaces Viewer et Administration utilisent le même cadre React
`src/components/dashboard/DashboardFrame.tsx`. Les tokens de présentation
restent dans `src/app/design-tokens.css`, tandis que le shell partagé est dans
`src/app/dashboard-shell.css`; `globals.css` conserve les styles globaux de
base. Chaque route dashboard vit dans un route group invisible à l’URL:
`src/app/(dashboard)/dashboard/(viewer)/...` pour Viewer et
`src/app/(dashboard)/admin/(admin)/...` pour Admin. Les deux accueils sont eux-mêmes dans un sous-groupe `(home)`.
Les paramètres sémantiques communs aux deux espaces sont définis sous `--dashboard-*`
dans `design-tokens.css` (typographie, surfaces, KPI, contrôles, états vides,
tableaux et barres de défilement). Le shell et les primitives Viewer les consomment
maintenant; les feuilles Viewer gardent uniquement leur composition de page.
La première page Admin migrée est Annonces: ses KPI compacts et accentués,
l'alignement des cellules et le centrage des actions consomment les mêmes tokens,
avec les valeurs historiques conservées. Les autres pages Admin migreront route
par route sans changer leurs données, actions ou permissions.
Chaque page rendue possède son `page.css` dans le même sous-dossier et l’importe
depuis son `page.tsx`; le CSS de l’accueil Viewer et celui du cockpit Admin sont
donc chargés par leur page respective. Les états transversaux de chargement et
d’erreur Viewer sont regroupés dans `(viewer)/shared.css`, importé par le layout
Viewer. Les feuilles des pages secondaires contiennent leurs contraintes de
structure et leurs zones de défilement internes. Le layout Admin importe aussi
`(dashboard)/admin/admin-shared.css`, qui fournit les bases de surface du cockpit,
des KPI, panneaux, filtres, formulaires, états vides et listes partagées par les
routes Admin. À 900 px et moins, `DashboardFrame` conserve le logo en en-tête
et place les liens Viewer/Admin dans un menu natif `<details>` replié par défaut;
son résumé fonctionne au clavier et la sélection d’un lien le referme. Sur la
frame mobile, l’en-tête garde sa hauteur propre et le dashboard défile dans
la zone de contenu restante sans scroll de document. Sur la page Admin Users,
la liste et la fiche s’empilent, la table défile dans son
panneau et les données/actions de compte restent dans les limites du viewport.
Les feuilles `page.css` restent responsables de la composition
propre à chaque route; cette feuille est limitée à `.skuup-premium-admin-shell`
et ne change pas le style Viewer. Elle supprime aussi la translation verticale
de l’animation d’entrée du `<main>` Admin afin d’éviter un débordement transitoire
du document au chargement; les contenus gardent leur scroll interne. Les routes de compatibilité
qui ne font que rediriger (`/dashboard/admin`, `/dashboard/historique`,
`/dashboard/streams` et `/admin/lots`) n’ont pas de CSS, car elles ne rendent
aucune interface.
Les quatre KPI Admin utilisent le même cadre arrondi et la même surface continue
que les segments Viewer, avec des séparateurs et une grille responsive 4/2/1.
Les panneaux Admin gardent leurs séparateurs pleine largeur; l’en-tête, les
lignes de données et les listes portent un retrait de contenu commun de 16 px
au lieu d’un padding sur le panneau racine.
Les titres de page utilisent le pictogramme fonctionnel associé à leur
destination dans le registre `SkkupIcon`; les illustrations restent réservées
aux emplacements de contenu dédiés. Les routes secondaires Admin réutilisent
`AdminPageHeader` et les tokens du header Viewer au lieu de conserver des
traitements de titre propres à chaque composant. Sur les six routes secondaires,
`AdminPageHeader` reprend le header Viewer: kicker magenta, H1 en
`.skuup-dashboard-page-title`, pictogramme fonctionnel inline de 38 px,
description dessous et séparateur inférieur. Les actions restent dans leur
aside à droite, puis s’empilent sous le texte sur petit écran. Le label sr-only qui nomme le `main` conserve
son identifiant mais n’ajoute pas un second H1 sur ces routes; l’en-tête visible
du cockpit reste inchangé. Les liens des sidebars Viewer et Admin partagent
également une taille de libellé de `.94rem` et des pictogrammes de
navigation de 1.75 rem (token partagé de 1.55 rem augmenté de `.2rem`), dans leur
boîte de 2.8 rem conservée. Viewer et Admin gardent les mêmes gabarits et liens. Les
KPI des pages opérationnelles centrent icône, libellé et valeur
dans leur carte avec une règle CSS partagée. Les longues listes d’annonces,
d’audit, de modération, de lots, d’utilisateurs et de tirages utilisent
`.skuup-admin-scroll-area` pour garder une hauteur bornée et un défilement
interne; le tableau des lots garde ce conteneur borné et défilant lorsque ses
lignes passent en cartes sur petit écran.
Sur la page principale Admin, les seules icônes du contenu sont celles des
quatre KPI; les titres, états vides et actions du corps restent textuels. Les
liens de navigation Admin utilisent les mêmes pictogrammes PNG du registre que
Viewer, alignés sur les tokens communs; le titre générique « Menu » est omis.
Les libellés des liens gardent leur focus clavier et leur état actif.
Les panneaux du cockpit Admin affichent chacun un seul titre principal; les
libellés de catégorie redondants ont été supprimés du balisage.
Les deux rails utilisent le même lien de marque, le même composant wordmark,
les mêmes dimensions d’image et la même structure sans libellé masqué, afin
que le premier lien de navigation suive le même repère vertical. Le brand et
le groupe de liens gardent leur hauteur intrinsèque dans la colonne; un menu
plus long fait défiler le rail au lieu de comprimer ces blocs.
Les valeurs de synthèse de Tirages sont centrées dans leurs tuiles. Les badges
des tickets récents partagent une largeur bornée et un centrage commun pour
rester lisibles dans les lignes étroites. Les cartes à gratter, filtres,
panneaux et états vides de Récompenses ainsi que la carte de Règlement du
Dashboard consomment directement les tokens de surface du dashboard. La carte publique de règlement conserve son style public.
Dans les navigations Viewer et Admin, l’état actif partage le même fond discret
que le survol et un repère intérieur violet, sans halo externe.
Son lien reste compact dans sa piste de grille, sans modifier l’espacement des
autres entrées.
Les deux accueils partagent aussi une surface d’introduction: hiérarchie du
titre et du sous-titre, marque Skkup et séparation des indicateurs. Les KPI
d’administration restent des liens opérationnels distincts, mais sont intégrés
dans la surface hero comme les statistiques Viewer.
Sur desktop, son retrait horizontal reprend le padding responsive du contenu
Viewer (`clamp(1.25rem, 3vw, 3.75rem)`); sous 850 px, il suit le retrait mobile
du Viewer tandis que les panneaux opérationnels Admin gardent leur largeur.
Voir `docs/06-frontend-design-system.md` pour la spécification complète.

## Authentification

Les pages `/connexion` et `/inscription` partagent le composant
`src/components/auth/FormulaireAuth.tsx` et s'appuient sur
`src/lib/auth.ts`.
Leurs styles existants restent isolés dans `src/app/auth/auth-pages.css`;
les pages et leur apparence ne sont pas refondues.
Chaque page conserve un seul titre principal dans son introduction. Les titres
de l’introduction et du formulaire n’affichent pas d’icône de compte. Le bloc
introduction + formulaire est centré dans l’espace disponible sous l’en-tête,
horizontalement et verticalement quand le contenu tient dans le viewport; si le
formulaire est plus haut, la page s’étend et reste défilable. Tous les textes de
l’introduction et les champs du formulaire restent alignés à gauche. Les
illustrations points et ticket des bénéfices restent visibles.

La session n'est pas stockée par le frontend. `POST /auth/login` et
`POST /auth/register` ne renvoient que `{ pseudo }` et posent le jeton dans un
cookie `httpOnly`, inaccessible au JavaScript de la page. Les requêtes
authentifiées utilisent `credentials: "include"` par l'intermédiaire de
`fetchAuthentifie()`. La déconnexion passe par `POST /auth/logout`. Si une page protégée reçoit une réponse `401`, elle redirige automatiquement vers la vitrine `/`; la page `/connexion` reste accessible explicitement pour ouvrir une session.
L’inscription affiche d’abord le règlement dans un modal accessible et bloque
l’accès aux champs tant que l’utilisateur n’a pas coché l’acceptation puis
confirmé l’action. Le formulaire révèle ensuite les champs et transmet
`accepteReglement: true`; l’API refuse toute création sans cette acceptation.
Dans le modal, seul le contenu du règlement défile: son viewport interne utilise
la scrollbar violette commune aux listes Viewer, tandis que l’en-tête et les
commandes d’acceptation restent fixes.
Le scénario Playwright d'inscription simule aussi `GET /me` après création :
l'application navigue vers `/dashboard` et le sas conserve la session pendant
le chargement du tableau de bord.

Le contrat complet est décrit dans `docs/04-api-contract.md`.

Les parcours email sont accessibles sur `/verifier-email` et
`/reinitialiser-mot-de-passe`; la page `/mot-de-passe-oublie` permet de demander
le lien de récupération et est reliée au formulaire de connexion. Les pages
utilisent les endpoints existants `POST /auth/email-verification/confirm`,
`POST /auth/email-verification/resend`, `POST /auth/password-reset/request`
et `POST /auth/password-reset/confirm`. La demande de réinitialisation affiche
une réponse neutre quelle que soit l'existence du compte. Le renvoi du lien de
vérification utilise la session authentifiée; la confirmation et la demande de
réinitialisation n'envoient pas le cookie de session.

Les liens portent leur jeton dans le fragment URL. Un script `beforeInteractive`
du layout racine, limité à ces deux routes, copie le jeton en mémoire puis
retire immédiatement le fragment avec `history.replaceState`, avant
l'hydratation et le chargement éventuel des outils analytics. Le composant
consomme et efface cette valeur mémoire avant l'appel API; aucun jeton n'est
écrit dans le stockage local ou de session. La page de vérification confirme le
lien à son ouverture et ne le consomme qu'une fois; si le lien est absent ou
invalide, elle permet de renvoyer une vérification depuis une session ouverte.
Le formulaire de nouveau mot de passe vérifie les contraintes affichées et la
confirmation avant d'appeler l'API.
Le formulaire d'inscription accepte un code de parrainage facultatif. Le compte
parrain reçoit un code unique consultable dans Mon compte; lorsqu'un filleul
s'inscrit avec ce code, le système attribue le parrainage et envoie un courriel
distinct au filleul et au parrain. Aucun point ni bonus n'est accordé. Les
notifications sont envoyées au mieux, sans file de reprise ni nouvelle
tentative automatique.

À l’inscription, le mot de passe doit contenir au moins 12 caractères, une
majuscule, une minuscule, un chiffre et un symbole. Les contraintes sont
affichées en temps réel en français et en anglais, puis vérifiées également
par l’API. Le formulaire affiche directement les indicateurs détaillés sans
répéter une phrase d’aide redondante.

## Streams et suivi par extension

La page `/streams` charge le catalogue public avec `GET /streams`. Le site ne
reproduit pas les directs. L'utilisateur ouvre la plateforme de son choix e…18082 tokens truncated…ré des autres actifs.
Le KPI Tirages charge directement son PNG local `draws` pour éviter une
réponse incomplète du pipeline d’optimisation d’image au premier affichage.

À 320 px, les cartes du catalogue `/admin/shop` passent en pile et les actions
restent regroupées sous les métadonnées pour éviter les débordements.

Prérequis : installer Chromium avec `npx playwright install chromium` avant la première exécution locale.

Pour conserver les captures d'une campagne live hors du dossier nettoyé par
Playwright, définir `QA_CAPTURE_DIR`, par exemple
`QA_CAPTURE_DIR=../docs/quality/evidence/dash-v3-final-captures/post-3a27445`.
Les blocs du dashboard n'affichent pas de chevrons décoratifs. Les liens d'accès restent visibles avec leur libellé afin de préserver la navigation et l'accessibilité.

Les dashboards restent chargés par l'API au démarrage, puis invalident automatiquement leurs sections concernées lorsqu'un événement WebSocket de points, de série, de carte, de tirage ou d'inscription utilisateur est reçu. Aucun bouton de rafraîchissement manuel n'est requis pour ces changements.

Dans la navigation latérale du dashboard Viewer, le lien `/dashboard/reglement` s’affiche comme « Règlement »; les boutons et appels à l’action dans le contenu conservent leur libellé explicite.

Les navigations latérales Viewer et Admin partagent la même colonne desktop et
répartissent leurs liens sur la hauteur disponible sans scrollbar interne. Les
hauteurs des liens et leurs espacements se réduisent fluidement sous 680 px;
à 400 px de hauteur ou moins, la navigation repasse dans le flux normal et le
défilement de page permet d’atteindre tous les liens; la hauteur maximale et
l’overflow interne hérités sont réinitialisés à ce breakpoint. À 900 px et moins,
les liens se replient en grille mobile et restent accessibles par le défilement
normal de la page.

Sur `/dashboard/reglement`, l’en-tête et le bloc de lecture partagent une largeur
maximale de 66 rem et sont centrés dans la zone principale. Le texte du
règlement reste aligné à gauche pour en faciliter la lecture.

Le comportement du menu Notifications, du badge, du statut de lecture et des
toasts de confirmation Viewer est décrit dans la section Notifications ci-dessus.

La page privée `/dashboard/streams` redirige vers `/dashboard`; la page Streams publique n’est pas modifiée. L’accueil Viewer ne transmet que trois cartes non grattées au maximum à son carrousel, et conserve le lien vers la collection complète dans Récompenses.

Le dashboard viewer regroupe désormais le hero de progression et ses trois indicateurs dans un même conteneur visuel. Les indicateurs restent séparés par des panneaux internes et s'empilent automatiquement sur les petits écrans.

Les retours de succès et les résultats informatifs Viewer utilisés par
l’événement local de notification apparaissent sous la rangée du header,
alignés au bord droit du menu de compte. Le toast s’annonce avec `aria-live`,
disparaît automatiquement et ne modifie pas la hauteur du hero ou des cartes
du dashboard. Ces confirmations d’action restent séparées des annonces et du
badge de la cloche.

La carte « Prochain tirage » du dashboard viewer ne présente que le tirage
ouvert : aperçu des deux premiers lots au maximum, date, participation au
tirage courant et inscription. Un lien mène à la page des tirages pour voir
les lots restants. La description détaillée reste sur cette page afin que la
carte du dashboard reste concise. Le total global de tickets demeure dans le
KPI dédié et les participations archivées dans leur écran dédié. Sur desktop,
la carte Tirage s’ajuste à la hauteur naturelle de Récompenses sans étirer son
voisin et sans défilement interne. Sous 850 px, les deux cartes reprennent leur
hauteur naturelle dans la pile mobile.

Le bandeau KPI conserve le fond bleu uniquement dans chaque carte statistique. Le conteneur du bandeau reste transparent afin d'éviter tout débordement visuel autour des bordures arrondies.

La navigation latérale des dashboards utilise une colonne fluide commune de
`clamp(14rem, 15vw, 16rem)` sur desktop. Sous 900 px, le logo reste séparé et
les liens de navigation sont masqués dans un menu dédié par rôle. Le Viewer et
l’Admin utilisent un élément `<details>` fermé par défaut, dont le déclencheur
est utilisable au clavier et expose son état; choisir une destination referme
le menu. Le desktop conserve la navigation latérale.

Sous 900 px, le shell Viewer/Admin occupe la hauteur de l’écran (`100dvh`) avec
une rangée de navigation à hauteur naturelle et une rangée de contenu flexible.
Le document ne défile pas; le contenu principal défile verticalement à
l’intérieur de l’espace restant, avec son débordement horizontal masqué. Les
scrollbars restent celles du navigateur et leur affichage dépend du système;
les zones qui nécessitent un défilement interne doivent rester accessibles au
toucher et au clavier. Les aperçus Utilisateurs et Modération s’empilent
explicitement sous 900 px. Les tableaux Admin Tirages et Boutique gardent une
largeur lisible dans un conteneur horizontalement défilable; les KPI Tirages
passent en 2×2 sur mobile et les KPI Annonces en trois puis deux colonnes.
Les tableaux Shop et Tirages présentent une consigne localisée de défilement
horizontal sur tablette/mobile; leurs conteneurs restent focusables. Le sommaire
du règlement conserve son focus clavier et affiche une consigne de défilement
mobile pour accéder aux articles suivants.

Le Viewer et l’administration utilisent le même cadre de navigation: dimensions
et position de la barre, logo, espacements, hauteur et typo des liens, icônes,
fond, bordure et état actif. Les liens et libellés restent propres au rôle. Sous
900 px, le logo reste distinct du menu dédié fermé par défaut; la navigation
latérale desktop est conservée à partir de 901 px. Les cartes KPI, panels,
en-têtes de section, tables,
états vides et boutons Admin consomment les mêmes tokens Viewer de couleur,
surface, bordure, rayon, ombre, typographie et padding. Les grilles métier et
les couleurs d'état sémantiques gardent leur logique Admin. Les valeurs
communes sont centralisées dans `src/app/design-tokens.css` et appliquées dans
`src/app/globals.css`; les feuilles locales conservent la composition des
données, sans redéfinir le thème commun.

Les boutons d’action `skuup-button` sous `.skuup-dashboard-host`, ainsi que les
fermetures de modales Viewer/Admin, utilisent un contour néon violet transparent:
les actions primaires ont un liseré et un halo plus intenses, les secondaires
restent plus discrets. Le survol augmente la lumière, l'appui donne un retour
distinct, le focus reste visible et la préférence de mouvement réduit supprime
les transitions. Les règles route ne peuvent pas réintroduire de fond rempli
sur ces actions; les boutons de fermeture gardent leur hit-area compacte. Les
onglets/filtres, les lignes de sélection, les menus et leurs états sélectionnés,
ainsi que les badges sémantiques, gardent leurs propres indications. La vitrine
et les contrôles d’authentification hors dashboards ne sont pas modifiés.

## Cycle des annonces

L’écran admin `src/components/admin/AnnouncementsAdminV3.tsx` consomme le statut
explicite `DRAFT`, `PUBLISHED` ou `ARCHIVED` renvoyé par l’API. Il crée les
annonces en brouillon, publie par action séparée, archive sans suppression et
restaure depuis le dernier événement d’archive non encore restauré. Après la
création, la publication, l’archivage et la restauration, l’interface recharge
l’historique API; une réponse tardive ne remplace pas l’historique de l’annonce
sélectionnée entre-temps. Cela évite de réutiliser un ancien événement et garde
les transitions visibles dans la chronologie. Les modifications de contenu ne
changent pas le statut; les annonces archivées ne sont pas éditables. Le champ
historique `actif` reste un alias de compatibilité et n’est pas la source d’état
de l’interface. Si l’enregistrement échoue, l’erreur est annoncée dans la
modale, associée au dialogue et visible au-dessus de son voile; le dialogue et
les champs du brouillon restent ouverts pour permettre une correction ou une
nouvelle tentative.

Le dashboard viewer continue de charger les annonces paginées avec
`GET /viewer/announcements`; cette route exige un JWT de session authentifié,
et non un rôle Viewer seul, et ne renvoie que les annonces publiées. Les dates
futures ou passées ne masquent pas une annonce publiée. Cela est distinct du flux public historique
`GET /announcements/active`.

Le Viewer réactualise cette liste lorsqu’il reçoit `raffle:status`, puis le
badge reflète les nouvelles annonces non lues du profil. Ce rafraîchissement
n’affiche aucun toast; les annonces restent consultables depuis la cloche. Sur
le Dashboard, `TableauDeBord` relaie le signal vers la Topbar via un événement
local et reste propriétaire de l’unique connexion Socket.IO. Sur les autres
pages Viewer, la Topbar conserve sa connexion temps réel. Les événements ne
remplacent pas le chargement REST au démarrage ou à l’ouverture du menu.

Les tests ciblés se lancent depuis `frontend/` avec
`npm test -- src/components/admin/AnnouncementsAdminV3.test.tsx`; ils couvrent
les actions via clients API simulés et ne prouvent pas la persistance backend.

## Illustrations des tickets à gratter

L’accueil Viewer dessine les trois cartes violettes de la maquette en CSS et
utilise uniquement le wordmark officiel `public/assets/brand/logos/skkup-wordmark-transparent.png`.
L’icône de ticket dans la zone argentée vient du registre officiel `SkkupIcon`.
La fenêtre de grattage conserve les visuels Classic/Premium existants; leur type
est choisi selon le palier, à partir de 14 jours. Le gain reste masqué jusqu'à
la confirmation par l'API après 90 % de surface grattée.

Le carousel du dashboard conserve une hauteur fixe. Les cartes gardent un inset
vertical symétrique dans le contour pointillé; la barre de défilement horizontale
reste visible et utilisable. Son état vide centre son
contenu; quand plusieurs cartes sont disponibles, une scrollbar horizontale
violet-magenta permet de les parcourir sans étirer les tickets. Les cartes
restent entières et le bouton conserve une piste assez haute pour garder un
espacement régulier autour du palier.

Dans « Activité réelle / Derniers tickets », chaque ligne est une carte à
coins arrondis avec un retrait intérieur régulier. Le ticket le plus récent
garde une bordure et une surface de mise en évidence distinctes.

La page `/dashboard/compte` suit la maquette Viewer validée avec un panneau de
profil, deux panneaux côte à côte pour les informations et l’activité, puis le
formulaire réel de changement de mot de passe. En desktop, les trois faits du
compte et les trois champs avec leurs actions restent visibles sans coupe. Le
solde applique le regroupement français des milliers (`12 450 pts`); le profil
et l’illustration de sécurité gardent leurs cadres et icônes officiels. Le lien
de gestion reste aligné à droite de sa ligne, et le formulaire conserve une
largeur proportionnée à l’illustration dans le panneau. Sur desktop large,
l’espacement avatar/profil, les icônes de faits et les contrôles du formulaire
suivent l’échelle de la référence sans modifier la hauteur des panneaux. La page
redevient fluide sur mobile.

## Comparaison Viewer desktop

Les références approuvées sont dans
`../docs/design/skkup-dashboard-references/viewer-2026-11-20/`. Les captures
desktop comparent les zones communes et la composition de `/dashboard`,
`/dashboard/recompenses`, `/dashboard/boutique`, `/dashboard/tirages`,
`/dashboard/reglement`, `/dashboard/extension` et `/dashboard/compte`, sans
copier les nombres ou les données fictives des PNG. Les alias
`/dashboard/historique` et `/dashboard/streams` restent des redirections vers
`/dashboard#history` et `/dashboard`.

Une capture de recette doit conserver la même session Viewer, le même état de
données et le même viewport que son baseline. Les états vides, le règlement
complet et l'actif de marque livré ne doivent pas être remplacés pour simuler
le contenu illustratif des maquettes.

Les navigations Viewer et Admin affichent le wordmark officiel livré dans
`public/assets/brand/logos/skkup-wordmark-transparent.png`, sans retouche. Le
même composant image conserve son ratio, porte le texte alternatif « Skkup »
et s'adapte au rail desktop comme à l'en-tête compact.

Le ruban segmenté de la page Admin Annonces sert de référence visuelle pour
l’alignement progressif des KPI des dashboards Viewer et Admin. Chaque page
conserve ses propres métriques, libellés, données et dispositions adaptées à
ses points de rupture.

## Composition desktop Admin

### Structure contrôlée par référence

| Route | Source principale | Structure conservée pour la maquette |
| --- | --- | --- |
| `/dashboard` | `components/dashboard/TableauDeBord.tsx` | KPI points/série/tickets, cartes à gratter/prochain tirage, activité/participations; dates d’activité relatives depuis les timestamps API. Quand l’inventaire est vide, le pictogramme de carte à gratter reprend la taille fluide de l’illustration du prochain tirage (jusqu’à 120 px à 1920 px), reste contenu dans son panneau et garde le texte centré et lisible. L’état vide de « Tes participations » reste textuel, sans icône. La première cellule Activité récente est rapprochée de son introduction; les rangées gardent leur hauteur naturelle compacte et ne s’étirent pas pour remplir le panneau. |
| `/dashboard/recompenses` | `components/dashboard/CentreRecompenses.tsx` | Ruban KPI segmenté au format visuel Annonces, fluide sur les tailles d’écran prises en charge, avec indicateurs propres à Récompenses; total « Tickets acquis » dans le ruban, sans panneau redondant. Les cartes utilisées sont exclues de la grille et du détail sans modifier les données API; le KPI total conserve la collection complète et le KPI disponibles compte les seules cartes grattables. Après un grattage, une autre carte disponible est sélectionnée, sinon les panneaux affichent leurs états vides. La grille desktop compacte reste à quatre colonnes avec le ratio 4:3; ses rangées gardent leur hauteur naturelle au lieu de s’étirer dans le panneau. Le scroller interne ne s’active que lorsque le contenu dépasse. L’icône de l’état vide reste à sa taille de 1,875 rem. |
| `/dashboard/boutique` | `components/dashboard/BoutiqueViewer.tsx` | Titre dans la topbar, solde, catalogue/détail en deux panneaux et achats en rangées icône/nom/date relative/action; aucun indicateur « À jour » n’est affiché sur cette route. À partir de 1600×1000, les panneaux desktop utilisent des rangées de 440 px et 260 px, avec des tuiles catalogue de 157 px; le défilement reste confiné aux panneaux. |
| `/dashboard/tirages` | `components/raffles/ListeTirages.tsx` | Titre unique dans la topbar; champ de recherche pleine largeur avec loupe optimisée positionnée à l’intérieur, bouton de filtres ouvrant/fermant les quatre filtres existants et six lignes avec icône, titre, statut et échéance; détail sélectionné avec lot et participation. Le résumé du détail utilise le format KPI segmenté commun: icône à gauche, libellé et valeur empilés; ses métriques gardent leurs propres libellés et pluriels. Sur le dashboard, la sélection d’un tirage publié charge son résultat GET et rend les pseudos gagnants séparés visuellement du lot correspondant; la route publique continue de précharger les résultats publiés. Le bouton « Participer » du dashboard reprend le pictogramme officiel `play` du registre Skkup à 31 × 31 px au viewport CSS 1920px, centré avec le libellé comme sur la maquette; la route publique conserve son bouton texte. Les données et les actions restent celles de l’API; au desktop, les champs suivent la maquette officielle. |
| `/dashboard/reglement` | `components/legal/LocalizedReglementDocument.tsx` | Titre unique fourni par la topbar; sommaire indépendant avec défilement interne, article local et pagination. À 1920×1080, cinq entrées du sommaire restent entières à l’écran, sans fragment de la sixième; les autres restent accessibles dans le défilement interne. À partir de 1600×1000 le panneau est limité à 806 px. Le document légal complet et les 12 articles réels restent inchangés. |
| `/dashboard/extension` | `components/i18n/LocalizedDashboardExtensionPage.tsx` | Titre unique dans la topbar; quatre panneaux association/plateformes, installation, génération de code et étapes. À partir de 1600×1000, panneaux desktop suivant la proportion verticale 1.17:1 de la maquette; illustrations laptop et installation conservées, tuile d’installation inclinée. Les plateformes, codes temporaires, appareils et actions restent reliés aux API. |
| `/dashboard/compte` | `components/dashboard/CompteViewer.tsx` | Profil, informations du compte, activité/extension, formulaire de mot de passe avec une seule action Enregistrer espacée des champs; aucune action Annuler n’est proposée. |
| `/admin` | `app/(dashboard)/admin/(admin)/(home)/page.tsx` | H1 dans la topbar, 4 KPI, panneaux illustrés en grille 2×2 dans l'ordre Tirages/Signalements puis Lots/Annonces; données GET et liens conservés, sans modale sur l'accueil. Les états vides des quatre listes centrent le message dans la zone disponible sans cadre pointillé intérieur; la hauteur des panneaux reste inchangée. Les écarts, espacements et scrollbars de cette page consomment les tokens partagés du dashboard; ses grilles, densité et colonnes restent propres au cockpit. |
| `/admin/raffles` | `components/admin/RafflesAdminV3.tsx` | Titre dans la topbar, quatre KPI à icônes, puis CTA « Nouveau tirage » entre les KPI et la table N°/titre/date/statut/lots/actions, sans recherche desktop. La bande KPI, l’alignement des colonnes et la scrollbar interne consomment les tokens partagés du dashboard; les valeurs, statuts et proportions propres au tableau restent spécifiques à la route. Les en-têtes et données des cellules sont alignés à gauche; les boutons d’action de chaque ligne restent centrés. Les dates suivent le format français et les statuts gardent leurs pills colorées; le nombre de lots inclut son unité. Les tirages ouverts peuvent être modifiés dans une modale: titre, description, date et ensemble des lots, avec conservation des champs API non édités comme l’image et le sponsor. Les tirages clôturés ou publiés n’exposent pas cette action, conformément au backend. Le succès et les refus API passent par la notification popup globale. À 1920×1080, le viewport initial du scroller cadre exactement huit lignes; les tirages suivants restent accessibles par défilement interne sans scroll de page. La recherche locale reste disponible hors desktop. |
| `/admin/shop` | `components/admin/ShopAdminV3.tsx` | Titre dans la topbar; les panneaux Catalogue numérique et Achats récents ont la même hauteur et occupent la hauteur disponible à partir de 1600 px, sans compteurs redondants. Les paramètres partagés de surface vide, typographie de section, alignement, espacements et scrollbar sont consommés depuis les tokens dashboard; la géométrie des deux panneaux, les colonnes et la densité des lignes restent propres à la route. Les cinq lignes de chaque table restent accessibles; les actions suivent l’ordre Modifier, Désactiver, Importer des codes, avec Désactiver indisponible sur les offres inactives. Les icônes utilisent les actifs distincts `discountCoupon` (PROMO_CODE), `giftVoucher` (GIFT_CARD) et `ticket` (RAFFLE_TICKET). Si le contenu dépasse l’espace du panneau, le tableau défile à l’intérieur avec une scrollbar violette visible; la page ne défile pas. L’alias `/admin/lots` conserve sa redirection actuelle vers Boutique et son paramètre `?lot=<id>`. |
| `/admin/announcements` | `components/admin/AnnouncementsAdminV3.tsx` | Titre dans la topbar; six KPI segmentés calculés depuis le GET; toolbar séparée avec création, recherche et filtres de statut; tableau Titre/Date/Statut avec 12 lignes de référence, pastilles d’état et actions Voir/Modifier. En-têtes et données sont alignés à gauche, groupe de boutons centré dans sa colonne. À 1920×1080, le panneau est dimensionné pour les douze premières lignes et les suivantes restent dans le scroller interne. Le dialogue de création s’ouvre uniquement au clic sur Nouvelle annonce. |
| `/admin/moderation` | `components/admin/ModerationAdminV3.tsx` | Titre « Alertes anti-fraude » dans la topbar, ruban KPI segmenté au format Annonces (icône à gauche, libellé au-dessus de la valeur), liste et aperçu master-detail en proportion 55/45, icône de détection et pastille de statut par ligne. À 1920×1080, huit lignes sont cadrées dans le scroller interne; le document ne défile pas. L’aperçu affiche l’utilisateur associé, la session nullable (plateforme/ID/flux/statut), le type, l’horodatage et les détails réellement fournis, avec les actions d’examen existantes. La présentation commune des KPI, panneaux, typographie et scrollbars consomme les tokens du dashboard; densité et proportions restent propres à la route. Aucune conversation ni preuve communautaire n’est supposée. Le panneau de droite contient le détail et les actions, sans modale redondante. |
| `/admin/users` | `components/admin/UsersAdminV3.tsx` | KPI résumé, table pseudo/rôle/statut; en état vide, le message du tableau occupe sa ligne de contenu et le message d’aperçu reste centré dans son panneau, fiche profil avec une action cohérente au statut: Désactiver si le compte est actif, Activer s’il est désactivé. Le KPI, la typographie de section, les états vides, l’alignement de table, les surfaces et le défilement interne utilisent les tokens partagés du dashboard; la géométrie des colonnes et du profil reste propre à la route. À 900 px et moins, un menu de navigation accessible regroupe les liens, puis la liste et l’aperçu s’empilent dans des panneaux opaques; le contenu du dashboard et la table gardent leurs défilements dédiés. Le toolbar de recherche et filtre reste compact sur une ligne, avec le filtre réduit à son icône sous 400 px. Sous 400 px, le panneau liste est ramené à 30 rem et le tableau conserve une largeur interne de 24 rem, avec défilement horizontal tactile dans le panneau pour lire le rôle et le statut sans élargir la page. Les KPI passent en grille 2×2 et les métriques/actions de compte s’adaptent à une colonne sans débordement horizontal. |

Les messages d’absence de données dans les panneaux Rewards et Boutique Viewer,
ainsi que Catalogue/Achats Admin, sont centrés dans la zone disponible sans
bordure ni fond imbriqué. Sur Annonces, le message vide est centré verticalement
dans le scroller de la liste; sur Utilisateurs, le message de table reste dans le corps
du tableau et celui de l’aperçu est centré dans le panneau. Le cadre extérieur
des panneaux reste inchangé. Les états de chargement et d’erreur conservent
leurs traitements visuels distincts.

Les données d’exemple et les horloges figées sont fournies uniquement par le
runner QA GET-only, jamais par ces composants. Les états sans champ API gardent
une valeur vide ou un identifiant réellement disponible.

Les six routes Admin (`/admin`, `/admin/raffles`, `/admin/shop`,
`/admin/announcements`, `/admin/moderation` et `/admin/users`) partagent le
fond brique, le lockup de marque et les proportions de navigation des
maquettes approuvées du 20 novembre. Tirages utilise la table N°/Titre du
tirage/Date/Statut/Lots/Actions; Annonces aligne ses colonnes Titre/Date/Statut
et les actions Voir/Modifier sur chaque ligne. Modération utilise une liste
Objet/Signalé par/Cible/Statut à côté de l’aperçu sélectionné. Utilisateurs
associe la table Pseudo/Rôle/Statut à une fiche alimentée par le GET utilisateurs,
avec avatar officiel, pseudo, rôle, statut et actions Activer/Désactiver.
Le GET résumé alimente les segments Total/Actifs/Désactivés/Nouveaux. Les
compteurs et valeurs affichés viennent des réponses API courantes.
Les états peu fournis gardent une surface de panneau proche des références sans
ajouter de lignes fictives. Le détail Modération conserve tous les champs et
actions réels dans un dialogue desktop compact à défilement interne.
La création d’annonce masque les onglets d’historique non pertinents et place
Annuler/Créer dans le pied du dialogue; en édition, les onglets de traçabilité
restent disponibles. La Boutique garde le CTA Ajouter un article dans le
panneau catalogue. Sur l’accueil Admin, les KPI forment une bande segmentée.

La passe desktop rapproche aussi l’intensité du fond brique des références,
retire sur l’accueil le kicker et le sous-titre absents de la maquette, agrandit
son titre, et réserve plus de hauteur aux panneaux inférieurs. La fiche
Utilisateurs prend une largeur proche de la table pour rendre son aperçu lisible.
Sur l’accueil, l’écart entre le titre et la bande KPI est resserré, et le contenu
commence avec un inset supplémentaire de 0,45 rem selon la référence.
Les titres Tirages, Utilisateurs et Annonces reprennent les libellés courts des
références. Les actions Voir/Modifier des annonces restent alignées à la rangée.
Les rôles Utilisateurs sont localisés selon le contrat backend actuel (ADMIN ou
VIEWER, affiché « Utilisateur » en français); l’interface ne filtre ni ne
présente de rôles qui n’existent pas dans l’enum Prisma. La table ne montre que les
trois colonnes de la référence; la fiche utilise les champs disponibles et
aucune donnée d’activité, points ou e-mail n’y est ajoutée.
les valeurs de la maquette ne sont pas simulées. Les ajustements sont limités au
desktop à partir de 901 px et restent à confirmer par des captures après build.

Sur Annonces, six segments KPI d’environ 94 px affichent les icônes et comptes
de statuts issus de la collection GET; ils gardent leur filtrage par statut. Une toolbar séparée
place Nouvelle annonce, recherche et période sous cette bande.
Modération reprend une bande KPI calculée sur le GET et une composition liste +
aperçu en deux colonnes. Les filtres de statut sont présentés en segments comme
dans la référence. La cible de liste est l’identifiant de session/flux quand le
DTO la fournit; le contrat Admin ne fournit pas le pseudo de la cible. La sélection n'ajoute pas de requête; le CTA d'aperçu
ouvre le détail complet dans le dialogue existant. Le champ fourni par l’API est
libellé « Type / motif » et reste unique; la date Reçu le bénéficie d’un espace
de défilement avant le pied fixe.

Sur les routes Admin Tirages, Annonces, Modération et Utilisateurs, le main
desktop reste borné à la hauteur de la fenêtre; les longues listes et le détail
sélectionné défilent dans leurs propres panneaux. Les KPI continuent de refléter
la collection complète chargée depuis le GET, même lorsque la liste est plus
longue que sa zone visible. La modale de création d’annonce conserve sa hauteur
et ses actions, avec une largeur et un alignement desktop rapprochés de la
référence.

Sur l’accueil Viewer desktop, la bande KPI remonte sous le titre, le premier
rang de cartes commence plus haut, le fond brique est assombri et les titres de
page et de panneaux sont agrandis. Ces règles sont limitées aux viewports desktop.
Les dates de l’activité utilisent les dates réelles des transactions et un
libellé relatif localisé, tel qu’« Aujourd’hui », « Hier » ou « Il y a 2 jours ».
Sur `/dashboard`, après déplacement du H1 dans la topbar, les deux rangées de
panneaux gardent leurs hauteurs minimales de référence (environ 296px et 278px).
À partir de 1600×1000, elles se partagent la hauteur disponible pour remplir le
viewport sans défilement de page; le CTA de grattage mesure environ 216×41px et
« Mon compte » est ancré au bas de l’aside desktop par son lien de route. Ces
ajustements n’affectent que le desktop et ne modifient ni les données ni
l’action de grattage.
Les aperçus de cartes à gratter de l’accueil sont dessinés en CSS pour suivre
les cartes violettes de la maquette; seul le wordmark Skkup provient du fichier
de marque officiel. Le ticket doré reste réservé à la fenêtre de grattage.
Sur Extension, la répartition verticale vise environ 1,17:1 et les titres et
descriptions sont agrandis. Les libellés de navigation Viewer desktop passent à
une seule ligne avec une taille adaptée à la largeur du rail; le pseudo seul
reste à droite de la cloche et les actifs officiels restent inchangés. Son
déclencheur conserve le style du shell Viewer/Admin dans `dashboard-shell.css`,
sans bordure décorative, avec un focus clavier piloté par les tokens du dashboard.
La vitrine applique le style public du déclencheur commun défini dans
`account-menu.css`; le panneau et les actions du menu restent partagés. Compte
affiche le solde français avec séparateurs de milliers et la date d’inscription
en format long localisé.

Utilisateurs affiche son titre localisé dans la barre supérieure, puis ses
quatre KPI dans un ruban segmenté sur desktop. La table ne montre que pseudo,
rôle et statut; le panneau du profil sélectionné contient ces faits et les
actions existantes de changement de statut. La recherche reste visible; les
filtres rôle/statut valides se trouvent dans un menu replié accessible au
clavier. La fiche montre aussi le solde de points, le nombre de cartes à
gratter, de tickets de tirage et la série de connexion, uniquement à partir
des champs renvoyés par la liste Admin et avec les nombres localisés. À partir
de 901 px, la zone prend la hauteur disponible, la liste longue défile dans
son panneau et aucun défilement de page n'est requis.

Les KPI Tirages sont calculés sur le GET courant et suivent les catégories
Total/En cours/Planifiés/Terminés. « Planifiés » distingue les tirages ouverts
dont la date d’ouverture est future; « Terminés » regroupe les états clôturé et
résultat publié. Le tableau reprend N°/Titre du tirage/Date/Statut/Lots/Actions;
la colonne N° rend l’identifiant fourni par l’API. Les fixtures de référence
peuvent fournir des IDs numériques illustratifs, mais le produit n’en calcule
pas à partir d’un UUID. Le CTA « Nouveau tirage » ouvre
un dialogue qui utilise le DTO `TirageAdminInput` et le helper `creerTirage`
existants, avec les dates, le SHA-256 d'engagement et un lot associé requis par
le contrat. Après succès, la liste est rechargée depuis le GET. La fixture QA
peut fournir des lignes de référence synthétiques; aucune n'est ajoutée au
produit. Le shell topbar ne fournit pas les libellés de connexion et de dernière
mise à jour de la maquette, donc aucun statut ou horodatage n'est simulé.

La Boutique Viewer contraint les illustrations officielles cadeau et coupon à
leur rangée dédiée, sans recouvrir le titre ni le prix. Le visuel du détail est
contenu dans sa boîte et le CTA d’échange reste entièrement visible sans scroll
interne. « À jour » apparaît uniquement après le succès du GET profil, catalogue
et historique; un échec montre l’état d’interruption.

Le Viewer Tirages desktop reprend la maquette liste/détail: illustration de lot,
statut et échéance dans l’en-tête, sections distinctes « Lots du tirage » et
« Participer au tirage », et six lignes visibles dans la liste. Le statut du
shell reflète le dernier GET réel des tirages et est revalidé périodiquement,
au retour de focus et à la reconnexion. Les échéances visibles utilisent les
jours calendaires Europe/Paris et le CTA reprend « Participer ». Sur desktop,
le détail aligne les blocs Lots et Participer au début de la colonne et omet la
ligne fournisseur absente de la référence. Le Viewer
Règlement conserve les douze
articles canoniques et leur texte; son sommaire laisse cinq entrées entièrement
visibles avant le défilement interne. Son état « À jour » vient d’un GET profil
réussi et reste en erreur après un échec. L’accueil répartit les panneaux
inférieurs dans une proportion proche de 58,5/41,5 et réserve une marge au CTA
Gratter dans le viewport desktop. Le sous-titre reprend « Gratte une carte et
tente de remporter des récompenses ! ».

Sur les pages Viewer desktop, un gradient bleu-violet multi-stop à 40 % ajuste
le fond brique horizontalement selon les échantillons RGB de la maquette, sans
altérer les logos et icônes officiels. L’illustration laptop de l’Extension
est agrandie dans son cadre sans modifier la géométrie des quatre panneaux; le
panneau de génération place son CTA sous l’instruction comme dans la maquette.
Les cartes à gratter de l’accueil utilisent un bord dentelé dessiné en CSS et
le pictogramme officiel dans la zone argentée; le ticket d’état vide et les
illustrations de tirages sont agrandis selon les proportions de référence. Le
split Tirages desktop est borné à la hauteur normalisée de la référence. Le
KPI « Tickets acquis » de Récompenses affiche le total et l’unité, sans panneau
inférieur redondant ni mention « obtenus » dans la pastille.

Dans Récompenses, un gain Classic de type ticket crée une nouvelle carte à
gratter Classic. Le centre recharge alors l’inventaire pour afficher la carte
bonus immédiatement; les tickets de tirage Premium gardent leur parcours dédié.

Sur le Viewer desktop, le titre localisé de la route courante est affiché à
gauche dans la barre supérieure, tandis que les notifications et le menu du
compte restent à droite. Le titre du contenu est masqué uniquement à partir de
901 px pour libérer la hauteur des panneaux; le titre de page reste présent sur
les écrans plus étroits. Les titres proviennent des libellés localisés du shell
Viewer et ne changent pas le contenu propre à chaque route.

Conformément à la décision produit la plus récente, aucune page Viewer n’affiche
un statut « À jour » ou de fraîcheur dans son interface. Les mécanismes de
revalidation des données restent actifs et continuent de traiter les erreurs;
seul leur indicateur visuel est masqué.

Pour la baseline desktop 1920×1080, le formulaire Compte réserve davantage de
hauteur à la confirmation et aux actions; la liste Tirages adapte sa hauteur au
viewport et réduit légèrement ses lignes pour garder les six tirages entiers.
Le sommaire du Règlement borne son viewport à cinq articles complets avant le
scroll interne. Le point de connexion vert propre à l’Extension est masqué avec
les autres indicateurs de fraîcheur.

Les panneaux de détail Tirages desktop s’étirent sur la largeur de la colonne;
le contenu Lots/Participer conserve un espacement rapproché et une échelle qui
réduit le vide inférieur à 1920×1080. Les cinq premières entrées du sommaire
Règlement restent entières, sans aperçu de la sixième; le formulaire Compte
réduit les espaces internes pour que tous ses champs et actions restent visibles.

## Modales Admin et parcours détaillés

Les modales d’édition d’article et d’import de codes de `/admin/shop` utilisent
les fondations partagées Admin (`skuup-admin-modal-backdrop` et
`skuup-admin-modal`) afin d’avoir le même voile, le même gradient opaque, la
bordure violette et le défilement interne que les autres dialogues Admin. Les
champs de formulaire reprennent aussi les surfaces sombres et les bordures du
thème; les règles locales de la Boutique Viewer ne s’appliquent qu’à cette
route Viewer.
La matrice des six références et les parcours de consultation détaillée connus
sont consignés dans [`../reports/frontend-modal-audit-20261202.md`](../reports/frontend-modal-audit-20261202.md).
Cette documentation ne change pas les panneaux Viewer intégrés aux maquettes.
La passe de vérification Admin, ses limites de tests et ses actions détaillées
sont précisées dans le rapport référencé.

Les CTA Viewer « Voir tout l’historique » de la Boutique et « Voir l’activité »
de l’accueil ouvrent des modales accessibles avec défilement interne; leurs
blocs de résumé restent sur la page. Les dialogues partagent le composant
`ViewerDialog` et son thème sombre à bordure violette. Les actions d’achat, de
révélation, les appels API et les autres panneaux Viewer conservent leurs
parcours existants.

Les boutons et fermetures des dialogues Viewer rendus dans `document.body`
reçoivent aussi le style néon transparent partagé, même lorsqu’ils sont hors
de la racine du dashboard. Le popover Notifications reste un menu et conserve
son apparence dédiée; le bouton de fermeture des toasts et le retry de Compte
Viewer sont couverts comme actions du dashboard. Les styles de vitrine/public
ne sont pas concernés.

Dans la modale « Voir l’activité », les montants utilisent le token clair du
thème dashboard, conformément à la référence; cette règle est limitée au
dialogue et conserve l’icône officielle des points.

Les dialogues de consultation annonce et détail tirage gardent des titres marqués,
des champs et métadonnées séparés par des lignes, des sous-panneaux en grille et
un stepper explicite. La liste du dialogue « Voir l’activité » définit aussi son
propre layout, car le rendu en portal ne reçoit pas les sélecteurs scoped au
contenu de la page d’accueil. La QA visuelle finale doit être faite après le
prochain rebuild Docker.

Les titres des dialogues Admin d’ajout/modification et d’import d’articles,
et d’édition d’annonce utilisent également la hiérarchie
commune `.skuup-admin-modal-title`, afin de correspondre aux titres de création,
d’édition et de consultation des tirages. Les tests ciblés couvrent la règle de
style partagée; la vérification finale du rendu reste à effectuer après rebuild.

Dans la modale détail Tirages, les trois étapes de progression sont empilées en
lignes pour conserver la largeur nécessaire aux libellés, sans couper les mots.

Le panneau de détail Signalements reste dans la page master/detail. Son CTA et
la modale redondante ont été supprimés à la demande du propriétaire; les boutons
de traitement et d’ignorance restent dans ce panneau.
## Pages publiques, règlement et identité visuelle

La vitrine 1920 × 1080 utilise les PNG de coffre et de courbes lumineuses validés dans `public/assets/marketing/hero/`. Les cartes de la deuxième section centrent leurs métriques et n’ajoutent aucun cercle bleu autour des icônes. Les pages Connexion et Inscription conservent leur composition, avec une échelle adaptée au grand écran.

La vitrine affiche le règlement dans un document continu en modal. Le panneau d’acceptation à l’inscription réutilise le document sans fond interne, avec alignement à gauche et barre de défilement violette. L’affichage du règlement du dashboard reste séparé.

Le panneau du menu de compte et son style de base public sont définis dans
`src/app/account-menu.css`, chargé depuis le layout global. Le déclencheur et
son libellé Viewer/Admin conservent leurs règles propres au shell dans
`src/app/dashboard-shell.css`. Les parcours publics de contact, vérification
d’adresse et récupération du mot de passe utilisent le thème vitrine et les
fenêtres de succès ou d’erreur Skkup.
