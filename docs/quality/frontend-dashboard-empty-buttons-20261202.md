# Frontend dashboard: états vides et boutons néon

## Portée

Correction limitée aux états vides de `/admin/announcements` et `/admin/users`, puis au style partagé des boutons `skuup-button` dans les dashboards Viewer/Admin. Aucun changement de données, d'action métier, de dimensions de panneaux, d'autre page publique, ni de build/Docker.

## Changements

- Annonces: l'état vide reçoit une classe dédiée et se centre verticalement dans la zone de liste déjà scrollable.
- Utilisateurs: le message de table est rendu dans une rangée `<tbody>` centrée; le message d'aperçu occupe la zone disponible de l'aside et se centre sans bordure/fond intérieur.
- Boutons dashboard: fond transparent; contour violet néon et halo plus intenses pour les actions primaires, plus discrets pour les secondaires; hover lumineux, pression distincte, focus visible, désactivation atténuée et prise en compte de `prefers-reduced-motion`. Les propriétés `background-image:none` et `background-color:transparent` ont une spécificité supérieure aux dégradés des feuilles de route et sont appliquées au repos, au hover, à l'appui et en état désactivé.
- README frontend et tests ciblés mis à jour. Aucun CSS de bouton public hors `.skuup-dashboard-host` n'est modifié.

## Vérifications

- Tests ciblés états vides: **4 fichiers, 9 tests passés, 19 ignorés par le filtre**.
- Test ciblé après neutralisation des fonds route: `npm exec -- vitest run src/app/dashboard-button-style.css.test.ts src/app/dashboard-empty-states.css.test.ts --reporter=dot`: **2 fichiers, 7 tests passés**. Une assertion appelle `getComputedStyle(button).backgroundImage` avec un dégradé route prioritaire dans le fixture; le résultat calculé est `none`.
- ESLint ciblé sur les deux composants Admin et leurs tests, plus les tests CSS: **0 erreur**, deux warnings préexistants `react-hooks/exhaustive-deps` dans `AnnouncementsAdminV3.tsx` lignes 322 et 358 (`t.title`). Le dernier lint des tests CSS seuls est sans warning.
- `git diff --check`: PASS.
- Pas de capture, build ou Docker selon le périmètre.

## Empreintes du lot

- `frontend/src/app/dashboard-shell.css`: `79d002309cfd1e22f13063711ef2b37d7735c44139c539c947ab18dcbe358a24`
- `frontend/src/app/dashboard-button-style.css.test.ts`: `cc8223490c024e3bd61ec4db31334320cd5cb749fed18f2b8174e0624cf62734`
- `frontend/src/app/(dashboard)/admin/(admin)/announcements/page.css`: `945a5760a0758c9d89468b7e8863fa286a76ed3bca172cc5e6195ce7a778967e`
- `frontend/src/app/(dashboard)/admin/(admin)/users/page.css`: `e3291c432ed0da07b564d73c4441187adcd5a010a66d6cc729465e1922ea8fd9`
- `frontend/src/components/admin/AnnouncementsAdminV3.tsx`: `333ab5c5ed21fca6dc6e8182156510c110fb530cea9114cef130bbb3859ea7c3`
- `frontend/src/components/admin/UsersAdminV3.tsx`: `1904d1ef4823593d0281e81170b3a705775f695c2f9ae372b4e8bd1e03559909`
- `frontend/README.md`: `1977c1e75c25678a478e1126f59ab155a3296caf5152dc2e0bf9bd7b35ab2cd9`

## Couverture des dialogues Viewer portalisés

`ViewerDialog` et la modale d’annonce Viewer sont rendus sous `document.body`, hors de `.skuup-dashboard-host`. Leurs CTA et boutons de fermeture ont donc des règles néon dédiées, indépendantes du host; elles neutralisent aussi les arrière-plans des feuilles de route au repos, au hover, à l’appui et lorsqu’un contrôle est désactivé. Le popover Notifications et sa fermeture ne sont pas inclus: ce portail reste un menu et conserve son style dédié. Le retry brut de Compte Viewer et la fermeture de toast sont couverts comme actions du dashboard. Aucun style storefront/public n’est modifié.

Vérifications après ce complément:

- `npm exec -- vitest run src/app/dashboard-button-style.css.test.ts src/app/dashboard-empty-states.css.test.ts --reporter=dot`: **2 fichiers, 7 tests passés**; le test de cascade inclut les deux racines portalisées, les fermetures, le retry Compte et la fermeture de toast.
- `npm exec -- eslint src/app/dashboard-button-style.css.test.ts src/app/dashboard-empty-states.css.test.ts`: PASS, aucune sortie d’erreur.
- `git diff --check -- frontend/src/app/dashboard-shell.css frontend/src/app/dashboard-button-style.css.test.ts frontend/src/app/dashboard-empty-states.css.test.ts frontend/README.md docs/quality/frontend-dashboard-empty-buttons-20261202.md`: PASS.

Empreintes actualisées:

- `frontend/src/app/dashboard-shell.css`: `1f6b5eaba98b6dc05b66c210d1211f364938195d42587bf2e2c744eae6a47c98`
- `frontend/src/app/dashboard-button-style.css.test.ts`: `63701875b047d88140175e9d7a2a4f3f01eb2ee8f491fbd18b2255b5e8d70a46`
- `frontend/src/app/dashboard-empty-states.css.test.ts`: `26aead4f070bb01e058a566ea19eb856510c752e2fe97f1dc253d3b403bce4ff`
- `frontend/README.md`: `0d4a8e66410235668afd70f1007ed755a24d581067eb1372d6ed9f4cc575838d`
