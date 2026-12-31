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

Les versions exactes de `next` et `eslint-config-next` sont maintenues alignées
sur 16.5.3; `sharp` est verrouillé à 0.35.5 dans la dépendance de développement
et dans `overrides`. Le `package-lock.json` fait foi pour l’installation
reproductible. Pour vérifier les avis publiés sur le graphe frontend courant,
exécuter `npm audit` depuis ce dossier.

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

La page admin Partenaires ouvre la création et la modification dans une modale
du thème partagé. La suppression passe par une confirmation qui explique que
les lots associés seront conservés et dissociés du partenaire. Sur la vitrine `/partenaires`,
le message d’état vide est centré lorsque aucun partenaire n’est publié. La page
publique expose uniquement les partenaires publiés par
l’administration. Tant qu’aucun partenaire n’est publié, la page affiche un
état vide et un lien de contact vers `contact@skkup.fr`. La navigation de
l’accueil relie Tableau de bord, FAQ, Partenaires et Boutique avec des
séparateurs violets. Dans `/admin/partners`, un administrateur peut créer un
partenaire en brouillon, modifier son nom, son URL de logo ou son site web, puis
le publier
ou le retirer de la vitrine. La publication (`publie`) reste distincte de
l’état métier `actif` utilisé pour les lots et sponsors. La suppression appelle
`DELETE /admin/sponsors/:id`; après succès, la liste est mise à jour sans
rechargement.
Les champs nom et URL du formulaire modal utilisent
`.skuup-admin-input`, pour garder bordure, fond, dimensions et focus visibles.
Dans `/admin/partners`, le titre utilise la topbar partagée du dashboard, sans
pictogramme ni titre doublé dans le contenu. Comme sur les autres routes, le
CSS partagé le masque aux viewports de 900 px et moins. Le bouton d’ajout est
aligné à droite du titre de la liste. Sur desktop, le panneau
occupe la largeur disponible et contient un scroller pour la liste; la page ne
s’allonge pas avec les partenaires. Quatre indicateurs résument le total, les
partenaires publiés, les brouillons et les lots associés. Ils utilisent les icônes Skkup déjà
disponibles et affichent une valeur indéterminée tant que la liste n’est pas
chargée. Les cellules partenaires gardent une hauteur stable et la liste longue
défile dans son bloc sur desktop comme sur mobile. Les noms longs sont limités à
deux lignes avec une ellipse visuelle; leur libellé complet reste accessible et
disponible au survol. Sous 360 px, le titre et le bouton d’ajout s’empilent dans
l’en-tête du panneau pour garder le libellé lisible. Les actions d’édition et de
suppression restent accessibles.

La modale admin Partenaires accepte aussi un site web HTTPS facultatif. Sur
`/partenaires`, le logo ou l’icône Skkup de remplacement ouvre ce site dans un
nouvel onglet avec un nom accessible; les URL non HTTPS ne sont rendues en
lien. Les icônes KPI de l’accueil Admin, des annonces, tirages, lots,
utilisateurs, signalements, audit et partenaires reprennent les dimensions
partagées avec le dashboard Viewer, sans médaillon ni fond derrière l’image.
Leur ratio est préservé avec `object-fit: contain`, et les images Next
demandent une source adaptée à leur taille affichée.

Dans Mon compte Viewer, « Voir les conséquences » ouvre une modale avant la
suppression. Le texte détaille la perte du profil, des points, des tickets,
des cartes à gratter, du parrainage et des accès liés, ainsi que les historiques
qui peuvent être dissociés ou conservés temporairement selon leur finalité.
La demande utilise `DELETE /auth/account`. Le bouton de suppression doit être
maintenu trois secondes à la souris, au tactile, avec Espace ou Entrée; un
relâchement, une sortie du bouton, une annulation ou une perte de focus
interrompt le décompte. Le serveur bloque sans mutation les suppressions liées
à une fraude ouverte, un tirage non réalisé, une remise de lot en cours ou une
référence administrative. Après succès, la session est supprimée et le viewer
est redirigé vers la connexion avec un message de succès.
La page Partenaires réutilise le header et le fond brique de l’accueil. Son
contenu reprend le repère horizontal du hero, avec des marges adaptées à la
hauteur disponible et un état vide plafonné à 42rem. Sur desktop, le panneau
utilise la largeur disponible et la longue liste défile à l’intérieur du bloc.
Dans la navigation publique, les liens Tableau de bord et Boutique pointent
vers `/connexion` pour les visiteurs et pendant la vérification initiale de la
session; ils pointent vers `/dashboard` et `/dashboard/boutique` après
confirmation d’un profil authentifié.

Le lien Contact du pied de page ouvre directement le client de messagerie avec
`contact@skkup.fr` comme destinataire. Le site ne propose plus de page ni de
formulaire Contact.

Depuis `/connexion`, « Mot de passe oublié » s’ouvre en place dans une modale
accessible: l’URL reste `/connexion`, et la page de récupération n’est pas
rendue en parallèle. En accès direct, `/mot-de-passe-oublie` redirige vers
`/connexion?modal=mot-de-passe-oublie`, où le formulaire ouvre le même dialogue.
Le bouton de fermeture ou le retour à la connexion enlève le paramètre de modal.
Les accès directs à `/faq`, `/confidentialite`, `/reglement` et
`/conditions-generales` redirigent vers l’accueil avec `?modal=…`; la vitrine
ouvre la modale correspondante. Les navigations internes FAQ/confidentialité
continuent d’utiliser les routes interceptées Next.js. Les routes légales
datées redirigent elles aussi vers la modale correspondante et ne rendent pas
de page d’archive autonome; les routes de vérification et de confirmation
d’e-mail et le transfert du jeton de réinitialisation restent transactionnels.
Le slot `@modal/default.tsx` couvre les chemins non-interceptés sans catch-all
susceptible de capturer des routes API ou des métadonnées.
Depuis la modale Confidentialité, « Lire le règlement du jeu » ouvre la modale
du règlement sur l’accueil, sans présenter une page autonome.
Le dialogue bloque le défilement de fond, garde le focus au clavier et se ferme
avec Échap, le bouton fermer ou un clic sur le fond.
Dans la modale de récupération, le dialogue épouse le formulaire sans carte
lumineuse intérieure; l’accès direct à `/mot-de-passe-oublie` redirige vers la
connexion et ouvre ce même dialogue.
Sur un viewport court, le contenu de récupération s’aligne en haut du dialogue
et peut défiler dans la modale, afin que son titre reste visible; cette règle
est limitée au reset intercepté et ne change pas l’alignement des autres pages.
Le lien de réinitialisation ouvre une modale plus étroite qui épouse le formulaire
de nouveau mot de passe sans carte intérieure ni hauteur vide. Son cadre ne
défile que si le formulaire dépasse la hauteur disponible. Le règlement vitrine
est rendu au niveau du document pour rester au-dessus des ancêtres de la page.
Dans la FAQ ouverte en modale, le cadre et l’en-tête suivent la structure des
modales Règlement et CGU. L’en-tête, l’introduction et le lien de retour restent
fixes; seule la liste des questions défile avec la scrollbar violette partagée.
Aux viewports mobiles de faible hauteur, l’espacement du cadre, de l’en-tête, de
l’introduction et du retour se compacte pour préserver au moins 120 px utiles à
la liste à 320 × 360 px.
Le règlement ouvert depuis la vitrine garde aussi son cadre, son en-tête et son
pied fixes pendant que le document défile. Le contrôle de molette par sections
de la page d’accueil laisse les événements hors de son contenu principal aux
modales, afin que leurs zones de défilement natives restent utilisables.
Dans la modale des documents légaux de `/inscription`, seul le panneau du texte
défile. Le dialogue occupe la hauteur disponible sans min-height imposée au
document, et ses marges, onglets et contrôles se compactent sur les écrans
étroits ou très bas. Le focus initial sur la case du règlement n’entraîne pas
de déplacement de la modale.

Sur l’accueil du dashboard Viewer, les illustrations des cartes à gratter
restent centrées dans leur zone sans décalage vertical négatif; leur conteneur
leur réserve un dégagement vertical pour que les cartes latérales inclinées ne
soient pas rognées, tout en gardant le défilement interne de l’inventaire. Dans
le bloc Cartes à gratter, la zone d’illustration utilise maintenant l’espace
restant au-dessus du CTA; les visuels gardent leur ratio natif de 1664 × 945 et
la disposition s’adapte à une, deux ou trois cartes disponibles. Une marge
verticale dans la zone réserve aussi la place nécessaire aux coins des cartes
latérales inclinées. Le CTA reste dans une ligne dédiée, sans défilement interne
pour l’atteindre. Dans Prochain tirage, le nom de chaque lot utilise un corps
plus lisible et se replie naturellement sans masquer la fin du texte, y compris
sur les viewports étroits.
Quand Activité récente est vide, le bloc affiche son message, sa description et
le lien d’association à l’extension sans icône décorative. Les icônes présentes
sur les lignes d’activité renseignées restent affichées.

Le hook de session de visionnage n’envoie qu’un heartbeat HTTP à la fois. Si
une réponse prend plus longtemps que l’intervalle, les échéances intermédiaires
sont ignorées et l’envoi reprend au prochain intervalle après la réponse.

Les boîtes de dialogue utilisent les tokens `--dashboard-modal-*` de
`src/app/design-tokens.css` pour l’overlay, le flou, les espacements, la hauteur
maximale, les boutons de fermeture et le focus visible. Les dialogues publics
FAQ/récupération, le règlement vitrine et le consentement d’inscription partagent
la frame `.skuup-public-modal`; leurs wrappers et contenus restent spécialisés.
`PopupAuth` place également le focus dans son dialogue, confine Tab et
Maj+Tab à ses contrôles, ferme avec Échap et rend le focus à son déclencheur.
Pour les retours des formulaires d’authentification, `ParcoursEmailPublic` et
`FormulaireAuth` capturent le submitter avant de désactiver le formulaire
pendant la requête; le popup lui rend le focus après fermeture. Les autres
usages de `PopupAuth` restaurent le focus capturé à l’ouverture, avec la cible
explicite lorsqu’elle est fournie.
Quand il apparaît au-dessus d'un dialogue public, seul le dialogue qui détient
le focus traite Échap et Tab.
Les dialogues Viewer/Admin conservent leurs composants et hooks dédiés. La
confirmation d’achat Viewer, le grattage, les annonces et les confirmations
Admin consomment les mêmes valeurs communes tout en gardant leurs surfaces ou
contenus métier distincts. Sur `/admin/shop` et `/admin/raffles`, Annuler ferme
la confirmation sans appeler l’API; Confirmer déclenche le même appel que
l’ancienne boîte native et conserve les messages, permissions et rafraîchissements.
Dans une confirmation imbriquée (exécution Raffles depuis le détail), seul le
dialogue qui détient le focus traite Échap/Tab; la confirmation apparaît au-dessus
du détail et la fermeture restitue le focus au contrôle qui l’a ouverte.

## Design system

Les tableaux de données Viewer et Admin partagent les tokens
`--dashboard-table-*` pour l'espacement des cellules, la densité, les en-têtes,
les séparateurs et les états de survol/sélection. Les colonnes et actions
restent propres à chaque domaine; sur mobile, les vues conservent leurs cartes
ou leur défilement interne accessible. Dans le cockpit Admin, le texte des
lignes tabulaires utilise les tailles partagées du Viewer et les valeurs
longues sont tronquées sur une ligne pour maintenir l'alignement des colonnes;
la donnée complète reste présente dans le DOM. Les règles de taille KPI
ciblent les classes de valeur dédiées afin d'éviter d'agrandir les textes de
tableau par une correspondance partielle du nom de classe. Sur desktop, les
lignes remplies gardent leur hauteur tokenisée même quand le panneau dispose
d'une grande hauteur; l'espace restant demeure dans le bloc de liste.
Sur `/admin/announcements` à partir de 1600 px, la rangée de 52 px et sa cellule
sélectionnable de 50 px contiennent les boutons d'action partagés sans
chevauchement ni débordement; le contrôle Chromium couvre aussi les formats
intermédiaires et mobile.

Le bloc logo Viewer suit la règle shell réellement calculée sur `/admin`. Ses bornes d’image suivent celles de l’Admin: 12 rem sur desktop, 6 rem entre 561 et 900 px, puis 10 rem à 560 px et moins. Les paramètres Next Image restent communs aux deux espaces.

Les icônes d'interface sont servies par le registre
`src/components/ui/SkkupIcon.tsx`; les 52 sources néon V1 sont dans
[`public/assets/dashboard/icons/`](public/assets/dashboard/icons/). La pièce
`points.png` est conservée comme source sans modification dans
[`public/assets/icons/ui/`](public/assets/icons/ui/); son dérivé WebP est servi
dans les emplacements d'interface de 17 à 48 px. Les deux illustrations
Extension du lot propriétaire sont servies depuis
[`public/assets/dashboard/illustrations/`](public/assets/dashboard/illustrations/).
L'illustration de récompense qui figurait auparavant dans ce dossier a été
retirée du runtime le 2026-11-03; les vues récompenses utilisent le pictogramme
`scratchCard` et les visuels propres aux cartes.
Le pictogramme `draws` est partagé par les navigations Viewer et Admin. `points.png`
est la source de monnaie fournie avec son emblème S déjà intégré et reste
inchangée. Le pack V1 apporte 53 PNG sources, dont `points.png`; les 52 autres
sont copiés sans retouche dans le dossier officiel des icônes dashboard. Les aliases du registre
réutilisent ces sources lorsqu'elles décrivent le même motif. Le catalogue
public `/streams` et son bouton favori ont été retirés; aucun lien ne dirige
vers cette ancienne page. La
série utilise `trendingUp`, et les accents décoratifs et la FAQ utilisent
`activity`. Les anciens PNG remplacés ont été supprimés; `points.png` reste la
source haute résolution du dossier UI et `points-128.webp` est son dérivé
runtime.
Les empreintes de cache sont transmises en paramètre `?v=` aux sources de
`next/image`. Les dérivés WebP `points-128.webp`, `calendar-128.webp` et
`card-stack-128.webp` sont
servis directement sans transformation serveur; les autres icônes suivent le
chemin d’optimisation Next décrit par leur composant.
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
Quand la hauteur desktop disponible descend à 1000 px ou moins, le détail du
compte devient la zone de défilement interne; l’action de statut reste sous le
panneau sans masquer les tickets de tirage ni la série de connexion. Les petits
écrans gardent leur mise en page et leurs règles de défilement dédiées.
Sur la page Admin Modération desktop, les KPI commencent près de la topbar et
la grille liste/détail occupe la hauteur restante, y compris lorsque le GET
renvoie zéro alerte. À partir de 1600 px, la règle de route cible directement
le contenu Admin afin de primer sur la grille desktop générale, puis répartit
la page en rangée KPI et workspace extensible. Les panneaux liste/détail gardent
la même hauteur et les données longues défilent à l'intérieur de leurs panneaux.
Les statuts de signalement sont des boutons de filtre exclusifs dans un groupe
nommé, avec `aria-pressed` pour exposer le filtre actif. Ils restent des boutons
navigables avec Tab, sans sémantique d’onglets ni panneaux associés. Leur
apparence utilise `.skuup-admin-neon-filter`, comme les autres filtres Admin.
Sur mobile, la liste et l’aperçu restent dans le workspace; chaque zone longue
se défile dans son panneau jusqu’aux actions du signalement, sans défilement du
document.
Le smoke Playwright `e2e/admin-moderation-filters.spec.ts` vérifie le clavier,
le filtrage et les viewports 1920×1080, 1920×953 et 390×844 avec des fixtures.
`e2e/admin-shared-routes-viewport.spec.ts` rend `/admin`, Annonces, Utilisateurs,
Tirages, Boutique, Partenaires, Signalements et la redirection `/admin/lots` aux
mêmes viewports et refuse tout débordement horizontal ou vertical du document.
Il vérifie aussi la séparation des six KPI Annonces à 1024 px, l’accès au dernier
partenaire dans la liste défilante et l’accès aux actions de modification, ainsi
que le scroll interne du détail Modération sur mobile. Ces parcours interceptent
les API en local et ne modifient pas de données métier. Le port frontend est
celui de `QA_PORT` (3000 en Docker local, 3210 dans les shards CI); seules les
requêtes GET/HEAD y passent.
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
Le favicon HTML utilise le fichier ICO 64 × 64 px de `public/assets/brand/marks/`
pour limiter le transfert d’icône à 7,5 Ko. L’icône Apple conserve son PNG
1254 × 1254 px; le logo Organization des données JSON-LD conserve le PNG haute
résolution dédié à la recherche. Next.js sert statiquement ces actifs depuis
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
solde de points dans l’en-tête du catalogue, le catalogue paginé, les limites
d’achat et l’historique. Le catalogue et le panneau de consultation partagent
l’espace vertical libéré par la rangée KPI supprimée et conservent leur défilement
interne et leur pagination. Sur desktop, le catalogue occupe la colonne gauche;
consultation et historique sont empilés à droite avec une largeur commune. Le
montant du solde reste visible dans un bloc compact sans libellé visible. Sur mobile,
la page reste confinée au viewport et le catalogue, le détail et l’historique gardent
leurs zones de défilement internes. À 480px et moins, le détail compacte l’image à côté
du titre et du prix, garde le bouton d’achat visible et masque la description. Les
notifications restent superposées sans redimensionner la page. L’achat demande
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

Dans `/admin/shop`, les libellés de pagination du catalogue et des achats sont
centrés entre les boutons Précédente et Suivante, avec un espacement utilisant
le token partagé de séparation des colonnes. Les deux contrôles restent alignés
sur desktop et sur écran étroit.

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
majuscules. Le lien de parrainage reçu par e-mail crédite 15 points au parrain
et 15 points à la personne qui s’inscrit avec ce lien. Ces récompenses sont des
points, pas des tickets. Le code est récupéré
depuis l’API à l’ouverture de Mon compte et n’est pas stocké localement. Les
retours d’échec de chargement ou de copie apparaissent dans une notification
temporaire. Ces fonctions nécessitent une session authentifiée pour afficher
son propre code et le presse-papiers du navigateur pour le copier.

La page « Mon compte » regroupe maintenant le profil, le solde courant, la date
d’inscription, la série actuelle, le code de parrainage et le lien vers la
gestion de l’extension dans la colonne de gauche. La colonne droite affiche les
statistiques cumulées depuis la création du compte via `GET /me/account-summary` : temps et sessions de visionnage validés, meilleure
série, tickets de tirage, cartes à gratter obtenues et grattées, achats boutique
et filleuls. Le cumul de points gagnés n’est pas affiché, car les dépenses et
ajustements ne se confondent pas avec le solde courant. Les erreurs de stats
conservent la distinction avec une valeur nulle et proposent un nouvel essai.

Le bouton « Modifier mes informations » ouvre une modale accessible qui traite
une seule action à la fois. Le changement d’e-mail demande le mot de passe
actuel et envoie un lien à la nouvelle adresse via `POST /auth/email-change/request`; la page `/confirmer-changement-email`
confirme le jeton via `POST /auth/email-change/confirm`, et l’adresse en vigueur
ne change qu’après confirmation. Le fragment contenant le jeton est retiré de
l’URL avant l’hydratation et le traitement. Une demande en attente affiche les
deux adresses et permet `POST /auth/email-change/resend` ou
`DELETE /auth/email-change/cancel`. Le
changement du mot de passe conserve le flux et les exigences existants; il
révoque les autres sessions et appareils associés, puis l’utilisateur doit se
reconnecter. Sur viewport réduit, la page reste contenue dans le shell du
dashboard et les panneaux longs défilent indépendamment.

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
standalone inclut Sharp pour le traitement local des images. Exception ciblée
pour les pictogrammes points, calendrier et pile de cartes: le client reçoit
directement leurs dérivés WebP 128 × 128 (`points-128.webp`, 8 140 octets;
`calendar-128.webp`, 11 836 octets; `card-stack-128.webp`, 15 104 octets). Cela
évite les transformations froides des sources PNG de 1254 × 1254 par le serveur
d’images Next. La pile de cartes affichée à 120 px est livrée directement, donc
elle n’utilise pas d’attribut `sizes` destiné à l’optimiseur Next. Les PNG
restent conservés; les dérivés sont recalculables depuis celles-ci avec Sharp.
Points et calendrier utilisent `webp({ quality: 95,
effort: 6 })`; la pile de cartes utilise `webp({ lossless: true, effort: 6 })`
après réduction. Les fichiers générés sont contrôlés par leur taille, leur
empreinte SHA-256 et les tests du registre avant utilisation.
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
gauche; sur desktop, le bouton « Créer mon compte » (et son libellé anglais)
se place à leur droite, puis passe sous le texte sur mobile. Ce CTA inférieur
est uniquement textuel, sans icône; le lien `/connexion` et son style de bouton
restent inchangés. Le pied de page reste centré et la dernière section ne garde
pas de réserve verticale après lui. À partir du breakpoint desktop, sa hauteur
libre est répartie avant le CTA, tandis que le premier bloc garde son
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

Le hero de l’accueil utilise deux calques de 1740 × 904 : les courbes lumineuses
`hero-light-curves-generated-v1.webp` et le coffre `treasure-hero-integrated-shadow-v3.webp`,
référencés dans `src/app/page.tsx`. Le WebP du coffre est généré depuis le PNG
approuvé `public/assets/marketing/hero/treasure-hero-integrated-shadow-v3.png`
avec Sharp 0.35.4, qualité 75 et alphaQuality 100. Il conserve le canal alpha,
pèse 63 612 octets contre 807 782 pour le PNG source et est servi directement
avec `unoptimized`; il ne passe plus par la transformation froide de `/_next/image`.
Les assets statiques versionnés reçoivent `Cache-Control: public, max-age=31536000,
immutable`, et le Dockerfile copie `frontend/public/` dans l’image de production.

Après `npm ci`, régénérer la version courante avec `npm run generate:home-hero`.
Le script exige une source PNG versionnée, 1740 × 904 avec alpha, et accepte
`HOME_HERO_ASSET_VERSION` comme entier positif; sa valeur par défaut est `3`.
Pour préparer une nouvelle illustration, ajouter d’abord son PNG versionné, puis
lancer `HOME_HERO_ASSET_VERSION=4 npm run generate:home-hero`. Avant livraison,
mettre aussi à jour la référence de `src/app/page.tsx`, l’en-tête immuable de
`next.config.ts` et les chemins vérifiés par `next.config.test.ts`. Ne pas
remplacer un asset déjà publié sous le même nom immuable. Après toute nouvelle
conversion, vérifier le rendu, l’alpha et le poids. Cette optimisation concerne
uniquement le calque du hero; elle ne modifie pas les autres images, ne prouve
pas le cache navigateur chaud et ne promet pas une amélioration du LCP, qui
reste une image distincte.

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

Le fond partagé `public/assets/marketing/backgrounds/vitrine-neon-brick.webp`
utilise un cache navigateur d’un an (`max-age=31536000, immutable`). Ses quatre
références CSS portent `?v=` suivi des huit premiers caractères du SHA-256 du
fichier. Après remplacement du WebP, recalculer l’empreinte avec
`shasum -a 256 public/assets/marketing/backgrounds/vitrine-neon-brick.webp`,
mettre à jour les quatre URL CSS et conserver la règle de cache limitée à son
chemin source dans `next.config.ts`.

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
au lieu d’un padding sur le panneau racine. Les routes utilisent un shell borné
à la hauteur disponible et laissent les longues collections défiler dans leur
zone dédiée. Sur Annonces entre 901 et 1599 px, les six KPI restent séparés de
la toolbar dans une grille de trois colonnes et deux rangées.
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
Sur `/inscription`, le champ facultatif de parrainage précède le formulaire
avec un espacement de 20 px avant le champ Pseudo, aligné sur l’intervalle entre
les autres groupes de champs. La page `/connexion` ne reçoit pas cet espacement
supplémentaire.
Leurs styles restent isolés dans `src/app/auth/auth-pages.css`. Les deux pages
réutilisent le fond brique existant de la vitrine avec un voile sombre qui
préserve le contraste des formulaires.
Chaque page conserve un seul titre principal dans son introduction. Les titres
de l’introduction et du formulaire n’affichent pas d’icône de compte. Le bloc
introduction + formulaire est centré dans l’espace disponible sous l’en-tête,
horizontalement et verticalement quand le contenu tient dans le viewport. Sur
`/inscription`, la page reste limitée à la hauteur du viewport: si la fenêtre
est trop basse pour afficher tout le formulaire, seul le bloc formulaire défile
à l’intérieur. La phrase promotionnelle sur les streams n’est pas affichée sur
le formulaire d’inscription. Ses cinq indicateurs de mot de passe restent
présents dans une grille de trois colonnes et deux rangées, avec des libellés
qui peuvent se replier sur mobile. Tous les textes de l’introduction et les
champs du formulaire restent alignés à gauche. Les illustrations points et
ticket des bénéfices restent visibles.

La session n'est pas stockée par le frontend. `POST /auth/login` et
`POST /auth/register` ne renvoient pas le jeton de session, qui est posé dans
un cookie `httpOnly`, inaccessible au JavaScript de la page. L’inscription
renvoie aussi `emailVerificationSent` pour distinguer l’acceptation ou l’échec
du transport. Les requêtes
authentifiées utilisent `credentials: "include"` par l'intermédiaire de
`fetchAuthentifie()`. La déconnexion passe par `POST /auth/logout`. Dans l’en-tête de la vitrine, une déconnexion réussie remplace immédiatement le menu de compte par le CTA visiteur, sans rechargement manuel. Si la fermeture de session échoue, l’erreur est affichée à l’utilisateur, mais l’état local reste fermé car le serveur peut déjà avoir effacé le cookie; une nouvelle tentative de déconnexion ou une connexion reste possible. Si une page protégée reçoit une réponse `401`, elle redirige automatiquement vers la vitrine `/`; la page `/connexion` reste accessible explicitement pour ouvrir une session.
Au début de la déconnexion, le client annule uniquement les lectures protégées
`GET` et `HEAD` déjà en cours. Les mutations déjà envoyées (`POST`, `PATCH`,
`PUT`, `DELETE`) continuent sans être interrompues ni rejouées, car leur effet
côté serveur peut déjà avoir eu lieu. Les nouveaux appels protégés attendent le
résultat de la fermeture et ne sont pas rejoués après un succès, une erreur HTTP
ou une erreur réseau ambiguë. Cela évite les `401` tardifs du dashboard sans
risquer de répéter une mutation métier. Un `BroadcastChannel`
de même origine transmet les transitions aux onglets actifs, et un marqueur
sans donnée de compte dans `localStorage` les conserve pour les onglets endormis
ou ouverts après coup. Une connexion réussie rouvre les appels protégés. Le
canal et l’accès au stockage sont gardés côté navigateur; si les deux moyens
sont indisponibles, la protection retombe au contexte courant. Le marqueur
contient uniquement l’état `pending`, `closed` ou `open` et un identifiant de
transition, jamais le cookie, le jeton ou les identifiants de connexion. Un
marqueur `pending` porte son horodatage et expire au bout de 60 secondes en état
fermé, ce qui empêche un onglet orphelin de relancer des GET avec un cookie
potentiellement révoqué. L’utilisateur peut toujours ouvrir une nouvelle
session ou retenter le logout après une erreur terminale. Une réponse logout
tardive, qu’elle réussisse ou échoue, conserve l’état fermé, même si une
connexion a réussi entre-temps, car le contrôleur efface le cookie dans les
deux cas. Après une authentification valide, les nouveaux `401` restent
propagés normalement.
L’inscription affiche d’abord les textes officiels français du 26 décembre
2026 en HTML dans une modale accessible. Leur source structurée est
`src/content/legal-documents-2026-12-26.json`, et une empreinte de texte
normalisé vérifie que le contenu reste intégral. L’utilisateur doit accepter séparément les
CGU et le règlement, puis attester sur l’honneur de sa majorité et de sa
résidence habituelle en France métropolitaine (Corse comprise), en Guadeloupe,
Martinique, Guyane, à La Réunion ou à Mayotte. Le formulaire transmet
`accepteCgu`, `accepteReglement` et `attesteMajoriteResidence`; l’API refuse la
création si l’un des trois accords manque. L’API enregistre la référence
immuable de chaque texte et les dates d’acceptation, sans inventer d’historique
pour les comptes existants. Les routes `/reglement/2026-12-26` et
`/conditions-generales/2026-12-26` redirigent vers les modales correspondantes;
elles ne servent aucune page autonome. Les versions françaises font foi, y compris si les libellés de l’interface sont en
anglais. La politique de confidentialité s’ouvre dans une modale sur la page
d’inscription, sans nouvel onglet ni consentement supplémentaire.
Après création réussie, l’inscription reste sur `/inscription` et ouvre une
modale de vérification. La réponse `emailVerificationSent` distingue une
demande acceptée par le transport d’un échec d’envoi; elle ne confirme pas la
remise du courriel. La modale peut être fermée puis rouverte depuis la page.
Dans le modal, seul le contenu du règlement défile: son viewport interne utilise
la scrollbar violette commune aux listes Viewer, tandis que l’en-tête et les
commandes d’acceptation restent fixes.
Le scénario Playwright d'inscription simule aussi `GET /me` après création et
vérifie l’état de vérification dans la modale sans changer l’URL. Le cookie de
session est conservé après la création.

Le contrat complet est décrit dans `docs/04-api-contract.md`.

Les parcours email sont accessibles sur `/verifier-email` et
`/reinitialiser-mot-de-passe`; l'ouverture du lien de réinitialisation capture
le fragment avant de le retirer de l’URL, puis redirige vers `/connexion` et
ouvre la modale de nouveau mot de passe. Le formulaire `/connexion` ouvre aussi
la demande de lien de récupération dans une modale sans changer d’URL. La route
`/mot-de-passe-oublie` redirige vers
`/connexion?modal=mot-de-passe-oublie`, qui affiche le même parcours dans la
modale. Les pages utilisent les endpoints existants
`POST /auth/email-verification/confirm`,
`POST /auth/email-verification/resend`, `POST /auth/password-reset/request`
et `POST /auth/password-reset/confirm`. La demande de réinitialisation affiche
une réponse neutre quelle que soit l'existence du compte. Le renvoi du lien de
vérification utilise la session authentifiée et affiche le résultat `emailSent`
du transport lors d’un renvoi; la confirmation et la demande de réinitialisation
n'envoient pas le cookie de session. Le dernier résultat de renvoi reste affiché
si la modale d’inscription est fermée puis rouverte.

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
distinct au filleul et au parrain. Le parrain et le filleul reçoivent chacun
15 points, conformément au lien de parrainage reçu par e-mail. Ces récompenses
sont des points, pas des tickets. Les
notifications sont envoyées au mieux, sans file de reprise ni nouvelle
tentative automatique.

À l’inscription, le mot de passe doit contenir au moins 12 caractères, une
majuscule, une minuscule, un chiffre et un symbole. Les contraintes sont
affichées en temps réel en français et en anglais, puis vérifiées également
par l’API. Le formulaire affiche directement les indicateurs détaillés sans
ajouter de phrase positive redondante lorsque tous les critères sont remplis.

## Catalogue public et suivi par extension

La route publique `/streams`, ses cartes de catalogue, le lecteur embarqué et
le client frontend `GET /streams` ont été retirés. La route ne figure plus dans
la navigation ni dans le sitemap. Le retrait du catalogue ne désactive pas le
suivi de visionnage par l'extension et ne modifie pas l'appariement.

L'extension et le hook `useSessionVisionnage` gardent leur flux de session :

1. ouvre une session avec `POST /watch-sessions` ;
2. envoie un heartbeat toutes les 30 secondes pendant la lecture ;
3. affiche les points éventuellement confirmés par le backend ;
4. clôt la session au démontage ou au changement de chaîne.

Le backend reste seul responsable de la validation temporelle, de
l'anti-fraude et du crédit des points. L'extension conserve son propre suivi
des sessions; le retrait du lecteur embarqué ne modifie pas ces appels.

La collecte YouTube reste suspendue conformément à la décision produit déjà
consignée; cette règle serveur ne dépend pas du retrait du catalogue public.
Les transactions `WATCH_TIME`, leurs libellés et les détails historiques de
visionnage restent affichés dans les espaces Viewer et Admin.

La modale FAQ peut recevoir son titre, son introduction et ses questions via
`GET /content/FAQ/faq`. En cas d'erreur, de réponse vide ou d'entrée
incomplète, elle conserve le contenu statique local. Le changement de langue
annule l'application d'une réponse devenue obsolète.
La FAQ fournit des réponses FR et EN locales sur le compte, les points,
l'association de l'extension et les tirages. Les questions CMS complètes sont
affichées en premier et fusionnées avec les questions locales manquantes; une
entrée éditoriale partielle est ignorée. La question consacrée à YouTube
explique la suspension des points au regard des règles YouTube API Services.
Le règlement principal décrit de façon générique les plateformes non prises en
charge; Twitch et Kick restent les plateformes éligibles listées.

## Tableau de bord et temps réel

La page Viewer « Mon compte » conserve son contenu dans les panneaux et tokens
dashboard partagés. Les cinq petites icônes visibles à l’ouverture (avatar,
courriel, calendrier, modification et activité) utilisent des PNG 128×128
statiques, chargés en priorité sans passer par l’optimiseur Next. Leurs tailles
vont de 12 983 à 28 816 octets (101 326 octets au total), contre 5 498 631
octets pour les cinq originaux 1254×1254. Cela évite de calculer en runtime des
variantes pour cinq icônes affichées entre 18 et 42 pixels. Les autres images
de la page conservent le chargement différé. Le test
`e2e/dashboard-account-visual.spec.ts` vérifie les cinq chemins directs et
leurs réponses HTTP, puis fait défiler les panneaux du compte jusqu’aux images
différées avant d’exiger leur chargement effectif. Le test restaure les
positions de défilement initiales avant de mesurer le layout, aux viewports
1920×1080 et 1920×953. Il distingue ainsi le chargement lazy normal d’une
image cassée ou d’une erreur réseau, sans rendre les icônes de la page toutes
prioritaires. En cas d’échec, le test ajoute l’état de décodage, la réponse HTTP/MIME
et la géométrie de l’image et de ses conteneurs défilants au diagnostic.

Le cockpit principal admin possède une feuille `src/app/(dashboard)/admin/(admin)/(home)/page.css`
limitée à sa racine. Elle rapproche la composition de la référence avec des
KPI horizontaux à 1280 px, un en-tête ouvert, des tableaux bord à bord et un
journal en chronologie. Les KPI passent à deux colonnes sous 1180 px puis à
une colonne à 767 px et moins. Viewer et admin utilisent le même cadre:
colonne de navigation fluide `clamp(14rem, 15vw, 16rem)`, bornée avec
`min-width: 0`, sur desktop; le rail se replie au-dessus du contenu sous 900 px.
Les liens sont sur deux colonnes jusqu'à 600 px, puis sur une colonne. Le contenu
ne reçoit pas de padding latéral admin ajouté. Les panneaux restent
dimensionnés par leur contenu,
afin qu'un journal plus fourni ne crée pas de vide artificiel dans les autres
zones. Les grilles se replient sous 1100 px. Les seuils KPI sont des
breakpoints de viewport, scoped au cockpit principal : quatre colonnes à
1280 px, deux sous 1180 px et une à 767 px et moins. La largeur utile restante
après la sidebar ne déclenche donc pas à elle seule un repli tablette. Ces
seuils sont portés par la feuille du cockpit et ne sont pas remplacés par les
garde-fous partagés de `globals.css` à 1280 px. Les données et actions
conservent les contrats API existants ; les écrans secondaires sont indépendants.

La régression responsive rendue de la page d'accueil Admin est couverte par
`e2e/dashboard-v3-cockpit-breakpoints.spec.ts` : elle charge les tokens, la
feuille Admin partagée et la feuille de la route actuelle, puis contrôle la
grille KPI à 1280, 1100, 850 et 320 px, la grille Opérations à 1280 et 900 px,
et la taille partagée de l'icône KPI. Le test utilise les classes du cockpit
actuel et ne dépend pas d'une ancienne feuille supprimée.

À 1920×953 et 1920×963, la rangée KPI garde sa hauteur de contenu et les deux
rangées de panneaux se partagent la hauteur restante. Le contrôle Playwright
`admin-shared-routes-viewport.spec.ts` mesure l’espace entre les cartes KPI et
le premier panneau aux deux hauteurs Chrome, puis au baseline 1920×1080; cet
écart reste inférieur ou égal à 24 px.

À hauteur de fenêtre réduite par l'interface Chrome, les dashboards Viewer,
Admin et Extension conservent leur shell fixe. Aux viewports intérieurs
1920×963 et 1920×953, seul un bloc de contenu qui déborde peut défiler; le
document reste immobile. Les illustrations restent contenues dans leurs cartes
et gardent leur ratio source. Le smoke Chrome headed dédié vérifie ces règles
avec la barre de favoris visible. Pour ne pas dépendre de listes métier vides,
il ajoute temporairement un marqueur invisible dans le scroller interne dédié
de chaque page et vérifie qu'une vraie molette fait progresser son `scrollTop`
sans déplacer le document. Le marqueur disparaît avec le contexte Chrome
éphémère. Les captures d'écran et les mesures de contenu restent celles des
pages réelles et de leurs fixtures API.

La typographie des titres, surfaces et accents partagés du cockpit admin
`/admin` suit les tokens et l’échelle du Viewer. La densité métier reste
spécifique à l’admin: les colonnes des tables, les indicateurs compacts et les
métadonnées gardent leurs tailles adaptées, avec un plancher de .75 rem. Les
libellés longs des tableaux, signalements et activités peuvent revenir à la
ligne, et les actions peuvent s'enrouler dans leur bouton. Les CTA primaires
reprennent le dégradé violet vers `--color-accent-cta`, la forme capsule et
l'ombre au survol de `BoutonCTA` Viewer; leur hauteur reste adaptée à la
densité admin. Les actions de ligne utilisent la variante secondaire sur
surface relevée. Cette règle doit être vérifiée aux largeurs 320,
390, 768, 1280 et 1440 CSS px, puis au zoom 200 % et au reflow 400 % depuis
1280 CSS px; seules les tables explicitement bidimensionnelles peuvent défiler
horizontalement.

Le header principal Admin passe en colonne au même breakpoint de 700 px que
celui du Viewer.

Les panneaux de données du viewer et du cockpit `/admin` gardent une hauteur
de contenu responsive indépendante du nombre de lignes: listes viewer de 8 à
12 rem (historique jusqu'à 15.75 rem, grille des cartes à gratter de 11 à 17
rem), et tables/listes cockpit de 11 à 18 rem. Les listes viewer de lots,
tickets, historique et cartes à gratter, ainsi que les tables, signalements et
activités du cockpit, défilent à l'intérieur avec une barre violette; les
en-têtes et actions de panneau restent hors du défilement, et les en-têtes de
table restent fixes. La zone Cartes à gratter garde toujours sa liste `<ul>` de
17 rem avec un contour pointillé; l'état vide est centré à l'intérieur sans
contour ni fond imbriqué. Jusqu'à trois cartes sont dimensionnées pour la zone;
le track est centré si les cartes tiennent et s'aligne au début lorsqu'il
déborde. Sur les écrans étroits, elles défilent horizontalement avec la barre
violette sans dépasser son cadre. Dans ce panneau, la colonne de titre peut rétrécir et
le sous-titre long revient à la ligne dans la largeur disponible, y compris
sur écran étroit.
Les zones scrollables ont un nom accessible et peuvent recevoir le focus pour
le défilement clavier. La table de lots admin garde une grille à quatre
colonnes, avec défilement interne sur les largeurs où son contenu ne tient pas.
Ces règles sont limitées aux deux dashboards principaux; les routes secondaires
ne changent pas.

Le cockpit administrateur `/admin` utilise exclusivement le résumé API
`/admin/dashboard/summary`. Sa grille V3 présente les indicateurs, tirages,
lots, annonces, signalements et activités avec des états neutres lorsque le
contrat ne fournit pas de type, d'image ou d'identité. Les descriptions réelles
des tirages ouverts sont rendues sous leur titre. Aucun contenu de démonstration
n'est injecté côté interface. Le panneau Annonces affiche jusqu’à deux
annonces réelles renvoyées par le résumé, sans inclure la gestion éditoriale.
Le panneau Signalements est placé dans la surface d’aperçu, avant les KPI, afin
que les alertes et leur action de traitement soient visibles dès l’arrivée sur
le cockpit. Il conserve les trois premiers signalements du résumé, le total
réel et les destinations de modération existantes; l’état vide compact garde
son icône, son texte et son action centrés dans la zone disponible, sans cadre
pointillé intérieur. Le cadre extérieur du panneau reste présent. Quand il est
vide, son conteneur ne conserve pas la hauteur fixe réservée aux listes
scrollables.
Sur écran étroit, l’action passe sous le texte. Le tableau Tirages
conserve une grille minimale de 37 rem à partir de 701 px et défile dans son
propre panneau; son focus clavier reste visible. La grille mobile prévaut sous
ce seuil.

La route `/admin/shop` conserve le catalogue numérique, ses médias, son prix,
sa limite par compte et son stock de codes. `/admin/lots` redirige vers cette
Boutique; la gestion des lots matériels reste dans les écrans Tirages et
Sponsors. Les données de `LotAdmin` ne sont pas réinterprétées comme des offres
numériques.
Les liens de synthèse conservent aussi l’identifiant du contenu sélectionné afin
que la page de gestion ouvre le même contenu, sans retomber sur le premier
élément de la bibliothèque.

La page `/dashboard` (`src/components/dashboard/TableauDeBord.tsx`) affiche
le solde de points, l'historique paginé, la progression de série, les cartes
à gratter disponibles et les tickets de tirage de l'utilisateur connecté.
Le dashboard principal représente au maximum les trois premières cartes
disponibles renvoyées par l’API, dans leur ordre d’inventaire, en écartant tout
élément déjà gratté. Chaque illustration utilise uniquement le PNG officiel
`scratch-ticket-classic.png` ou `scratch-ticket-premium.png` selon le palier;
ses dimensions CSS reprennent le ratio source 1448×1086 pour éviter de déformer
la carte. Le bouton « Gratter la carte » conserve l’action réelle sur la
première carte disponible; le lien « Voir toutes les cartes » ouvre
`/dashboard/recompenses`.
La page Récompenses conserve les cartes reçues du contrat pour calculer le total
de la collection; seules les cartes non grattées sont rendues dans la grille et
le détail. Le KPI Disponibles compte ce sous-ensemble. Après un grattage réussi,
une autre carte disponible est sélectionnée; si le contrat n’en retourne plus,
la collection et le détail affichent leur état vide. Aucune donnée API n’est
filtrée côté requête.
La page `/dashboard/recompenses` conserve le ruban KPI et présente deux panneaux
principaux: la collection et le détail sélectionné. Le total de tickets reste
dans le KPI « Tickets acquis »; aucun panneau inférieur ne le répète. Sur desktop,
les deux panneaux utilisent l’espace vertical disponible sous le ruban, avec le
défilement des cartes et du contenu de détail confiné à leurs panneaux. La page
ne défile pas pour afficher ces blocs. La colonne de résumé conserve la
récompense sélectionnée et n’affiche pas de panneau de prochain tirage. Le
message vide conserve son icône de 1,875 rem, distincte de l’illustration
agrandie du panneau Prochain tirage sur l’accueil. Le ruban KPI reprend le format
visuel segmenté d’Annonces à toutes les tailles prises en charge (icône fluide
jusqu’à 3,25 rem, libellé jusqu’à 1 rem, valeur jusqu’à 2 rem), avec les
indicateurs propres à Récompenses. Les cartes gardent leur ratio 4:3. La grille
desktop garde quatre colonnes compactes avec des rangées à hauteur naturelle;
le défilement interne violet ne s’active que si le contenu dépasse le panneau.
Le bloc « Ton solde » resserre l’espacement entre son libellé, le
montant en points et le total de tickets. Les cartes à gratter disponibles
n’affichent pas de badge « Disponible » sur chaque carte; la disponibilité reste
exprimée par l’onglet filtre; les cartes utilisées indiquent leur état dans leur
titre, sans chip de statut, bouton d’action de grattage ni badge répété en bas.
Une carte disponible sélectionnée n’affiche pas de mention sur le
contrat du compte; une carte déjà grattée garde son message d’état. Sur petit
écran, les panneaux se réorganisent en une colonne.
Le bandeau de recherche et de tri n’est pas affiché sur cette page. Les onglets
Toutes, Disponibles et Utilisées restent disponibles pour filtrer les cartes;
la collection conserve l’ordre des plus récentes aux plus anciennes.
À partir de 1101 px de largeur, la composition desktop réserve plus d’espace au
titre et aux écarts entre rangées, puis réduit la hauteur disponible de la
rangée Collection / détail et du résumé Tickets pour rapprocher leurs
proportions de la référence. La rangée centrale est plafonnée à 49,1 vh et
33,125 rem maximum; la grille garde ses quatre colonnes dans une largeur
centrée de 45 rem et le visuel du détail conserve son ratio natif 4:3 sans
repousser le bloc Tickets. Les zones Collection et détail défilent à l’intérieur
si leur contenu excède cette hauteur. Le fond brique reçoit un voile sombre sur ce
desktop. Les règles tablette et mobile restent inchangées; les captures après
rebuild sont nécessaires pour confirmer les mesures.
La grille Récompenses et ses breakpoints sont regroupés dans une seule section
CSS dédiée; le retrait des règles du catalogue Streams évite les collisions
avec ses colonnes. Sur
grand écran, la collection garde un minimum responsive de 30 à 40 rem et
s'étire avec la hauteur naturelle de la colonne de résumé pour aligner leurs
bords bas. Aux écrans de moins de 900 px, les panneaux s'empilent et la
collection reprend sa hauteur responsive. La collection
garde un minimum de 22 rem sous 900 px et 20 rem sous 600 px. Les panneaux
Tickets et Guide passent de 17 à 15 rem sous 900 px. Les cartes passent de
trois colonnes à deux sous 600 px, puis à une colonne sous 560 px. Chaque
panneau de collection, Tickets et Guide conserve son défilement interne violet;
le détail sélectionné reste entièrement visible et le défilement général de la
page reste disponible.
Le panneau « Activité réelle / Derniers tickets » place en premier le ticket le
plus récent renvoyé (trié par `createdAt` côté API), son nom de tirage
et sa date/heure contractuelle. Son badge distingue un tirage ouvert, clôturé
avec résultat en attente, ou effectué avec/sans gain. Le nom du lot est affiché
uniquement lorsque l’API confirme le gagnant et fournit ce lot; aucun résultat
n’est déduit localement. Les tickets précédents et l’état vide restent affichés
selon la réponse de `GET /me/raffle-tickets`. Les badges occupent une largeur
commune plafonnée à 7 rem et à 48 % de la ligne, avec le texte centré et autorisé
à revenir à la ligne sur mobile.
Dans le carousel viewer, chaque zone illustrée reprend le ratio naturel du
ticket. Le groupe ticket/palier/bouton est centré dans la carte fixe pour éviter
le letterbox vertical; l’image conserve son ratio et reste entièrement visible,
sans fond ni ombre ajoutés. La marge transparente basse varie selon le palier;
elle est compensée proportionnellement à la largeur de l’illustration afin que
le bord visible reste à la même distance du palier sans rogner le PNG.
Le bandeau viewer reste fixé en haut pendant le défilement et n’y répète pas le
solde de points déjà présent dans les KPI. Le bloc du prochain tirage affiche
les lots et l’action d’inscription sans répéter la date ni le nombre de tickets
du compte. Le titre d’activité reprend le libellé violet des autres blocs, et
les marges latérales de la zone principale sont équilibrées sur écran large.
L’activité récente consomme `transactionsRecentes` de
`GET /me/dashboard/summary`, qui comprend les mouvements de points et les
sessions de visionnage sans mouvement ledger. Chaque session reste une ligne
`WATCH_TIME` et affiche sa plateforme et sa durée; à zéro point, la valeur est
`0 point` avec l’icône S-coin, alignés au bord droit dans un groupe accessible.
Les événements sans session associée, comme une visite quotidienne ou une carte
à gratter, affichent leur date sans libellé d'absence de session.
Le bloc n’affiche que les éléments des sept derniers jours, dans une fenêtre
glissante de 168 heures; un élément reste visible à la frontière exacte et
disparaît dès qu’il la dépasse. `GET /me/dashboard/summary` applique ce même
filtre et renvoie toutes les activités de la fenêtre sans plafond fixe. Un
minuteur local retire les éléments expirés même si le dashboard reste ouvert;
les délais longs sont bornés à la limite du navigateur puis recalculés au
réveil. Cette projection ne modifie pas le registre comptable : les anciennes
opérations restent conservées, mais le registre complet n’est pas accessible
dans l’interface viewer.
Le flux n’invente aucun mouvement à zéro dans l’historique comptable paginé.
Les blocs du dashboard ne proposent pas de liens rapides de consultation dans
leurs en-têtes ou leurs états vides. La navigation reste portée par le menu
latéral, tandis que les boutons métier nécessaires restent visibles dans leur
contenu.
La carte « Extension à associer » n’est pas affichée sur cette page principale.
L’association et la gestion de l’extension restent disponibles depuis
`/dashboard/extension`, le compte et les parcours concernés.
Les montants de l’activité récente sont alignés au bord droit de chaque ligne;
le PNG officiel du S-coin et la valeur restent groupés, avec la valeur en fin
de ligne. Une activité de visionnage sans points affiche « 0 point » et l’icône
S-coin avec un libellé accessible qui précise qu’aucun point n’a été crédité.
Elle charge ces données par l'API REST au montage puis se connecte à la
Gateway temps réel (`src/lib/temps-reel.ts`, Socket.io) pour recevoir les
événements `points:updated`, `streak:updated` et `scratch-card:unlocked` de
sa room privée. Les événements qui ne contiennent pas une ressource complète
déclenchent un rechargement REST afin de ne jamais fabriquer de carte ou de
date côté navigateur. Le WebSocket est un confort : une connexion absente ou
coupée déclenche le rattrapage REST. Un rattrapage complet maintient l’état « à
jour »; si la récupération échoue, les valeurs confirmées restent visibles et
un statut accessible indique la dernière vérification réussie.
Le préfixe REST éventuel (`/api`) reste séparé du point d'entrée Socket.IO : le
client utilise l'origine de l'API et le chemin `/socket.io`, ce qui maintient le
handshake fonctionnel derrière le proxy Docker local comme en déploiement.

Les états de chargement du sas viewer et du dashboard admin utilisent le même
composant accessible et responsive. Le compteur de membres inscrits n'est pas
affiché sur la vitrine ; cette donnée reste réservée à l'administration.

Sur mobile, la navigation admin et les filtres des annonces restent utilisables
sans élargir la page; les filtres peuvent défiler horizontalement. Le popover
Notifications viewer se cale dans le viewport et limite sa hauteur à l'espace
visible. Dans l'administration, une erreur de chargement n'est pas présentée
comme une liste vide; la récupération passe par l'action Réessayer.

Le shell viewer porte désormais une navigation persistante unique vers les
parcours `/dashboard`, `/dashboard/tirages` et
`/dashboard/reglement`, ainsi que le menu compte dans l'espace privé. Le
catalogue public `/streams` a été retiré; l'ancienne route privée
`/dashboard/streams` conserve sa redirection vers `/dashboard`.

La navigation latérale DASH-V3 conserve une emprise commune de `2.8rem` pour
les pictogrammes viewer et admin, flex-basis inclus. Cette règle empêche les
sélecteurs responsive spécifiques de comprimer les icônes et maintient le
rendu sans cadre attendu par les références.

La barre supérieure part du bord haut du viewport dans les espaces Viewer et
Admin, y compris au retour en haut après défilement. Le shell partagé et la
barre elle-même n'ajoutent pas de retrait supérieur. Les pages Viewer
secondaires `/dashboard/tirages`, `/dashboard/recompenses`, `/dashboard/reglement`,
`/dashboard/extension` et `/dashboard/compte` utilisent maintenant un rythme
vertical resserré entre l'en-tête et leur contenu, avec une marge réduite sous
la barre haute. Le padding supérieur du contenu reste nul; les règles
d'espacement Admin ne changent pas. La réduction de marge sous la barre haute
s'applique aussi à la page d'accueil `/dashboard`.
À la connexion quotidienne, le dashboard compare `dernierCheckinAt` avec la
date courante et enregistre automatiquement la visite via
`POST /me/daily-checkin` en transmettant `timeZone`, le fuseau IANA local
détecté par le navigateur au premier check-in; `derniereVisiteAt` reste la
date d’activité utilisée pour la rétention et ne bloque pas une récompense.
Aucun bouton de validation manuelle n'est exposé. Le backend fixe ce fuseau pour le compte afin que les
connexions depuis d'autres appareils ne déplacent pas le jour de check-in.
Si le navigateur ne fournit pas de fuseau IANA valide, le frontend transmet
`Europe/Paris` comme repli déterministe, identique au repli backend des anciens
clients. Le préflight du dashboard compare le dernier check-in et la date
courante dans ce fuseau de compte; avant sa première initialisation, il utilise
le fuseau navigateur. Après la réussite du POST, le dashboard recharge
explicitement l'inventaire des cartes afin d'inclure celles qui viennent d'être
attribuées, même si le GET initial s'est terminé plus tôt.
Le check-in attribue la carte à gratter classique quotidienne et les cartes à
gratter supplémentaires prévues par la série. La session web est réévaluée
côté serveur au changement de journée : un ancien cookie est refusé et
l'utilisateur est redirigé vers `/connexion` avant de pouvoir recevoir ces
récompenses. La session de l'extension est indépendante. Le backend reste
idempotent et refuse une seconde récompense le même jour. Le
dashboard expose aussi l'ouverture réelle des cartes à gratter, avec retour de
gain et mise à jour du solde. Le grattage des cartes gratuites de série est
actif conformément à la décision produit ADR-023. Les tirages suivent ADR-024,
qui retire le blocage de disponibilité et conserve les contrôles d’accès et
d’éligibilité existants. Les annonces restent
présentées dans une modale accessible, fermable par le bouton, un clic extérieur
ou la touche Échap.

Après une inscription à une loterie, une validation automatique ou l'ouverture d'une carte,
les tickets et l'historique sont rechargés depuis l'API et les actions déjà
consommées sont désactivées. Ces garanties évitent les compteurs périmés et les doubles actions.

Sur `/dashboard/tirages`, la date `dateTirage` du contrat `GET /raffles` est
utilisée telle quelle. Un tirage ouvert affiche le temps restant recalculé
chaque minute dans la liste et le détail, avec une annonce accessible. Les
tirages clos ou publiés conservent leur date localisée, sans inventer de
compteur absent de l'API.

Dans le détail d’un tirage public ou Viewer, les deux blocs Ouverture et Tirage
centrent leur libellé et leur date; cette règle ne s’applique pas aux autres
métadonnées.

Dans le dashboard `/dashboard/tirages`, la liste aligne maintenant chaque
carte en haut sans pictogramme ni vignette, avec le statut et la date en tête,
puis le titre, les noms des lots mis en évidence, un aperçu de description
limité à deux lignes et enfin les compteurs de lots et de tickets distribués
renvoyés par l'API. Aucun nombre ou état de ticket n'est déduit. Le détail place
l'icône de tirage `draws` du registre Skkup (`raffle-ticket.png`) en haut à droite,
en position absolue pour ne pas déplacer le texte. L'image réelle du premier lot
reste dans le détail lorsqu'elle est fournie; elle n'est pas remplacée par
cette icône. Sans image, le dashboard n'affiche aucun cadre d'art vide; le
catalogue public `/tirages` conserve son fallback ticket.
Les cartes ont une hauteur naturelle liée à leur contenu; leur padding et les
espacements internes sont compacts pour éviter tout débordement du texte.
La carte sélectionnée garde un contour et un repère latéral visibles en plus
de l'état `aria-pressed`. La liste et le détail restent empilés lorsque la
largeur de contenu de la page est inférieure à 900 px; au-dessus, le détail
reprend la seconde colonne. Dans le détail, image/fallback et nom du lot gardent
des dimensions stables; fournisseur et valeur sont omis lorsqu'ils sont
absents, et affichés sous le nom sous 400 px de largeur de contenu.

Cette mise en page ne modifie ni l'inscription, les réponses d'erreur, les
résultats publiés, ni les règles d'acquisition ou d'utilisation des tickets.
Elle requiert les mêmes données `GET /raffles` et `GET /raffles/:id/result` que
la version précédente; aucune API ou configuration supplémentaire n'est
nécessaire. Le catalogue public `/tirages` garde sa composition existante. Les
seuils de composition portent sur la largeur du conteneur Tirages, pas
directement sur celle du viewport.
En composition deux colonnes, le détail reste dans la grille et fixe sa hauteur
naturelle. La liste est superposée dans la première colonne, dont l'espace est
réservé par un pseudo-élément; sa largeur reprend la proportion de cette
colonne et son défilement vertical reste interne, même si elle contient plus
de cartes que le détail. En composition empilée, le positionnement absolu et le
scroll interne ne s'appliquent pas: la liste reprend sa hauteur naturelle et
défile avec la page.
Le document désactive le rebond vertical aux extrémités sur toutes les routes,
sans remplacer leur défilement normal. Le dashboard Tirages utilise en plus un
scrollport de hauteur viewport réservé à cette route: le document ne défile pas.
Sur mobile, la navigation reste accessible dans une zone défilable limitée à
40 % de la hauteur visible; le panneau principal défile dans la hauteur restante.
Les autres pages dashboard et le catalogue public `/tirages` gardent leur
défilement naturel, sans saut au haut ou au bas de page.

Le parcours d'extension présenté dans le dashboard est limité à Chrome en V1.

La page `/dashboard/extension` suit la composition de sa maquette desktop en
quatre cartes. Les illustrations sont agrandies, les titres et descriptions
reprennent une échelle lisible à 1280 × 900, et une ligne relie les étapes.
L'installation conserve un lien vers le Chrome Web Store. Le panneau des
appareils associés est accessible depuis une icône officielle compacte dans
l’en-tête de la carte « Association du navigateur »; elle ouvre une modale accessible,
avec voile partagé, verrouillage du défilement, focus clavier et restitution au
bouton déclencheur. Elle garde la liste, la révocation et le rafraîchissement sans ajouter un cinquième bloc
permanent ni une action textuelle visible au repos. Le statut
« À jour » ou « Vérification interrompue » n'apparaît qu'après une réponse
réussie ou échouée du GET des appareils; il n'est jamais une valeur fixe.
Un compte ne peut avoir qu'un seul appareil actif à la fois; le message de
limite est centré.
Les plateformes de validation affichées sont Twitch, YouTube et Kick.
Dans les trois cartes de plateformes compatibles, chaque icône et son libellé
forment un groupe horizontal centré dans la carte.

Le bloc d'activité récente du dashboard viewer présente ses cartes sur trois
colonnes sur grand écran, puis deux et une colonne aux largeurs réduites.

Les panneaux d'appariement et d'appareils associés utilisent deux colonnes de
largeur égale sur desktop et s'étirent à la même hauteur. Ils restent empilés
sous le breakpoint desktop afin de préserver la lisibilité mobile.

Les trois cartes d'étapes disposent également d'une marge homogène avec le
bloc principal, d'un espacement interne régulier et d'une bordure complète.

Le bouton d'installation Chrome du dashboard reste compact, sans symbole
décoratif, tout en conservant son nom accessible et son lien sécurisé vers le
Chrome Web Store.

Le shell viewer principal applique aussi une direction dédiée DASH-V3 : fond
bleu nuit, panneaux à contraste renforcé, halos violet/cyan, grille KPI stable
et cartes média dimensionnées pour la composition de la maquette desktop. Les
breakpoints réduisent cette composition en une colonne sans masquer les actions.
La page principale n'affiche pas de catalogue de chaînes. Le dashboard conserve
les informations de progression, de récompenses, de tirages, d'activité et
l'historique des mouvements de visionnage.
Le hero viewer reprend maintenant une hiérarchie dédiée avec l’asset de points
existant, tandis que les états vides de l’historique et des tickets conservent
une composition structurée avec une action vers le parcours réel concerné.
Ces éléments n’ajoutent aucune donnée métier : ils utilisent uniquement les
réponses déjà fournies par les contrats et des textes d’orientation statiques.
La meilleure série reste fournie par le profil, mais n'encombre plus la rangée
KPI principale, qui suit désormais la composition à trois cartes de la maquette.
Le shell des espaces viewer et admin occupe toute la fenêtre : le rail et le
contenu n'utilisent plus de cadre externe flottant, et le contenu central
s'étend ou se replie selon la largeur disponible. Sous 900 px, les deux
navigations refluient en grille de liens dans le shell au lieu de défiler
horizontalement. Les libellés restent accessibles à 320 px comme à 768 px et
les pictogrammes conservent une emprise de 2,8 rem sans cadre décoratif. À ces
largeurs, les libellés composés peuvent revenir à la ligne aux espaces; les
libellés d'un seul mot portent la classe
`skuup-dashboard-nav-label-single-word`, qui les maintient sur une ligne sans
coupure interne ni césure automatique. Les dimensions des pictogrammes, de leur
boîte et les espacements restent inchangés.
Le cockpit admin principal conserve maintenant une hiérarchie dédiée pour son
hero, ses KPI et ses panneaux d’activité. Quand un contrat renvoie zéro élément,
les panneaux affichent un état vide structuré et un lien vers l’action réelle
correspondante, sans fabriquer de contenu ou de compteur.
Le titre du cockpit réutilise les mêmes classes Viewer pour le kicker, le titre,
la description et le repère visuel, afin de conserver leur hiérarchie et leurs
espacements communs tout en gardant le libellé et l'icône Analytics Admin.
Les transitions d'entrée du dashboard principal utilisent Framer Motion avec une
durée courte et respectent la réduction des mouvements via les préférences du
navigateur.

### Framer Motion dans DASH-V3

`framer-motion` est une dépendance de conception obligatoire pour les surfaces
DASH-V3. Elle doit être utilisée pour les transitions d'entrée, les changements
d'état des panneaux, les feedbacks d'action et les micro-interactions qui
renforcent la hiérarchie visuelle des maquettes. Les données, les mutations et
les permissions restent pilotées par les contrats API et ne doivent jamais être
simulées par une animation. Chaque nouvel écran doit documenter son mouvement,
son état initial et sa version `prefers-reduced-motion` dans la spécification
design correspondante.

Dans la Boutique administrateur `/admin/shop`, l'URL d’image d’une offre est
facultative : lorsqu’elle est absente, l’interface conserve une illustration
neutre. Une image n'est jamais inventée côté client. Si l'URL contractuelle ne
charge pas, le visuel est masqué et le catalogue reste utilisable.

La surface viewer expose les routes `/dashboard/recompenses`,
`/dashboard/compte` et `/dashboard/extension`. L’écran Historique viewer et
ses liens de navigation ont été retirés; `/dashboard/historique` redirige vers
`/dashboard#history`. Le dashboard principal conserve l’activité récente et
affiche les opérations retournées par l’API jusqu’à sept jours d’ancienneté.
L’ancien parcours paginé complet n’est
plus disponible dans l’interface viewer. Son API et ses données restent
conservées, de même que les historiques d’administration. Les récompenses
regroupent les cartes, tickets et tirages à partir des réponses API existantes;
le compte affiche le profil et la sécurité; l'extension génère le code
temporaire d'appariement. Ces écrans séparent les états de chargement, vide et
erreur et n'inventent aucune donnée métier.
Sur `/dashboard/compte`, le panneau Profil distingue le libellé « Pseudo » de
la valeur issue du profil API, et les panneaux d'informations, activité et
sécurité conservent une hiérarchie typographique et des dimensions adaptées à
la maquette desktop. Le formulaire intégré propose « Annuler » pour vider les
champs et « Enregistrer » pour soumettre le changement de mot de passe.
Le formulaire conserve la validation native de longueur et de champs requis;
une confirmation différente et un refus API sont signalés uniquement par le
popup global. Après un refus API, les trois valeurs restent saisies pour
permettre une nouvelle tentative.

La page publique `/extension` réserve une colonne suffisamment large au bloc
d'appariement sur desktop afin que le texte, le code temporaire et le bouton
restent lisibles. La grille repasse en une colonne sur les largeurs plus
étroites. Le lien d'installation pointe vers la fiche officielle du Chrome
Web Store et le statut des appareils reste issu du contrat d'appariement. La
zone de code affiche avant génération un texte traduit selon la langue active.

Le centre Récompenses utilise `GET /me/rewards-summary?limit=6` pour afficher
un instantané cohérent des cartes à gratter, tickets, transactions et
métriques du profil. Les pages d'historique détaillé continuent d'utiliser
les endpoints paginés. En cas d'échec de l'agrégat, l'interface affiche un
état d'erreur explicite et permet de réessayer, sans données fictives.
Sous 900 px, le centre empile explicitement sa collection, son solde, ses
tickets, son guide et la carte sélectionnée dans une seule colonne pour éviter
les placements de grille implicites qui recouvriraient les actions. Le test
Playwright mobile vérifie que le bouton reçoit bien les événements tactiles et
ouvre le modal. Le parcours de carte prépare d'abord la récompense, puis la
révèle après grattage manuel ou automatique; sa validation reste côté API. Les
seuls assets de carte autorisés dans la collection et son modal sont
`scratch-ticket-classic.png` (paliers inférieurs à 14) et
`scratch-ticket-premium.png` (paliers de 14 et plus). Chaque ticket possède
son masque alpha natif, `scratch-ticket-classic-foil-mask.png` ou
`scratch-ticket-premium-foil-mask.png`, de 1664 × 945 pixels. Le même masque
sert au découpage CSS du voile et du gain ainsi qu'au décompte des pixels
grattés dans le Canvas; la progression de 90 % porte sur la plaque dorée
mesurée dans l'illustration. Le gain est positionné au centroïde du masque,
sans fond CSS jaune sous le texte. Les deux masques sont ajustés à la plaque de gain des nouvelles références; le gain est positionné au centroïde du masque (60,306 %, 50,952 %). `scratch-card-mask.test.ts` contrôle la taille native 1664 × 945, les limites alpha, l'aire et le centroïde par rapport à la position du gain. Le
revêtement du Canvas est argent uni à reflets gris subtils, sans hachures, avec
un libellé anthracite lisible. Les probabilités des gains Classic suivent le
contrat produit: 30 % aucun gain, 15 % +5 points, 10 % +10 points, 5 % +15
points et 40 % une nouvelle carte Classic à gratter. Le type `scratch_card`
ajoute cette carte à l'inventaire et s'affiche « Carte à gratter »; le gain
`ticket` des cartes Premium reste un ticket de tirage. Les tests
`scratch-card-reward.test.ts` et `dashboard-rewards-functional.spec.ts` vérifient
le libellé Classic; le test unitaire distingue aussi le libellé Premium en
français et en anglais. `scratch-card-assets.test.ts` vérifie le choix du
PNG et l'existence des deux illustrations et de leurs masques. Home affiche au
plus les trois premières cartes API avec leur image,
dans l’ordre de l’inventaire, et garde le CTA lié à l’action réelle.
La donnée `grattee` commande le voile discret et le badge de l’état utilisé.
Ces deux PNG sont servis statiquement par Next.js depuis
`frontend/public/assets/dashboard/rewards/` sous `/assets/dashboard/rewards/`.

## Administration des annonces

L’écran DASH-V3 `/admin/announcements` utilise une composition dense
master-detail responsive. Ses onglets, filtres et chronologies sont
calculés uniquement à partir des contrats API (`announcements` et `history`).
Une réponse vide reste affichée comme un état vide explicite, sans auteur,
version, média ou événement inventé.
Au-dessus de 900 px, les colonnes de texte de la bibliothèque sont flexibles
et la colonne « Action » garde une largeur minimale explicite. Le layout
annonces passe en une colonne jusqu’à 1150 px pour préserver la place des
libellés. Les onglets gardent leur largeur intrinsèque dans une rangée
défilable, afin que le libellé « Archivées » reste accessible même lorsque la
rangée dépasse son conteneur. Le scénario Playwright vérifie l’en-tête, chaque
cellule, « Ouvrir » et l’accès au dernier onglet aux largeurs 1100, 1101, 1200,
1280, 1300 et 1301 px avec une fixture API. Il couvre ces viewports en rendu
local, sans prétendre valider chaque largeur ni une API déployée.

Les espaces sont séparés par rôle. `/dashboard` est réservé au parcours
viewer et utilise `DashboardSas` avec le menu du pseudo comme point d'accès.
Ce menu regroupe l'identité, la navigation et l'accès au profil; le changement
de mot de passe se gère dans `/dashboard/compte` (« Mon compte »).

Le shell viewer et le cockpit administrateur utilisent une direction visuelle
calme et dense : navigation unique, surfaces ardoise, accent violet limité aux
états actifs, KPI lisibles et priorités opérationnelles visibles. Toute évolution
UX doit être contrôlée dans un navigateur sur `/dashboard` et `/admin`, y compris
les états vides, les erreurs, les reprises et les actions mutantes.
`/admin` utilise
`AdminSas` et `NavigationAdmin` pour les fonctions d'administration, avec la
même identité visuelle mais des actions, liens et contrôles distincts.
La structure du rail admin est alignée sur celle du viewer : même conteneur de
liens, même alignement des icônes, mêmes états actifs et même comportement
responsive, sans modifier les routes ni les fonctionnalités d'administration.
Sur desktop, le cadre partagé suit la largeur fluide du Viewer:
`clamp(14rem, 15vw, 16rem)`, soit de 224 à 256 px, sans padding extérieur.
Après le rebuild, la QA a vérifié que les deux shells sont alignés à 1920 px
(rail 256 px, contenu x=304) et 1280 px (rail 224 px, contenu x=262). À 768,
390 et 320 px, elle n’a relevé ni débordement ni collision et a confirmé la
navigation empilée. Seule une session d’authentification mock a été utilisée;
l’authentification réelle n’est pas couverte par cette preuve. Sous 900 px, la
navigation passe au-dessus du contenu; sous 600 px, ses liens s'empilent sur
une colonne.
Les cartes, panneaux et données admin réutilisent également les surfaces, les
bordures, les rayons, la typographie et l'accent violet des tokens runtime
viewer. La densité de l'administration reste préservée; vert, ambre et rouge
restent réservés aux états sémantiques. Toute modification de thème doit être
comparée dans un navigateur sur `/dashboard` et les routes `/admin` aux tailles
desktop, tablette et mobile; les captures locales fixture ne valent pas preuve
de déploiement ni approbation du design global.
Les repères visuels des deux espaces passent par `SkkupIcon`, le composant
partagé qui rend les images du registre à la taille demandée, en PNG ou en WebP
selon le dérivé runtime. La vitrine,
le viewer et l’administration utilisent le même
registre; aucun pictogramme SVG inline n’est rendu côté frontend.
Les bénéfices affichés sur les pages de connexion et d’inscription réutilisent
les assets points et ticket du même registre, sans cadre décoratif additionnel.
L’en-tête de la vitrine conserve uniquement le logo et l’action ou le menu du
compte. Les liens de navigation publics ne sont pas affichés, que la session
soit active ou non.
Sur la première section de la vitrine, le logo et l’action du compte gardent
un inset supérieur de 2 rem. L’en-tête est placé au-dessus du visuel décoratif
du hero afin que celui-ci ne capte pas les clics destinés au bouton du compte.
Le z-index du header doit rester supérieur à celui du hero, y compris dans les
règles de mise en page desktop plus spécifiques. Le test ciblé
`e2e/homepage-account-menu-hit-test.spec.ts` vérifie le hit-test et le clic réel
sur les liens « Tableau de bord » et « Mon compte » lorsque le menu est ouvert,
sur desktop et mobile.
Les routes `/`, `/connexion` et `/inscription` réutilisent la même variante
`home` de `EnteteVitrine` pour placer le logo et l’action/menu du compte avec
les mêmes règles CSS; les pages d’authentification ne recopient pas ses valeurs.
Sur mobile, le panneau du compte est centré sous son déclencheur pour rester
dans le viewport; le placement desktop reste aligné au bord droit du bouton.
Le changement de langue de la vitrine est accessible uniquement dans le menu
du compte lorsqu’un profil est connecté, et n’est plus affiché dans la barre
d’en-tête publique.
Dans ce menu, la langue se choisit avec un contrôle segmenté FR/EN, sans
libellés répétés. Le bouton actif est l’unique arrêt de tabulation du groupe;
les flèches changent la langue et déplacent le focus. Échap et un clic extérieur
ferment toujours le menu, et le focus reste visible au clavier. Le contrôle est
aligné à gauche dans le menu du compte.
La liste des appareils associés se met à jour automatiquement via Socket.IO
après une association ou une révocation. Le panneau affiche uniquement
l’appareil courant actif; les appareils expirés ou révoqués ne sont pas exposés
comme historique dans l’interface. Le groupe icône/libellés est centré dans la
carte. Le bouton « Actualiser l’état » est centré sous la liste dans tous les
états et reste disponible si la connexion temps réel est absente.
L'ancien chemin `/dashboard/admin` redirige vers `/admin`. L'accès est
également contrôlé côté client par le rôle de la session ; un viewer est
redirigé vers son dashboard et un utilisateur non authentifié vers la
vitrine `/`. Un administrateur retrouve aussi le lien vers `/admin` dans le
menu de son pseudo.

La section de gestion de contenu du dashboard admin permet à un administrateur
non développeur de visualiser une réplique de chaque page éditoriale. Chaque
bloc est cliquable et ouvre une modale contenant le contenu déjà présent. Les
pages légales et informatives utilisent des sections avec titre et contenu, la
FAQ utilise des paires question-réponse et les médias disposent de champs
dédiés. Chaque contenu peut être enregistré en brouillon, publié ou dépublié.
L'historique permet de consulter les versions et de restaurer une version
comme nouveau brouillon.
Après chargement, le premier contenu réel est sélectionné automatiquement afin
que l’aperçu admin ne retombe pas sur un bloc générique lorsqu’une page existe.

Le back-office affiche en lecture seule l'engagement du seed créé côté serveur,
la chaîne et la ronde drand prévues, puis l'état du gel et l'empreinte des
participants. L'administrateur peut déclencher le tirage sans saisir de seed,
d'entropie ni de ronde; l'API et le worker partagent le même traitement. Une
ronde drand absente ou invalide ne crée aucun gagnant; après le gel, le tirage
reste en statut `EN_ATTENTE_BEACON` pour permettre une nouvelle tentative.
Si le round fixe est déjà passé avant le gel, l'interface indique l'état
terminal `RONDE_MANQUEE`; aucun snapshot n'est publié et aucun fallback n'est
proposé. La date du tirage ne peut pas être modifiée après son engagement.
Les tirages issus de l'ancien protocole sont identifiés comme legacy
et ne sont pas présentés comme vérifiés par drand. Le seed révélé et les
preuves complètes ne sont affichés qu'après la publication du résultat.

Lors de la première ouverture du module, les pages déjà présentes dans la
vitrine ont été importées comme brouillons éditoriaux. Ces anciens contenus
CMS peuvent rester dans l’administration, mais ils ne pilotent plus les textes
publiés : `/reglement` ouvre sa modale sur la vitrine, et l’inscription rend le
contenu HTML versionné du 26 décembre 2026. `/conditions-generales` ouvre la
modale des CGU correspondantes. Les URL datées ouvrent les mêmes modales et ne
proposent pas de lien vers une page séparée.

L’éditeur admin permet maintenant de modifier séparément les titres de
sections, les questions/réponses FAQ et les métadonnées média (URL, texte
alternatif et légende). Les enregistrements et changements de publication
affichent un état d’exécution, désactivent les actions concurrentes et
retournent un message de succès ou d’erreur.

Depuis le pied de page de la vitrine, Confidentialité s’ouvre aussi dans le
cadre modal partagé, sans remplacer l’accueil. La route directe `/confidentialite`
redirige vers `/?modal=confidentialite`. Dans la modale, le texte de la
politique défile dans son propre cadre afin de rester parcourable lorsque la
hauteur de fenêtre est réduite.

La modale Règlement de la vitrine garde ses actions dans le pied de cadre et
fait défiler le document à l’intérieur de sa zone. La barre de défilement
reprend les tokens partagés Skkup, y compris à hauteur de fenêtre réduite.

Les accès directs à la FAQ, à la politique de confidentialité, au règlement et
aux CGU redirigent vers l’accueil avec leur modale ouverte.
Le règlement et les CGU publiés utilisent maintenant le texte des sources
fourni le 26 décembre 2026, rendu en HTML depuis une source versionnée. Les
routes de base `/reglement` et `/conditions-generales` ouvrent ces documents en
modale; leurs variantes immuables
`/reglement/2026-12-26` et `/conditions-generales/2026-12-26` redirigent vers
les modales du document correspondant. La modale du règlement, l’inscription
et la page Viewer du dashboard servent les mêmes textes; les anciens contenus
CMS et les fallbacks français/anglais ne peuvent pas remplacer le texte
officiel. Dans les modales règlement et CGU, les intitulés de groupe, les
titres d’article et les paragraphes ont des niveaux visuels distincts, avec
une largeur de ligne et des espacements adaptés aux petits écrans. Les libellés
peuvent être anglais, mais aucun texte légal n’est traduit ou présenté comme
une version anglaise validée.
Dans le dashboard Viewer, le premier titre du bloc est rapproché du bord
supérieur: le padding haut est fixé à `1.25rem` et la marge/décoration du
premier titre est supprimée. Les séparateurs et espacements des titres suivants
restent inchangés; le règlement public conserve son padding responsive.

La vitrine et le règlement proposent un lien de pied de page vers la FAQ; les
libellés respectent la langue sélectionnée et restent accessibles au clavier.

Un audit UX indépendant des dashboards viewer et administrateur est suivi dans
`docs/audits/90-audit-dashboards-ux.md`. Les rendus navigateur, les états vides,
les états d'erreur et les différences avant/après doivent être vérifiés avant
la livraison finale.

La refonte UX-003 poursuit cet audit avec une architecture cible et un
prototype fonctionnel dans `docs/design/ux-003-target-architecture.md` et
`docs/design/ux-003-prototype.html`. Chaque lien ou action ajouté doit avoir un
comportement réel et être testé en succès, état vide et erreur.

Les routes administrateur `/admin/raffles`, `/admin/shop`,
`/admin/announcements` et `/admin/users` constituent des écrans autonomes;
l’ancienne route `/admin/lots` redirige vers `/admin/shop`. La route `/admin/audit`
et son panneau du cockpit ne sont pas exposés dans le site. La gestion éditoriale `/admin/content` a été retirée du frontend,
de sa navigation et du cockpit. Les annonces gardent leur page de gestion
dédiée `/admin/announcements`. Les contenus publics et leurs lecteurs localisés
restent servis par les routes `/content/...`; les données existantes ne sont
pas supprimées. La modération reste accessible sur `/admin/moderation` avec
sélection d'un dossier, preuves, chronologie et qualification.

Les dialogues Admin partagent une couche modale centrée avec fond assombri,
panneau opaque pour garder le contenu de la page sous-jacente hors des champs,
hauteur maximale liée à la fenêtre et défilement interne. Sur mobile, la marge
de la couche est réduite et le dialogue conserve la largeur disponible; Escape
et le piège de focus restent gérés par le hook de dialogue existant. Cette
présentation s'applique aux éditeurs et détails Annonces, Modération et Tirages.
La maquette Utilisateurs présente le profil dans la page sans dialogue de détail.

Dans le détail d'un signalement, les événements de chronologie disposent d'une
grille responsive: date, action et acteur se replient sur petits écrans et les
textes longs peuvent revenir à la ligne sans dépasser le dialogue. L'identifiant
et le statut du dossier sont séparés par un espacement visuel explicite.

Sur desktop, le dialogue de détail Modération a une largeur compacte dédiée et
présente les champs en lignes libellé-valeur séparées par des traits discrets.
Les valeurs longues reviennent à la ligne; le modal conserve son scroll interne
et son focus clavier. Le profil Utilisateurs reste dans la colonne d'aperçu,
avec les actions Activer/Désactiver.

Le détail d'un tirage conserve un scroll interne lorsque son contenu dépasse la
fenêtre. Les cartes lot, période, KPI et éligibilité contraignent leurs colonnes
et replient leurs valeurs sur les viewports de 320 à 400 px. L'en-tête Éligibilité
place son titre et son badge sur des lignes distinctes; le stepper empile ses
étapes pour préserver la lecture sur ces petites largeurs.

L'écran `/admin/users` complète cette composition avec quatre indicateurs, des
filtres par recherche, rôle et statut, puis une sélection master/detail. La fiche
sélectionnée expose uniquement les champs et compteurs renvoyés par l'API et
permet l'activation ou la désactivation via le contrat administrateur. Aucun
profil ou compteur de démonstration n'est injecté côté frontend.

La route privée historique `/dashboard/streams` redirige vers `/dashboard`.
Le catalogue public `/streams` et son client `GET /streams` ne font plus partie
du frontend. Le suivi des sessions par l'extension et l'historique des points
`WATCH_TIME` restent distincts de cette page de catalogue.

La Boutique Admin `/admin/shop` suit une composition catalogue + formulaires :
création, modification, activation, désactivation, prix et limites par compte,
import des codes numériques avec compteurs seulement, puis historique d’achats
sans secrets. Sur desktop large, les panneaux Catalogue numérique et Achats
récents ont la même hauteur, gardent leurs tables dans des scrollers internes
et alignent les en-têtes et données à gauche; les en-têtes restent fixes pendant
le défilement interne de chaque tableau. Le groupe des boutons d’action
reste centré dans sa cellule. L’en-tête visible de la colonne d’actions est
omis comme dans la maquette, tout en gardant son nom accessible. Les lignes
Achats récents utilisent la hauteur nécessaire pour remplir le tableau. Les
lots physiques ne font pas partie de ce catalogue.

L'éditeur `/admin/announcements` expose également les fenêtres réelles de
publication (`debutAt` et `finAt`) contrôlées par le backend. Les dates sont
envoyées sur les créations et modifications, puis rechargées depuis le contrat
lorsqu'une annonce est sélectionnée. Les champs natifs date/heure restent
visibles et directement modifiables à la création comme à l'édition ; aucune
planification locale ne contourne la validation serveur.

Pour la recette visuelle admin, une fixture locale explicitement préfixée
`qa_dashv3_` peut être chargée dans la base Docker. Elle sert uniquement à
exercer la fiche tirage non vide dans Chrome et ne doit jamais être créée dans
un environnement de production.

La route `/admin/raffles` utilise une composition master/detail V3 avec
préparation dérivée des données API, lots associés, règles réellement exposées,
contrôle cryptographique et historique vérifiable. Aucun tirage, lot ou compteur
n'est fabriqué pour remplir l'interface ; l'état vide reste explicite.

La route `/admin/users` expose également une composition V3 dédiée : ses KPI
« Utilisateurs total », « Comptes actifs », « Comptes désactivés » et
« Nouveaux (7 jours) » utilisent l'agrégat complet de
`GET /admin/users/summary`, plutôt que la liste limitée à 100 résultats. Les
filtres rôle/statut, la recherche et la table conservent la mutation réelle
d’activation/désactivation. La réponse d'agrégat ne contient aucune donnée
personnelle; la fenêtre « 7 jours » couvre les 168 dernières heures UTC.

Le registre `SkkupIcon` sert le pack néon V1 depuis `public/assets/dashboard/icons/`.
Les 52 PNG sources copiés gardent leurs pixels d'origine; les actifs concernés
sont optimisés par `next/image`.
Les alias métier sont centralisés dans `SkkupIcon.tsx`: activité, lecture,
tirage/ticket, extension, documents, lien externe, groupe utilisateur, cadeau,
boutique, annonces, signalements, état, calendrier, recherche, cadenas, profil,
inventaire, coupon, archive, navigation et contrôles. Les entrées V1 dédiées
incluent aussi chevrons haut/bas/gauche/droite, ajout, fermeture, information,
édition, avertissement, téléversement, réglages, pause, alimentation et tendance.
Le pack V1 reçu comprend 53 PNG sources, dont le `points.png` fourni; les 52
autres sont copiés sans retouche dans le dossier officiel. Le `points.png`
source reste inchangé dans `public/assets/icons/ui/points.png`; son dérivé
`points-128.webp` est servi à 48 px. Les anciens PNG remplacés sont supprimés.
Les logos de marque/plateformes et les
cartes Classic/Premium restent inchangés.

Les noms logiques `draws`, `ticket` et `ticketIllustration` partagent le fichier
V1 `dashboard/icons/raffle-ticket.png`, sans étoile. `gift` pointe sur
`gift-box.png`; son cadre conserve la taille demandée et l’image reste à 100 %
avec `object-fit: contain` et un débordement visible. Le rendu préserve ainsi
l’illustration complète et son halo, sans agrandissement ni recadrage du PNG.
Le KPI Viewer points garde sa taille déclarée de 48 × 48 px dans `BandeauStats`;
les autres icônes du bandeau gardent leur dimension spécifique ou 22 px.

Les illustrations fournies le 2026-12-01 remplacent les deux images de la page
Extension: `extension-install-tile.png` (puzzle avec flèche de téléchargement)
et `extension-laptop-premium.png` (ordinateur avec puzzle). Les chemins sont
stables pour les composants, les ratios déclarés sont carrés, et les paramètres
`?v=` reflètent les huit premiers caractères SHA-256 des fichiers. Les cartes
Classic/Premium et le logo officiel ne sont pas modifiés.

Toutes les URLs du registre `SkkupIcon` portent les huit premiers caractères du
SHA-256 de l'actif correspondant (`#v=<sha256-prefix>`). Le composant convertit
ce fragment en paramètre `?v=`. Recalculer le préfixe lors du remplacement d'un
actif et vérifier que chaque entrée résout un fichier local.

Les logos Twitch et YouTube sont rasterisés fidèlement depuis leurs sources de
marque officielles en PNG transparents 128 × 128 pour les vues runtime. La page
Extension utilise le logomark blanc Kick fourni dans le [KICK Brand Toolkit](https://about.kick.com/brand),
sur son fond bleu nuit. Les sources SVG Twitch et YouTube restent dans
`assets/platforms`; le SVG Facebook obsolète a été retiré le 2026-11-03.
La pièce points est la source fournie par le propriétaire le 2026-11-19,
conservée sans recoloration dans `public/assets/icons/ui/points.png`; son
dérivé de rendu à 48 px se trouve dans `public/assets/icons/ui/points-128.webp`.
Chaque entrée du registre `SkkupIcon` porte les huit premiers caractères du
SHA-256 de son fichier actif, PNG ou WebP, dans son fragment
(`#v=<sha256-prefix>`). Le composant convertit ce fragment en paramètre `?v=`;
recalculer le préfixe lorsque l'actif change. L’alias `ticketIllustration`
utilise le même fichier et le même préfixe que `ticket`; l’illustration
distincte d’extension garde son propre actif. Mettre à jour les préfixes quand
les fichiers concernés changent.
Son emblème S reste intégré; le composant rend cette image ou son dérivé WebP
sans ajouter de calque. Les visuels de vitrine continuent d’utiliser leurs images
dédiées et leurs textes alternatifs.

Les médias du site et les sources utilisées pour construire l'extension sont
centralisés dans `frontend/public/assets/` et servis par Next.js sous
`/assets/*`; leur carte est dans [`assets/README.md`](assets/README.md) et
[`../docs/design/media-inventory.md`](../docs/design/media-inventory.md).
La texture de fond de la vitrine est servie directement depuis `frontend/public/`.
Les dashboards viewer et admin
réutilisent cette même texture comme fond fixe du shell partagé, avec un voile
sombre pour laisser le motif visible entre les blocs. La navigation latérale
garde son fond opaque. L’image publique est copiée
avec l'ensemble du dossier `public/`, car Next standalone ne l’inclut pas
automatiquement.

Le dashboard viewer V3 ne présente pas de panneau d’annonces dans son contenu.
Les annonces publiées sont consultées depuis le menu Notifications par
`GET /viewer/announcements`, avec pagination `{ items, nextCursor }` et
« Charger plus ». Ce contrat requiert une session authentifiée, inclut les
annonces publiées même si leur fenêtre de diffusion est future ou expirée et
exclut les annonces archivées/non publiées. Une sélection ouvre un modal
accessible affichant le titre et le texte brut. Le modal a un en-tête distinct
avec kicker, titre et bouton de fermeture, une zone de texte défilante quand
l’annonce est longue et un bouton Fermer dans le pied. Les dimensions et la
surface suivent les tokens partagés; le contenu reste lisible sur petit écran.
Le comportement de lecture, du badge et des toasts est décrit dans la section
Notifications du dashboard. La modale est rendue dans `document.body` pour
rester centrée sur la fenêtre, hors des effets de composition de la topbar.
L’ouverture place le focus dans la boîte; Échap ferme et restitue le focus au
déclencheur. Cliquer sur le backdrop ne ferme pas le modal et conserve le focus
dans le dialogue; Tab et Shift+Tab restent confinés à ses contrôles.
Le badge accessible de la cloche reflète le nombre exact d'annonces non lues
parmi toutes les annonces publiées, y compris celles hors de la page chargée;
seul son dessin est plafonné à `9+`. Les IDs lus restent dans `localStorage`
sous une clé propre au profil (`skkup-dashboard-read-announcements-v1:<profileId>`)
et sont envoyés par lots à `POST /viewer/announcements/unread-count`. Le serveur
ne conserve pas leur état et les vérifie contre une photographie stable des
annonces publiées. Les ouvertures du menu ne marquent pas les annonces comme
lues; l’ouverture d’une annonce le fait localement. L’état ne se synchronise
pas entre navigateurs ou appareils. Les anciennes clés locales des notifications
temps réel ne sont ni lues ni supprimées. Les notifications de points, de série, de
carte et d'extension n'alimentent plus le menu ni le badge. Les entrées d'annonce
affichent le titre, un extrait du texte et un statut
« À lire » ou « Lue »; l'API Viewer ne fournissant pas de date de création, le
menu n'affiche pas de date inventée. Le popover est rendu en portal fixed pour
les topbars Viewer et Admin, reste ancré à la cloche et limite sa hauteur au
viewport. Le contenu de la liste défile à l'intérieur du popover. Les états de
chargement, liste vide, chargement suivant et reprise sont localisés en français
et en anglais. Une erreur de première page relance cette première page, même si
des éléments précédemment chargés restent visibles; une erreur de pagination
relance le curseur qui a échoué. Le composant historique `CentreNotifications`,
qui n'était branché à aucune page, a été supprimé pour garder un seul contrat
de rendu et de lecture. Les confirmations
d'action Viewer, dont le pointage quotidien, l'ouverture d'une carte ou
l'inscription à un tirage, restent des toasts accessibles temporaires sans
créer de nouvelle annonce. L'événement temps réel `points:updated` produit
également un toast Viewer localisé quand son type est `WATCH_TIME`, avec le
montant de points de la session validée; les autres types de cet événement ne
créent pas de toast, afin d'éviter les doublons avec les confirmations d'action.
Tous les retours d’erreur et de succès des parcours Viewer et Admin, y compris
les erreurs de chargement, les validations métier et les mutations de formulaire,
utilisent le même bus de popup. `DashboardToastRuntime` monte un hôte unique au
layout racine pour couvrir aussi le chargement initial et les changements de
route; les événements émis avant son abonnement sont conservés brièvement puis
rejoués. Les messages sont présentés séquentiellement, avec `role="alert"` et
annonce assertive pour une erreur, `role="status"` et annonce polie pour un
succès, fermeture explicite et retrait automatique après cinq secondes. Les
erreurs identiques répétées sont regroupées pendant deux minutes pour éviter
qu’un rafraîchissement périodique ne remplisse la file. Les boutons Réessayer, les champs et les dialogues de reprise restent disponibles. La popup globale est l’unique rendu du message d’erreur ou de succès; les vues locales gardent uniquement les contrôles de reprise et le contexte métier utile, sans répéter le même texte dans un panneau ou un dialogue.
Le toast partagé utilise une surface sombre translucide, une barre latérale
colorée selon le résultat, un titre distinct et jusqu’à deux lignes de message.
Sur petit écran il repasse dans le flux normal, centré avec une marge courte,
afin de ne pas recouvrir le contenu; les propriétés de placement fixes du
desktop y sont annulées. Dans `/admin/users`, activer
ou désactiver un compte passe par une modale localisée qui nomme le pseudo;
seule l’action Confirmer appelle l’API, tandis qu’Annuler ferme la modale sans
mutation.
Quand ce toast mobile est présent, le shell dashboard Admin et Viewer réserve
7 rem de hauteur pour sa place dans le flux; le document reste borné au
viewport et seul le contenu du dashboard conserve son défilement interne.
Les erreurs du chargement initial de profil Viewer/Admin suivent aussi cette
règle : le bouton « Réessayer » reste affiché sous le titre de chargement, sans
copie locale de l’erreur. L’inventaire Lots Admin réutilise son contrôle de
chargement pour relancer la requête et le libelle « Réessayer » après un échec.
Dans Appareils associés, un échec de révocation reste annoncé par la popup
globale; la liste et le bouton « Révoquer » restent disponibles pour réessayer.
À l’ouverture du panneau, le focus passe au premier contrôle disponible, ou au
panneau lui-même si son contenu est vide/en chargement; Échap le rend à la
cloche et un clic extérieur ferme le panneau.
La gestion et l’historique des annonces restent dans l’espace admin.

Les tests unitaires ciblés couvrent le chargement, le comptage de toutes les
publications, le stockage local du statut de lecture, la navigation clavier,
le maintien du focus après interaction avec le backdrop, le contenu texte brut
et la taille minimale du bouton de fermeture. Ils valident
la logique du composant dans Vitest/jsdom, pas le focus ou le rendu calculé dans
un navigateur. Le contrôle CSS lit la feuille depuis la racine du package afin
de rester compatible avec le résolveur de modules de Vitest.
Les tests d'icônes de la vitrine acceptent les formats PNG et WebP produits par
le registre partagé; ils vérifient le rendu d'une image sans imposer son format
de fichier lorsque le dérivé runtime change.
Le setup jsdom fournit également `window.matchMedia` avec un résultat bureau
par défaut, tout en laissant les tests redéfinir la préférence mobile ou de
réduction des animations lorsqu’ils la vérifient explicitement.

L'état vide de la collection Récompenses centre son icône et son message dans
l'espace disponible sans bordure ni fond imbriqué, sans augmenter la hauteur du
panneau ni créer de défilement artificiel. Le message « Sélectionne une carte »
dans le détail vide suit la même règle. Les listes longues gardent leur scroll
interne violet; aucune carte ou récompense n'est créée si elle n'est pas
renvoyée par le backend.

## Variable d'environnement

- `NEXT_PUBLIC_API_URL` : URL de base de l'API backend, appelée directement
  depuis le navigateur. Valeur par défaut : `http://localhost:3001`. Le build
  Docker la transmet à Next.js et ajoute automatiquement son origine HTTP et
  WebSocket à la directive CSP `connect-src`.

Pour le déploiement Dokploy de production, cette variable doit cibler
`https://api.skkup.fr`. Le domaine `https://api-staging.skkup.fr` est réservé
à la préproduction et ne doit pas être embarqué dans le frontend public.

## Vérifications

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run typecheck` vérifie aussi la cohérence des unions d’icônes `SkkupIcon`,
la présence des mêmes clés de traduction FR/EN et les options reconnues par
`Intl.NumberFormat`.
Le test des styles des boutons dashboard analyse les blocs CSS avec une
expression compatible avec la cible TypeScript ES2017, sans changer les
déclarations visuelles qu’il vérifie.

## Tests navigateur

Les jobs CI ciblent les labels Linux génériques des runners auto-hébergés du projet afin que les deux runners VPS disponibles puissent exécuter les contrôles en parallèle.

La configuration Playwright laisse jusqu'à 30 secondes aux assertions de visibilité du shell et 60 secondes à chaque scénario afin d'absorber la compilation à froid, l'hydratation Next.js et le parcours clavier complet lorsque le runner exécute la suite avec un seul worker. Le parcours clavier focalise tous les nœuds rendus dans une seule évaluation navigateur puis vérifie `document.activeElement`, pour éviter que l'attente d'actionability de Playwright ne masque le résultat sur les runners VPS.

Le scénario `extension-keyboard-a11y.spec.ts` attend la réponse HTTP 200 de
`/auth/session` avant de focaliser le bouton d’appariement. Le contrôle visible
du bouton seul ne prouve pas que React a hydraté ses gestionnaires clavier.

`e2e/dashboard-notifications-popover.spec.ts` exerce le menu d'annonces avec
des réponses API et une session entièrement mockées dans Playwright, sans
`storageState`, compte ni données réelles. Il couvre les topbars Viewer et
Admin en desktop et viewport mobile court, le placement fixed, les états lus,
le focus/Échap, la pagination et les reprises après erreur. Pour l'exécuter
seul avec un serveur Next isolé et une API locale interceptée :

```bash
env -u QA_EMAIL -u QA_PASSWORD -u QA_STORAGE_STATE \
  NEXT_PUBLIC_API_URL=http://127.0.0.1:3001 QA_PORT=3100 \
  npx playwright test e2e/dashboard-notifications-popover.spec.ts --project=desktop
```

Le contrôle `npm run test:e2e` lance un smoke test Chromium sur ordinateur et mobile. La matrice live DASH-V3 couvre les 14 routes déclarées aux largeurs 320, 768 et 1280 px, ainsi qu'un contrôle paysage avec zoom 200 %. Elle vérifie l'absence de débordement horizontal, la présence d'un titre accessible, les noms des contrôles, leur focus, les labels de champs, les alternatives des images, le respect de `prefers-reduced-motion` et, sur les contrôles tactiles explicites, une zone minimale de 44×44 px. Les preuves live authentifiées nécessitent `QA_BASE_URL` et soit `QA_EMAIL`/`QA_PASSWORD`, soit `QA_STORAGE_STATE` pointant vers une session QA existante. Avec un storage state, aucun login ni secret n'est généré et la session est réutilisée telle quelle. Pour la stack Docker locale, `docker-compose.override.yml` peut publier les routes HTTPS sur `https://localhost` et `/api`; définir `QA_LOCAL_HTTPS=1` pour accepter le certificat local dans Playwright. La CI lance aussi ce smoke test sans cible QA externe, sur un port isolé, afin de toujours tester le frontend issu du commit contrôlé et d'éviter les collisions avec un déploiement déjà présent sur le runner.

Le contrôle complémentaire `npm run test:e2e:chrome-responsive` utilise Google Chrome stable (`channel: chrome`) dans une fenêtre headed, sans émulation du viewport (`viewport: null`). Il est prévu pour Linux sous Xvfb 1920×1200×24 et lance une fenêtre de 1920×900 afin d’éviter la maximisation automatique avant les sondes de hauteur. `QA_PORT` choisit le serveur Next isolé (3100 par défaut); `QA_BASE_URL=http://127.0.0.1:3000` cible le frontend Docker local habituel sans démarrer ce serveur. La configuration découvre uniquement `e2e/chrome-window-responsive.spec.ts`; la configuration générale `playwright.config.ts` exclut ce fichier pour que les contrôles de fenêtre réelle ne soient pas rejoués dans un viewport émulé. La suite vérifie la policy Chrome `BookmarkBarEnabled` en CI, les routes publiques, le breakpoint CSS à 899/900/901 px, puis `/dashboard`, `/admin`, `/dashboard/extension` et `/admin/users` avec la barre de favoris visible. Sur les écrans permettant ces dimensions, les pages sont contrôlées aux viewports intérieurs exacts 1920×963 et 1920×953; sinon deux hauteurs réelles courtes, déduites de la hauteur d’écran disponible et de l’interface Chrome, sont enregistrées. Ce parcours utilise un profil temporaire dont la barre de favoris est activée avant le démarrage; il confirme que la barre réduit bien la hauteur utile, sans modifier le profil Chrome de l’utilisateur. Le smoke exige un document fixe et `window.scrollY === 0`; sur chaque dashboard, il ajoute un marqueur absolu invisible au scroller interne dédié pour qu'une vraie molette fasse progresser son `scrollTop` sans changer la disposition CSS du scroller ni déplacer le document. Le marqueur disparaît avec le contexte Chrome éphémère; cela vérifie le scroll du conteneur mais ne remplace pas un scénario avec une longue liste de données métier réelle. Pour `/dashboard/extension`, les quatre panneaux, leurs textes et actions, les étapes et les deux illustrations sont mesurés dans leurs cadres; la grille doit occuper la hauteur disponible sans ajouter de piste vide sous 1000px. La spec `e2e/dashboard-extension-i18n-responsive.spec.ts` vérifie également la route seule en viewport Playwright 1920×963 et 1920×953, en français et anglais; elle complète la mesure headed Chrome et ne la remplace pas. Pour `/admin/users`, une fixture longue vérifie que le panneau de profil défile en interne et que les lignes tickets/série restent atteignables sous le bouton d’action. Les images eager du premier viewport doivent être chargées et garder leur ratio; les images explicitement `loading="lazy"` sont vérifiées après défilement dans le viewport afin de respecter leur chargement différé natif. Elles doivent rester dans leurs limites de clipping; l’illustration d’installation Extension est limitée à 15vh en hauteur courte pour ne pas être coupée par sa carte. Les fixtures bloquent les écritures métier. Les mesures JSON et les captures initiales/après molette sont enregistrées sous `test-results/chrome-responsive`; ces captures montrent le viewport de page, tandis que la mesure `outerHeight - innerHeight` consigne l’espace pris par l’interface Chrome et la barre. Ce contrôle complète, sans remplacer, la suite intégrale `npm run test:e2e`.

Le scénario `e2e/dashboard-home-scratch-draw-responsive.spec.ts` contrôle les inventaires remplis d’une, deux et trois cartes, les cartes classic/premium, le CTA et un lot de tirage dont le nom dépasse deux lignes. Il utilise cinq viewports déterministes, dont 1920 × 1080, 1920 × 963, 1920 × 953 et deux formats étroits. Pour le lancer sur le Docker local Skkup, depuis `frontend`, exécuter `env -u QA_EMAIL -u QA_PASSWORD -u QA_STORAGE_STATE QA_BASE_URL=http://127.0.0.1:3000 npm run test:e2e -- --project=desktop --workers=1 e2e/dashboard-home-scratch-draw-responsive.spec.ts`. Aucun storage state n’est utilisé. Les requêtes externes et mutations sont bloquées; le POST de comptage des annonces non lues est uniquement mocké. Les mesures JSON et captures ciblées sont écrites dans le work item QA actif.

Sur les postes locaux, le contrôle Chrome choisit la largeur réellement disponible jusqu’à 1920 px et les hauteurs utiles offertes par l’écran. La sonde de breakpoint remet d’abord une fenêtre maximisée à l’état normal avant de régler 899, 900 et 901 px. En CI, les dimensions Xvfb 1920 × 1200 et une zone de page de 1920 px restent exigées.

Les parcours fonctionnels ciblés suivent les contrats UI actuels sans retirer de couverture métier : l’inscription vérifie le POST de création puis l’ouverture de la modale de vérification sur `/inscription`, avec les états transport accepté/indisponible; la participation à un tirage vérifie le POST réussi et la disparition du bouton « Participer »; le règlement public utilise les boutons de sommaire pour sélectionner les articles 3 et 12; le cockpit Admin vérifie ses groupes de pilotage et liens vers le tirage; les récompenses suivent la collection, le détail de carte, le CTA de grattage et la confirmation. Ces scénarios sont définis dans `inscription-reglement.spec.ts`, `dashboard-raffles-functional.spec.ts`, `reglement-public-responsive.spec.ts`, `admin-cockpit-functional.spec.ts` et `dashboard-rewards-functional.spec.ts` et s’exécutent toujours dans la suite complète.

La passe de couverture `e2e/all-modal-audit.spec.ts` ouvre les modales Viewer activité, édition/suppression du compte, carte à gratter, annonce et Boutique, ainsi que les modales Admin partenaire, statut utilisateur, Shop création/import, Raffle création/édition/remise et annonce lecture/création/édition. Elle prend une capture par état aux viewports 1920×953 et 390×640. Les sessions, réponses d’API et données sont fictives et interceptées par Playwright; les changements métier ne sont ni soumis ni persistés. Pour la lancer sur le Docker local Skkup, depuis `frontend`, exécuter `env -u QA_EMAIL -u QA_PASSWORD -u QA_STORAGE_STATE QA_BASE_URL=http://127.0.0.1:3000 npx playwright test e2e/all-modal-audit.spec.ts --project=desktop --project=mobile --workers=1`. Les captures et contextes d’erreur sont créés sous `test-results/all-modal-audit-*`, ignorés par Git et remplacés au lancement suivant de Playwright. Chaque dialogue vérifie le focus initial dans la modale et les retours Tab/Shift+Tab aux deux bornes. Les dialogues sont fermés par Échap, Annuler ou X selon leur parcours; la restitution du focus au déclencheur persistant est contrôlée lorsqu’il existe. La modale Activity contient 16 entrées synthétiques pour vérifier le scroll interne au wheel, le maintien immobile de la page et du dashboard derrière, puis sa fermeture par clic extérieur sans appel API métier. Le retour de focus après clic extérieur est corrigé: la fermeture s’exécute après le clic complet, dont l’action par défaut est annulée. La passe Chromium ciblée contre Docker `http://127.0.0.1:3000` a validé 8/8 cas Activity et Historique Boutique dans les projets desktop/mobile et aux viewports 1920×953/390×640. L’édition d’un tirage revient au bouton Gérer de sa ligne après Annuler et après X; le détail d’annonce Viewer revient au bouton Notifications, car l’entrée sélectionnée est retirée du popover lors de son ouverture. Pour Raffle création/édition, la passe défile aussi le formulaire jusqu’au footer, vérifie que l’aide SHA-256 et les actions restent atteignables et que le scroll de la page derrière reste stable. Les tests de composants ciblés couvrent aussi les états required, pending, succès et refus des créations Partenaire, Shop et Raffle, l’import de codes, la remise d’un lot, l’activation en attente sans clic doublon et le succès de l’édition d’annonce; ces mutations sont mockées et la spec E2E ne les soumet pas. Les autres états d’erreur, de traitement et de double soumission restent couverts par les tests de composants ou les autres scénarios ciblés, pas par cette spec.

Le scénario `dashboard-rewards-functional.spec.ts` utilise des fixtures explicites pour la session, le profil, les cartes, les tickets et les annonces, dont `/viewer/announcements/unread-count`. Un garde réseau journalise puis bloque les requêtes vers l’API locale sur les ports 3001 qui ne correspondent pas à une fixture, afin que le parcours n’envoie pas de trafic réel au backend.

Le scénario `dashboard-remote-image-fallbacks.spec.ts` exerce les routes Boutique et Tirages réelles avec des fixtures synthétiques, force une image externe en HTTP 404, vérifie les pictogrammes locaux de remplacement et bloque les appels backend non simulés.

Les E2E des destinations publiques, du compte, de l’activité, du règlement et des tirages suivent les libellés, routes et interactions rendus par les composants actuels. Les assertions de focus mobile ouvrent le menu repliable avant d’auditer ses liens; les fixtures du cockpit reproduisent l’imbrication CSS du shell Admin. Ces ajustements gardent les contrôles fonctionnels et responsive dans la suite Playwright complète.

L’E2E `dashboard-account-functional.spec.ts` vérifie l’interface anglaise et
la validation d’une confirmation de mot de passe différente; il garantit
qu’aucun `PATCH /auth/password` n’est émis dans ce cas. Le succès du changement
de mot de passe et la navigation `router.push` sont couverts par le test
unitaire `components/auth/ChangerMotDePasse.test.tsx`, sans dépendre du
transport cross-origin vers l’API.

La fixture de `responsive-accessibility.spec.ts` normalise les routes API
directes (`/me`) et celles servies derrière le proxy Docker (`/api/me`) ; le
même contrôle de visite automatique peut donc être rejoué avec le frontend
local ou la stack HTTPS Docker.
Les captures Admin responsives ciblent maintenant `/admin/shop`; un test
séparé vérifie que l’ancienne route `/admin/lots` aboutit à la Boutique. La
matrice secondaire live DASH-V3 vérifie `/admin/shop` directement afin de ne
pas traiter la redirection de compatibilité comme une page d’inventaire.

La suite `dashboard-viewer-main-live.spec.ts` couvre également le dashboard
principal viewer aux trois largeurs comparables 320, 768 et 1280 px. Elle
capture les sections actuelles du dashboard, les KPI, les PNG effectivement
chargés, les contrôles nommés, le focus et l'absence de débordement. Elle ne
mocke pas l'API et nécessite une session authentifiée ainsi que des données déjà
présentes dans la cible. Pour tester la stack Docker publiée sur l'hôte local,
utiliser le même nom d'hôte `localhost` pour `QA_BASE_URL` et l'API afin que le
cookie de session host-only soit partagé entre les ports du frontend et du
backend. Le seed `local:seed-demo` prépare un volume de données réaliste sans
remplacer les comptes existants.

Les règles responsive admin sont strictement limitées au shell admin et ont été vérifiées pour 1280, 768 et 320 px. Elles empilent les espaces de travail, transforment les lignes d'inventaire et utilisateurs en cartes lisibles et empêchent les actions ou libellés essentiels de sortir de l'écran, sans modifier le viewer ni le contrat métier.

La pagination, les onglets et les lignes sélectionnables de `/admin/moderation`, ainsi que les onglets utilisateurs, imposent une zone d'action minimale de 44×44 px, y compris pour les boutons précédent et suivant, afin de respecter la cible tactile sur tous les viewports.

Le lot DASH-V3 des écrans admin secondaires renforce la densité des KPI, la
hiérarchie des filtres et des listes master/detail, les badges de priorité, les
médias disponibles et les chronologies d'audit/modération. Il reste limité aux
valeurs déjà renvoyées par l'API : les états vides, les métadonnées absentes et
les preuves non disponibles restent explicitement affichés. Les règles sont
scopées aux routes secondaires et ne modifient ni les contrats ni le cockpit
admin principal.

La page d'ensemble admin expose un seul titre « Administration Skkup » comme
H1 dans la topbar. Les KPI proviennent toujours du résumé API. Les quatre
panneaux suivent la grille de la référence, Tirages/Signalements puis
Lots/Annonces; leurs trois lignes utilisent les pictogrammes officiels, les
valeurs et les états issus des réponses GET. L'accueil ne déclenche aucune modale et
n'affiche pas d'indicateur « À jour ».
À 1920×1080, les deux rangées de panneaux partagent la hauteur disponible du
cockpit et les rangées de données s'étirent à l'intérieur; le document conserve
un seul viewport sans défilement de page.

Les écrans secondaires viewer reprennent cette hiérarchie visuelle pour les
streams, récompenses, historique et extension : cartes média, filtres,
master/detail, états de chargement, vide et erreur, ainsi que les adaptations
mobile. Les styles n'ajoutent aucun champ métier ; les valeurs et les états
restent ceux des contrats déjà chargés par chaque écran.

À l’ouverture du menu du compte, le focus arrive sur le premier contrôle
actionnable. Échap referme le menu et rend le focus au bouton pseudo; Tab et
Maj+Tab restent dans ses contrôles.

Le bloc titre du dashboard utilisateur utilise son pictogramme de progression,
sans logo S ni indicateurs KPI. Le logo n'est pas répété dans la barre
supérieure, où le menu du compte reste le point d'accès à l'identité et aux
actions du profil.

Les images de la section « Comment ça marche » de la vitrine n'affichent plus
de badge superposé indiquant une génération par IA. Les photos gardent la même
scène, avec le t-shirt noir dans les scènes install, watch et reward, l'avant-
bras nu dans l'étape points et le coffret fermé dans reward. Le texte alternatif
de reward décrit désormais le coffret visible sans inventer son contenu.

Le lot admin final applique la même fidélité aux références du cockpit, des
tirages, des lots et des annonces/contenus : densité des KPI, hiérarchie des
actions, médias disponibles et états explicites. Il reste limité aux données
API déjà rendues et ne change aucun contrat métier.
Les quatre icônes KPI visibles du cockpit Admin sont chargées sans délai afin
d’éviter une case vide au premier rendu; cette priorité concerne uniquement
ces icônes critiques et ne change pas le chargement différé des autres actifs.
Le KPI Tirages passe lui aussi par `SkkupIcon` et Next Image, en conservant la
taille 52 px, le chargement prioritaire et la même source PNG. Une mesure
Playwright authentifiée de production avait trouvé le PNG brut de 698 602 octets
chargé dans ce KPI. Après rebuild Docker local, le GET
`/_next/image?url=%2Fassets%2Fdashboard%2Ficons%2Fraffle-ticket.png%3Fv%3D5d2f9ea9&w=64&q=75`
répond HTTP 200 (`image/png`), 1 178 octets en 69,8 ms. Cette mesure locale
confirme le chemin optimisé dans Docker; elle ne mesure pas le transfert actuel
ni le gain en production, qui reste à vérifier après déploiement.

À 320 px, les cartes du catalogue `/admin/shop` passent en pile et les actions
restent regroupées sous les métadonnées pour éviter les débordements.

Prérequis : installer Chromium avec `npx playwright install chromium` avant la première exécution locale.

Pour conserver les captures d'une campagne live hors du dossier nettoyé par
Playwright, définir `QA_CAPTURE_DIR`, par exemple
`QA_CAPTURE_DIR=../docs/quality/evidence/dash-v3-final-captures/post-3a27445`.
Les blocs du dashboard n'affichent pas de chevrons décoratifs. Les liens d'accès restent visibles avec leur libellé afin de préserver la navigation et l'accessibilité.

Les dashboards restent chargés par l'API au démarrage, puis invalident automatiquement leurs sections concernées lorsqu'un événement WebSocket de points, de série, de carte, de tirage ou d'inscription utilisateur est reçu. Aucun bouton de rafraîchissement manuel n'est requis pour ces changements.

Dans la navigation latérale du dashboard Viewer, le lien `/dashboard/reglement` s’affiche comme « Règlement & CGU » en français et « Rules & Terms » en anglais. Le sélecteur conserve les titres officiels complets des deux documents. Les préfixes numériques sont retirés uniquement de leurs titres de section dans le Viewer; la source juridique, les références numériques du corps et les autres rendus conservent leurs numéros. Ses boutons restent compacts et ne s’étirent pas pour remplir la hauteur du panneau; la hauteur de cible reste au moins 44 px. Sur mobile, seul le panneau du document défile; la page dashboard reste calée sur le viewport.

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

La route privée historique `/dashboard/streams` redirige vers `/dashboard`.
La page publique `/streams` et ses cartes de catalogue ont été retirées. L’accueil
Viewer conserve le lien vers la collection complète dans Récompenses.

Le dashboard viewer regroupe désormais le hero de progression et ses trois indicateurs dans un même conteneur visuel. Les indicateurs restent séparés par des panneaux internes et s'empilent automatiquement sur les petits écrans.

Les retours de succès et les résultats informatifs Viewer utilisés par
l’événement local de notification apparaissent sous la rangée du header,
alignés au bord droit du menu de compte. Le toast s’annonce avec `aria-live`,
disparaît automatiquement et ne modifie pas la hauteur du hero ou des cartes
du dashboard. Ces confirmations d’action restent séparées des annonces et du
badge de la cloche.

La carte « Prochain tirage » du dashboard viewer charge les tirages publics via
`GET /raffles` et ne présente que le prochain tirage au statut ouvert : aperçu
des deux premiers lots au maximum, date, participation personnelle et
inscription via le parcours existant. Un lien mène à `/tirages` pour voir les
lots restants. La carte distingue le chargement, l’erreur (avec réessai) et
l’absence de tirage; dans l’état vide, l’icône ticket est rapprochée du texte
dans la même carte. La description détaillée reste sur cette page afin que la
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
Les liens latéraux Viewer et Admin désactivent le préchargement spéculatif des
routes (`prefetch={false}`) : leurs feuilles CSS ne sont ainsi téléchargées qu'à
l'ouverture de la page, au lieu de précharger toutes les destinations visibles
du menu.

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
les transitions visibles dans la chronologie. L’éditeur ne présente qu’un seul
onglet Historique, car l’ancien onglet Révisions affichait les mêmes événements.
Le chargement complet de l’historique est conservé, notamment pour retrouver
l’événement d’archive nécessaire à la restauration. Les modifications de contenu ne
changent pas le statut; les annonces archivées ne sont pas éditables. Le champ
historique `actif` reste un alias de compatibilité et n’est pas la source d’état
de l’interface. Si l’enregistrement échoue, l’erreur est annoncée dans la
modale, associée au dialogue et visible au-dessus de son voile; le dialogue et
les champs du brouillon restent ouverts pour permettre une correction ou une
nouvelle tentative.
Les cinq actions métier du journal (`CREATED`, `UPDATED`, `PUBLISHED`,
`ARCHIVED`, `RESTORED`) ont des libellés français et anglais selon la langue du
site. `CUSTOM_EVENT` est aussi traduit; les autres actions inconnues gardent
leur identité sous une forme lisible (préfixe technique et séparateurs retirés)
avec un contexte localisé. En français, elles commencent par « Événement : »;
en anglais, elles gardent uniquement leur nom humanisé. Par exemple,
`FUTURE_ACTION` devient « Événement : future action » et « Future action ».
Les valeurs API et les événements consommés pour la restauration restent
inchangés.

Le journal Admin présente des changements compréhensibles plutôt que les
métadonnées JSON internes. Il compare uniquement les instantanés `previous` et
`current` présents dans l’événement, traduit les noms de champs, statuts et
dates, et ne montre pas les champs inchangés. Le texte avant/après se déplie
dans une section dédiée. Les anciens événements sans instantanés n’affichent
que les faits enregistrés (par exemple titre, statut et état actif d’une
création); aucune valeur manquante n’est déduite. Le pseudo est affiché quand
il existe, sinon l’auteur est présenté comme Administrateur.
Le panneau est intitulé « Activité de l’annonce » en français et
« Announcement activity » en anglais. Son défilement reste dans la modale;
sur mobile, les dernières valeurs sont atteignables sans faire défiler la page.
Les dates absentes restent explicites selon le champ (« Non planifiée » pour le
début, « Aucune date de fin » pour la fin); un statut historique inconnu est
présenté comme « Autre statut » sans exposer son code interne.

Le formulaire présente les limites de l’API dès la saisie: titre de 1 à 160
caractères et message de 1 à 2 000 caractères, avec compteur. Les valeurs sont
nettoyées des espaces au début et à la fin avant l’envoi; une valeur vide après
nettoyage est refusée et reliée au champ fautif. Les deux dates sont
facultatives, mais leur ordre est vérifié avant l’appel API. Une soumission en
cours désactive les champs et les actions, et un verrou synchrone empêche une
double requête. En cas d’erreur API, le texte saisi reste intact et l’erreur
localisée est annoncée dans le dialogue. La grille des dates passe sur une
colonne étroite pour garder les contrôles lisibles sur mobile.

Les dialogues de création et d’édition restent contenus dans le viewport; le
panneau du formulaire défile indépendamment et les actions restent visibles en
pied de dialogue. Le résumé de l’annonce sépare titre, dernière mise à jour et
statut. Sur mobile, le voile couvre aussi le menu Admin. Ces ajustements sont
limités à l’éditeur d’annonce et gardent la fenêtre opaque pendant l’animation
d’entrée du dashboard; ils ne modifient pas les appels API ni les statuts.
Sur mobile, Annuler et la transition de statut forment un groupe secondaire,
tandis que l’enregistrement occupe une rangée pleine largeur. Les dates restent
des contrôles natifs `datetime-local`, présentés dans la langue active pour que
leur format visible ne dépende pas de la locale système du navigateur; leur
valeur locale est convertie en ISO UTC pour l’API.

Le dashboard viewer continue de charger les annonces paginées avec
`GET /viewer/announcements`; cette route exige un JWT de session authentifié,
et non un rôle Viewer seul, et ne renvoie que les annonces publiées. Les dates
futures ou passées ne masquent pas une annonce publiée. Cela est distinct du flux public historique
`GET /announcements/active`.

Au montage, le Viewer précharge la première page et calcule une fois le badge
avec `POST /viewer/announcements/unread-count`; le préchargement initial ne
déclenche pas un second calcul. Changer la langue ne relance ni ce comptage ni
le chargement des annonces. Le Viewer réactualise ensuite la liste et le badge
lorsqu’il reçoit `raffle:status`; ce rafraîchissement n’affiche aucun toast,
et les annonces restent consultables depuis la cloche. Sur
le Dashboard, `TableauDeBord` relaie le signal vers la Topbar via un événement
local et reste propriétaire de l’unique connexion Socket.IO. Sur les autres
pages Viewer, la Topbar conserve sa connexion temps réel. Les événements ne
remplacent pas le chargement REST au démarrage ou à l’ouverture du menu.

Les tests ciblés se lancent depuis `frontend/` avec
`npm test -- src/components/admin/AnnouncementsAdminV3.test.tsx` et
`npm test -- src/app/(dashboard)/admin/(admin)/announcements/page.css.test.ts`;
ils couvrent les actions via clients API simulés et ne prouvent pas la
persistance backend.

## Illustrations des tickets à gratter

L’accueil Viewer dessine les trois cartes violettes de la maquette en CSS et
utilise uniquement le wordmark officiel `public/assets/brand/logos/skkup-wordmark-transparent.png`.
L’icône de ticket dans la zone argentée vient du registre officiel `SkkupIcon`.
La fenêtre de grattage conserve les visuels Classic/Premium existants; leur type
est choisi selon le palier, à partir de 14 jours. Le gain reste masqué jusqu'à
la confirmation par l'API après 90 % de surface grattée.
Le libellé Canvas « GRATTE POUR RÉVÉLER » est centré sur l’ouverture du masque
et sa largeur est bornée à la zone alpha réelle du foil, pour garder toutes les
lettres visibles sur Classic/Premium au viewport mobile. Le dialogue place le
focus à l’ouverture, confine Tab et Maj+Tab même si le focus sort du dialogue,
ferme avec Échap sauf pendant la validation, puis restitue le focus au
déclencheur avec `preventScroll`.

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

Le KPI ticket du Viewer transmet sa version d’actif avec `?v=<sha256-prefix>`
à Next Image. Un fragment `#v=` passé directement à `next/image` est encodé
dans l’URL source et empêche le chargement optimisé; le registre `SkkupIcon`
convertit ses fragments internes en paramètres avant de rendre l’image. Par
défaut, le composant passe aussi à Next Image une indication `sizes` égale à
la taille intrinsèque du pictogramme en pixels. Les icônes de 24 à 52 px ne
choisissent ainsi plus une variante d’image pouvant couvrir toute la largeur du
viewport; les illustrations fluides fournissent leur propre `sizes` explicite.

## Composition desktop Admin

### Structure contrôlée par référence

| Route                    | Source principale                                     | Structure conservée pour la maquette                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard`             | `components/dashboard/TableauDeBord.tsx`              | KPI points/série/tickets, cartes à gratter/prochain tirage, activité/participations; dates d’activité relatives depuis les timestamps API. Quand l’inventaire est vide, le pictogramme de carte à gratter reprend la taille fluide de l’illustration du prochain tirage (jusqu’à 120 px à 1920 px), reste contenu dans son panneau et garde le texte centré et lisible. L’état vide de « Tes participations » reste textuel, sans icône. La première cellule Activité récente est rapprochée de son introduction; les rangées gardent leur hauteur naturelle compacte et ne s’étirent pas pour remplir le panneau.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `/dashboard/recompenses` | `components/dashboard/CentreRecompenses.tsx`          | Ruban KPI segmenté au format visuel Annonces, fluide sur les tailles d’écran prises en charge, avec indicateurs propres à Récompenses; total « Tickets acquis » dans le ruban, sans panneau redondant. Les cartes utilisées sont exclues de la grille et du détail sans modifier les données API; le KPI total conserve la collection complète et le KPI disponibles compte les seules cartes grattables. Après un grattage, une autre carte disponible est sélectionnée, sinon les panneaux affichent leurs états vides. La grille desktop compacte reste à quatre colonnes avec le ratio 4:3; ses rangées gardent leur hauteur naturelle au lieu de s’étirer dans le panneau. Le scroller interne ne s’active que lorsque le contenu dépasse. L’icône de l’état vide reste à sa taille de 1,875 rem.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `/dashboard/boutique`    | `components/dashboard/BoutiqueViewer.tsx`             | Titre dans la topbar, solde de points à droite du titre du catalogue, catalogue/détail en deux panneaux et achats en rangées icône/nom/date relative/action; aucun indicateur « À jour » n’est affiché sur cette route. La rangée KPI séparée est supprimée et l’espace est réparti entre les panneaux; le défilement des contenus reste confiné à leurs blocs, avec pagination conservée. Les images d’article conservent leur chargement distant actuel; si elles échouent, le pictogramme de leur type est affiché dans le même emplacement que lorsque l’URL manque.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/dashboard/tirages`     | `components/raffles/ListeTirages.tsx`                 | Titre unique dans la topbar; champ de recherche avec loupe optimisée positionnée à l’intérieur, sans filtre de statut côté Viewer, et lignes avec icône, titre, statut et échéance; détail sélectionné avec lot et participation. À partir de 1200 px, le titre de la liste et la recherche sont alignés sur une même rangée. Le panneau de détail commence plus près du bord supérieur. Le Viewer ne propose pas de filtre de statut: la recherche s’applique à toute la liste. Les états Beacon en attente et ronde manquée restent visibles dans les lignes et le détail; les vues publiques conservent leurs six filtres de statut. Le résumé du détail utilise le format KPI segmenté commun: icône à gauche, libellé et valeur empilés; ses métriques gardent leurs propres libellés et pluriels. Sur le dashboard, la sélection d’un tirage publié charge son résultat GET et rend les lots gagnés; les pseudos ne sont pas publiés sans consentement enregistré, et le composant affiche un libellé générique bilingue. La route publique continue de précharger les résultats publiés. Le bouton « Participer » du dashboard reprend le pictogramme officiel `play` du registre Skkup à 31 × 31 px au viewport CSS 1920px, centré avec le libellé comme sur la maquette; la route publique conserve son bouton texte. Les données et les actions restent celles de l’API; au desktop, les champs suivent la maquette officielle. Les images distantes de lot gardent leur URL et leur chargement actuels lorsqu’elles répondent; en cas d’échec, les vues liste/détail montrent le pictogramme ticket et la liste des lots celui du cadeau, comme lorsque l’URL manque. |
| `/dashboard/reglement`   | `components/legal/LocalizedReglementDocument.tsx`     | Sélecteur des deux textes officiels français versionnés, rendus en HTML depuis la même source que les modales publiques et l’inscription.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/dashboard/extension`   | `components/i18n/LocalizedDashboardExtensionPage.tsx` | Titre unique dans la topbar; quatre panneaux association/plateformes, installation, génération de code et étapes. À partir de 1600×1000, panneaux desktop suivant la proportion verticale 1.17:1 de la maquette; illustrations laptop et installation conservées, tuile d’installation inclinée. Les plateformes, codes temporaires, appareils et actions restent reliés aux API.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `/dashboard/compte`      | `components/dashboard/CompteViewer.tsx`               | Profil, informations du compte, parrainage et statistiques cumulées dans la structure en panneaux gauche/droite; les trois panneaux réutilisent le composant partagé `skuup-dashboard-panel`, ses surfaces, bordures, rayons, espacements et couleurs de texte viennent des tokens dashboard communs à Viewer/Admin. À 1920×953, le shell et la grille restent contenus dans le viewport; seuls les contenus de panneau qui dépassent disposent d’un défilement interne. Le formulaire de mot de passe garde une seule action Enregistrer espacée des champs; aucune action Annuler n’est proposée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/admin`                 | `app/(dashboard)/admin/(admin)/(home)/page.tsx`       | H1 dans la topbar, 4 KPI, panneaux illustrés en grille 2×2 dans l'ordre Tirages/Signalements puis Lots/Annonces; données GET et liens conservés, sans modale sur l'accueil. Les états vides des quatre listes centrent le message dans la zone disponible sans cadre pointillé intérieur; la hauteur des panneaux reste inchangée. Les écarts, espacements et scrollbars de cette page consomment les tokens partagés du dashboard; ses grilles, densité et colonnes restent propres au cockpit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/admin/raffles`         | `components/admin/RafflesAdminV3.tsx`                 | Titre dans la topbar, quatre KPI à icônes, puis CTA « Nouveau tirage » entre les KPI et la table N°/titre/date/statut/lots/actions, sans recherche desktop. La bande KPI, l’alignement des colonnes et la scrollbar interne consomment les tokens partagés du dashboard; les valeurs, statuts et proportions propres au tableau restent spécifiques à la route. Les en-têtes et données des cellules sont alignés à gauche; les boutons d’action de chaque ligne restent centrés. Les dates suivent le format français et les statuts gardent leurs pills colorées; le nombre de lots inclut son unité. Les tirages ouverts peuvent être modifiés dans une modale: titre, description, date et ensemble des lots, avec conservation des champs API non édités comme l’image et le sponsor. Les tirages clôturés ou publiés n’exposent pas cette action, conformément au backend. Le succès et les refus API passent par la notification popup globale. À 1920×1080, le viewport initial du scroller cadre exactement huit lignes; les tirages suivants restent accessibles par défilement interne sans scroll de page. La recherche locale reste disponible hors desktop.                                                                                                                                                 |
| `/admin/shop`            | `components/admin/ShopAdminV3.tsx`                    | Titre dans la topbar; les panneaux Catalogue numérique et Achats récents ont la même hauteur et occupent la hauteur disponible à partir de 1600 px, sans compteurs redondants. Les paramètres partagés de surface vide, typographie de section, alignement, espacements et scrollbar sont consommés depuis les tokens dashboard; la géométrie des deux panneaux, les colonnes et la densité des lignes restent propres à la route. Les cinq lignes de chaque table restent accessibles; les actions suivent l’ordre Modifier, Désactiver, Importer des codes, avec Désactiver indisponible sur les offres inactives. Les icônes utilisent les actifs distincts `discountCoupon` (PROMO_CODE), `giftVoucher` (GIFT_CARD) et `ticket` (RAFFLE_TICKET). Si le contenu dépasse l’espace du panneau, le tableau défile à l’intérieur avec une scrollbar violette visible; la page ne défile pas. L’alias `/admin/lots` conserve sa redirection actuelle vers Boutique et son paramètre `?lot=<id>`.                                                                                                                                                                                                                                                                                                                            |
| `/admin/announcements`   | `components/admin/AnnouncementsAdminV3.tsx`           | Titre dans la topbar; six KPI segmentés calculés depuis le GET; toolbar séparée avec création, recherche et filtres de statut; tableau Titre/Date/Statut avec 12 lignes de référence, pastilles d’état et actions Voir/Modifier. En-têtes et données sont alignés à gauche, groupe de boutons centré dans sa colonne. À 1920×1080, le panneau est dimensionné pour les douze premières lignes et les suivantes restent dans le scroller interne. Le dialogue de création s’ouvre uniquement au clic sur Nouvelle annonce.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/admin/moderation`      | `components/admin/ModerationAdminV3.tsx`              | Titre « Alertes anti-fraude » dans la topbar, ruban KPI segmenté au format Annonces (icône à gauche, libellé au-dessus de la valeur), liste et aperçu master-detail en proportion 55/45, icône de détection et pastille de statut par ligne. À 1920×1080, huit lignes sont cadrées dans le scroller interne; le document ne défile pas. L’aperçu affiche l’utilisateur associé, la session nullable (plateforme/ID/flux/statut), le type, l’horodatage et les détails réellement fournis, avec les actions d’examen existantes. La présentation commune des KPI, panneaux, typographie et scrollbars consomme les tokens du dashboard; densité et proportions restent propres à la route. Aucune conversation ni preuve communautaire n’est supposée. Le panneau de droite contient le détail et les actions, sans modale redondante.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/admin/users`           | `components/admin/UsersAdminV3.tsx`                   | KPI résumé, table pseudo/rôle/statut; en état vide, le message du tableau occupe sa ligne de contenu et le message d’aperçu reste centré dans son panneau, fiche profil avec une action cohérente au statut: Désactiver si le compte est actif, Activer s’il est désactivé. Le KPI, la typographie de section, les états vides, l’alignement de table, les surfaces et le défilement interne utilisent les tokens partagés du dashboard; la géométrie des colonnes et du profil reste propre à la route. À 900 px et moins, un menu de navigation accessible regroupe les liens, puis la liste et l’aperçu s’empilent dans des panneaux opaques; le contenu du dashboard et la table gardent leurs défilements dédiés. Le toolbar de recherche et filtre reste compact sur une ligne, avec le filtre réduit à son icône sous 400 px. Sous 400 px, le panneau liste est ramené à 30 rem et le tableau conserve une largeur interne de 24 rem, avec défilement horizontal tactile dans le panneau pour lire le rôle et le statut sans élargir la page. Les KPI passent en grille 2×2 et les métriques/actions de compte s’adaptent à une colonne sans débordement horizontal.                                                                                                                                               |

Les messages d’absence de données dans les panneaux Rewards et Boutique Viewer,
ainsi que Catalogue/Achats Admin, sont centrés dans la zone disponible sans
bordure ni fond imbriqué. Sur Annonces, le message vide est centré verticalement
dans le scroller de la liste; sur Utilisateurs, le message de table reste dans le corps
du tableau et celui de l’aperçu est centré dans le panneau. Le cadre extérieur
des panneaux reste inchangé. Les états de chargement et d’erreur conservent
leurs traitements visuels distincts.

Les images de produits Boutique et de lots de tirage sont fournies par les données
API et restent chargées depuis leur URL distante. Si le navigateur signale une
erreur d’image, le pictogramme de type ou de tirage/cadeau prend la même place
que le fallback d’une URL absente. Ce comportement préserve le contexte visuel,
mais ne corrige ni l’URL ni l’origine distante: pour attribuer l’échec ou la lenteur,
inspecter l’URL, le statut HTTP, la durée et les octets de la requête dans l’onglet
Réseau du navigateur.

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
Sur Extension, à partir de 1600×1000, la répartition verticale vise environ
1,17:1 et les titres et descriptions sont agrandis. À 901 px de largeur et
jusqu’à 1000 px de hauteur, la page utilise une seule piste pleine hauteur,
répartit ses quatre panneaux en deux rangées égales et compacte textes,
espacements, étapes et illustration pour garder le contenu dans ses cadres.
Les libellés de navigation Viewer desktop passent à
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
interne. Le solde affiché dans l’en-tête du catalogue garde un padding compact
de `.4rem .65rem`, distinct des panneaux dashboard partagés. « À jour » apparaît
uniquement après le succès du GET profil, catalogue
et historique; un échec montre l’état d’interruption.

Le changement de langue met à jour les textes et formats sans relancer les GET
de profil, résumé ou listes déjà chargées. Les mises à jour périodiques, les
actions de l’utilisateur, les reprises après erreur et les actualisations liées
à une reconnexion gardent leurs déclencheurs propres. Les requêtes API distinctes
restent séparées même si leurs résultats couvrent des éléments qui se recoupent.

Le Viewer Tirages desktop reprend la maquette liste/détail: illustration de lot,
statut et échéance dans l’en-tête, sections distinctes « Lots du tirage » et
« Participer au tirage », et six lignes visibles dans la liste. Le statut du
shell reflète le dernier GET réel des tirages et est revalidé périodiquement,
au retour de focus et à la reconnexion. Les échéances visibles utilisent les
jours calendaires Europe/Paris et le CTA reprend « Participer ». Sur desktop,
le détail aligne les blocs Lots et Participer au début de la colonne et omet la
ligne fournisseur absente de la référence. Quand aucun tirage n’est programmé,
le dashboard conserve la même grille, l’en-tête, la recherche et les filtres;
seuls la liste et le détail affichent leur état vide. Le message de liste se
centre dans l’espace restant sous l’en-tête et la barre d’outils; le panneau
détail centre son texte et son lien de règlement sans icône cadeau. La page
publique garde
son panneau vide dédié. Sur desktop, la page fixe le workspace Tirages à la
hauteur disponible sous la barre supérieure; les colonnes liste et détail
gardent la même hauteur avec des données, sans tirage ou sans correspondance,
et leur contenu défile à l’intérieur. En dessous de 901 px, les panneaux
restent empilés. Le Viewer Règlement conserve les douze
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
Le libellé Premium « Ticket de tirage » est centré dans la plaque dorée, avec
une largeur et une taille adaptées afin de rester entièrement visible sur
mobile et desktop. Le scénario Playwright vérifie le résultat après révélation,
mesure son encadrement dans la plaque à 390×844 et 1280×900, et garde un contrôle
de présence sur le libellé Classic.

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
route Viewer. La confirmation de désactivation nomme l’article et explique
l’effet sur les achats et l’historique; Annuler ou Échap ferme sans appel API,
et seule l’action explicite Désactiver déclenche la mutation.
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
Le composant reçoit explicitement le bouton déclencheur pour restituer son
focus après fermeture par le bouton, Échap ou clic sur le backdrop. Les autres
usages gardent le focus actif à l’ouverture comme cible de repli.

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

Les modales de création et modification d’un tirage gardent leur en-tête fixe
et font défiler le formulaire dans une zone dédiée. Le pied d’actions reste à
l’intérieur du cadre, y compris sur petit écran; à la création, l’aide du hash
reste lisible au-dessus des boutons après défilement. La spec `all-modal-audit`
vérifie la géométrie des boutons et l’absence de chevauchement avec cette aide
à 1920×953 et 390×640. Après fermeture ou annulation de l’édition, le focus
revient au bouton « Gérer » qui avait ouvert le détail, même si ce dialogue et
son bouton « Modifier le tirage » ont été démontés pour afficher le formulaire.

Dans la modale détail Tirages, les trois étapes de progression sont empilées en
lignes pour conserver la largeur nécessaire aux libellés, sans couper les mots.

Le panneau de détail Signalements reste dans la page master/detail. Son CTA et
la modale redondante ont été supprimés à la demande du propriétaire; les boutons
de traitement et d’ignorance restent dans ce panneau.

## Pages publiques, règlement et identité visuelle

Les informations du profil utilisent des groupes `dt`/`dd` valides dans la liste de définitions. Les icônes avatar, e-mail, date, série actuelle, édition, en-tête des statistiques et lien vers l’extension sont chargées immédiatement pour rester visibles dans le conteneur de défilement interne. La liste des annonces admin réserve `role="list"` aux annonces; les états chargement, erreur et vide restent des annonces de statut indépendantes. La matrice des routes admin accorde 120 s à sa première navigation vers `/admin/announcements` en CI, après deux dépassements du délai de 60 s observés dans les deux tentatives du run #1843.

Les cartes de la deuxième section centrent leurs métriques et n’ajoutent aucun
cercle bleu autour des icônes. Les pages Connexion et Inscription conservent
leur composition, avec une échelle adaptée au grand écran. Sur Inscription,
l’introduction reprend son échelle `1.35` sur les grandes largeurs, y compris
les fenêtres desktop plus basses. Le conteneur de page garde le viewport fixe
et le formulaire défile dans sa carte si son contenu dépasse l’espace restant.
Le champ facultatif de parrainage suit la même structure label/champ et le même
écart vertical de 2 unités que les autres champs. Les cinq vérifications du mot
de passe restent en grille de trois colonnes et deux rangées.

Les modales Règlement, CGU et Confidentialité partagent une hiérarchie de
titres sans cadres : les catégories sont plus grandes que les sous-sections,
et le numéro est séparé du libellé sans point accolé. Les textes français
conservent leur intitulé accessible intégral; les libellés de langue source et
de version ne sont pas répétés au-dessus du contenu. Le scroll du document reste dans son panneau et ne se transmet pas à
la vitrine lorsqu’il atteint le haut ou le bas; la fermeture restaure la
position de scroll et le focus précédents. Le panneau d’acceptation à
l’inscription réutilise le document sans fond interne, avec alignement à
gauche et barre de défilement violette.
La modale CGU garde son titre principal dans un en-tête fixe distinct de son
panneau de texte scrollable. Les longs paragraphes du Règlement, des CGU et de
la Confidentialité sont segmentés visuellement à des fins de lecture; leur
ordre, ponctuation et texte source restent identiques. Le contenu de
Confidentialité chargé depuis l’API et le contenu de secours utilisent le même
découpage. Les titres, listes et tableaux gardent leur structure.
Dans la modale Confidentialité, un en-tête fixe reprend l’icône, le kicker et
le titre des modales juridiques. Seules les sections défilent dans le panneau
partagé; la ligne de mise à jour et les liens vers Règlement ou CGU sont absents.
L’affichage du règlement du dashboard reste séparé.

Le panneau du menu de compte et le déclencheur du pseudo partagent leurs styles
dans `src/app/account-menu.css`, chargé depuis le layout global. Le déclencheur
réutilise les tokens de taille, de typographie, de bordure, d’ombre et
d’interaction des boutons dashboard définis dans `src/app/design-tokens.css`;
Viewer, Admin et pages publiques gardent donc le même thème. Les pages
`/connexion` et `/inscription` activent le format auth agrandi du pseudo, sans
modifier les formulaires. Le focus visible et le comportement clavier du menu
restent partagés. Les parcours publics de contact, vérification d’adresse et
récupération du mot de passe utilisent le thème vitrine et les fenêtres de
succès ou d’erreur Skkup.

## Confidentialité et stockage local

Le fallback bilingue de `ConfidentialiteContent.tsx` documente les durées de
conservation retenues pour Skkup. Un contenu légal publié dans le CMS via l’API
reste prioritaire sur ce fallback; la modification du dépôt ne met donc pas à
jour à elle seule une version CMS déjà publiée ni ses personnalisations. Les
identifiants d’annonces lues sont stockés localement avec une date par annonce
et expirent après 12 mois. La préférence de langue reste dans le stockage du
navigateur jusqu’à son effacement par l’utilisateur. Ces règles ne prouvent pas
les traceurs injectés par l’hébergement ou un script tiers en production.

## Viewports Admin

Les routes Admin partagent la hauteur du viewport et gardent le défilement
dans leur zone de contenu ou dans le tableau concerné. Entre 901 et 1100 px
de large, la barre d’outils Tirages se replie sur plusieurs lignes et le
contenu principal reste défilable. Sur les téléphones, les titres des blocs
Lots et Annonces restent sur leur ligne, avec leurs actions placées dessous.
Le cockpit garde son défilement dans sa zone de contenu : ses derniers KPI et
panneaux restent atteignables sans faire défiler le document. La matrice Playwright
`e2e/admin-shared-routes-viewport.spec.ts` couvre les huit routes conservées,
les viewports 1920×1080, 1920×953, 1920×963, 1024×768, 768×900, 390×844
et 390×600, ainsi que l’accès au dernier élément des listes denses et au
dernier panneau du cockpit dans sa zone de défilement, sans défilement du
document.

Sur `/admin`, les listes du cockpit centrent verticalement leurs lignes quand
il y en a une à trois et qu’elles tiennent dans leur cellule. `safe center` les
réaligne en haut lorsque leur contenu dépasse, sans retirer le défilement
interne. Les rangées ont une hauteur minimale de 4,25 rem pour contenir le
padding vertical partagé de 0,75 rem et les deux lignes de libellé sans
débordement. La même matrice vérifie les insets de chaque rangée, l’équilibre
haut/bas à ±2 px aux hauteurs 953, 963 et 1080 px, ainsi que le défilement
d’une liste artificiellement prolongée sans scroll du document.

## Détail des cartes à gratter

Le panneau de détail affiche une illustration agrandie avec un halo discret,
la position de la carte dans la collection disponible et les gains possibles
pour son type. La liste présente les possibilités générales des cartes
classiques ou premium, sans révéler le résultat réservé par le serveur.
Le bouton de grattage reste près des gains. Les commandes précédente et
suivante permettent de parcourir les cartes disponibles.
