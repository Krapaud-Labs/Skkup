const DAY_MS = 24 * 60 * 60 * 1000;
export const DASHBOARD_FIXTURE_RECORD_COUNT = 50;

const legacyIds = {
  raffles: [
    'dashblocks_local_raffle_open',
    'dashblocks_local_raffle_scheduled',
    'dashblocks_local_raffle_closed',
  ],
  lots: [
    'dashblocks_local_lot_open_01',
    'dashblocks_local_lot_open_02',
    'dashblocks_local_lot_open_03',
    'dashblocks_local_lot_scheduled_01',
    'dashblocks_local_lot_scheduled_02',
    'dashblocks_local_lot_closed_01',
  ],
  tickets: ['dashblocks_local_ticket_open', 'dashblocks_local_ticket_closed'],
  announcements: [
    'dashblocks_local_announcement_published',
    'dashblocks_local_announcement_archived',
  ],
  fraudFlags: Array.from(
    { length: 7 },
    (_, index) =>
      `dashblocks_local_fraud_${String(index + 1).padStart(2, '0')}`,
  ),
  streams: [
    'dashblocks_local_stream_active',
    'dashblocks_local_stream_inactive',
  ],
  contents: ['dashblocks-local-home', 'dashblocks-local-rules'],
  sessions: [
    'dashblocks_local_session_recent',
    'dashblocks_local_session_recent_2',
    'dashblocks_local_session_old',
  ],
  transactions: [
    'dashblocks_local_transaction_visit',
    'dashblocks_local_transaction_watch',
    'dashblocks_local_transaction_no_win',
    'dashblocks_local_transaction_old',
  ],
  scratchCards: [
    'dashblocks_local_card_points',
    'dashblocks_local_card_ticket',
    'dashblocks_local_card_used',
  ],
  shopItems: ['dashblocks_local_shop_promo', 'dashblocks_local_shop_gift'],
  shopDigitalCodes: [
    'dashblocks_local_shop_promo_code_01',
    'dashblocks_local_shop_promo_code_02',
    'dashblocks_local_shop_gift_code_01',
    'dashblocks_local_shop_gift_code_02',
  ],
  auditEvents: Array.from(
    { length: 8 },
    (_, index) =>
      `dashblocks_local_audit_${String(index + 1).padStart(2, '0')}`,
  ),
} as const;

function fixtureIds(legacy: readonly string[], prefix: string): string[] {
  return Array.from(
    { length: DASHBOARD_FIXTURE_RECORD_COUNT },
    (_, index) =>
      legacy[index] ?? `${prefix}_${String(index + 1).padStart(2, '0')}`,
  );
}

export const DASHBOARD_BLOCKS_FIXTURE_IDS = {
  users: fixtureIds([], 'dashblocks_local_user'),
  raffles: fixtureIds(legacyIds.raffles, 'dashblocks_local_raffle'),
  lots: fixtureIds(legacyIds.lots, 'dashblocks_local_lot'),
  tickets: fixtureIds(legacyIds.tickets, 'dashblocks_local_ticket'),
  announcements: fixtureIds(
    legacyIds.announcements,
    'dashblocks_local_announcement',
  ),
  fraudFlags: fixtureIds(legacyIds.fraudFlags, 'dashblocks_local_fraud'),
  streams: fixtureIds(legacyIds.streams, 'dashblocks_local_stream'),
  contents: fixtureIds(legacyIds.contents, 'dashblocks-local-content'),
  sessions: fixtureIds(legacyIds.sessions, 'dashblocks_local_session'),
  transactions: fixtureIds(
    legacyIds.transactions,
    'dashblocks_local_transaction',
  ),
  scratchCards: fixtureIds(legacyIds.scratchCards, 'dashblocks_local_card'),
  shopItems: fixtureIds(legacyIds.shopItems, 'dashblocks_local_shop_item'),
  shopDigitalCodes: fixtureIds(
    legacyIds.shopDigitalCodes,
    'dashblocks_local_shop_code',
  ),
  auditEvents: fixtureIds(legacyIds.auditEvents, 'dashblocks_local_audit'),
} as const;

const aliases = [
  'LynxLunaire',
  'PixelArdent',
  'NovaSolaire',
  'AtlasNomade',
  'EchoViolet',
  'RenardCosmique',
  'MistralBleu',
  'ComèteCalme',
  'OrionJoueur',
  'PlumeNocturne',
  'QuartzVif',
  'NébuleuseClaire',
  'CerfVolant',
  'AurorePixel',
  'BoussoleNord',
  'VeloursSombre',
  'ÉtoileMobile',
  'TempoMarin',
  'PandaCurieux',
  'ÉclatFurtif',
  'BrumeDorée',
  'KodaTranquille',
  'MélodieBrève',
  'LoutreRieuse',
  'SilexPoli',
  'BraiseDouce',
  'NacreBleue',
  'RivageCalme',
  'FjordLumineux',
  'KiwiVolant',
  'Loupiote',
  'SaugeVerte',
  'ToundraRose',
  'MokaRapide',
  'PollenDoré',
  'CosmoNomade',
  'MyrtillePixel',
  'HorizonLointain',
  'VagueIndigo',
  'BulleAstrale',
  'MétéoreLent',
  'CèdreRouge',
  'PluieFine',
  'TempoLunaire',
  'BisonAgile',
  'SaphirLibre',
  'CassisNoir',
  'OpaleSereine',
  'MousseFutée',
  'LilasSauvage',
];

const prizes = [
  'un écran QHD de 27 pouces',
  'un casque audio sans fil',
  'un clavier mécanique compact',
  'un microphone USB pour le streaming',
  'une carte cadeau gaming',
  'une webcam haute définition',
  'une souris sans fil légère',
  'une chaise de bureau ergonomique',
  'une carte de capture vidéo',
  'une enceinte Bluetooth portable',
  'un éclairage de bureau connecté',
  'un support double écran',
  'un tapis de souris grand format',
  'un contrôleur sans fil',
  'un disque SSD externe',
  'un casque à réduction de bruit',
  'un hub USB-C multiports',
  'un bras articulé pour microphone',
  'une manette de jeu sans fil',
  'une batterie externe compacte',
  'un abonnement de jeu de trois mois',
  'un bureau assis-debout',
  'un kit de câbles tressés',
  'une lampe d’ambiance RGB',
  'un fauteuil de jeu en tissu',
  'un mini projecteur portable',
  'un micro-casque confortable',
  'une carte cadeau culturelle',
  'un sac à dos pour ordinateur',
  'un chargeur sans fil pliable',
  'une caméra de streaming',
  'un contrôleur audio compact',
  'un écran secondaire portable',
  'un clavier silencieux rétroéclairé',
  'une station d’accueil pour ordinateur',
  'un casque studio fermé',
  'une souris ergonomique verticale',
  'un kit de nettoyage pour écran',
  'un support pour casque audio',
  'une manette arcade compacte',
  'une carte cadeau musique',
  'un micro-cravate sans fil',
  'une tablette graphique d’entrée de gamme',
  'un éclairage annulaire réglable',
  'un câble HDMI haute vitesse',
  'un support de téléphone ajustable',
  'un adaptateur réseau USB',
  'une housse de transport renforcée',
  'un ventilateur de bureau silencieux',
  'un kit d’accessoires pour créateur',
];

const announcementTopics = [
  [
    'La sélection de la semaine',
    'Les nouveautés de la boutique sont arrivées.',
  ],
  [
    'Rendez-vous autour du jeu',
    'Retrouvez les horaires et les informations pratiques sur votre espace.',
  ],
  [
    'Un nouveau lot à découvrir',
    'Un nouvel article rejoint les récompenses disponibles cette semaine.',
  ],
  [
    'Le calendrier de janvier',
    'Les prochains rendez-vous sont désormais affichés dans votre tableau de bord.',
  ],
  [
    'Merci pour votre participation',
    'Les informations du dernier tirage sont consultables depuis votre espace.',
  ],
  [
    'Mise à jour de la boutique',
    'Le catalogue a été actualisé avec plusieurs nouvelles références.',
  ],
  [
    'Les rendez-vous de la communauté',
    'Les prochaines rencontres et animations sont en ligne.',
  ],
  [
    'Votre espace évolue',
    'Quelques améliorations rendent les informations du compte plus faciles à consulter.',
  ],
  [
    'À noter cette semaine',
    'Consultez les dates importantes et les nouveautés du programme.',
  ],
  [
    'Les offres du moment',
    'Découvrez les avantages actuellement disponibles dans la boutique.',
  ],
];

const streamNames = [
  'Camille en direct',
  'Le salon de Noé',
  'Les sessions de Jade',
  'Atelier avec Milo',
  'Le coin de Léonie',
  'Partie avec Sacha',
  'La chaîne de Zoé',
  'Les lives de Mathis',
  'Studio d’Anaïs',
  'Le rendez-vous de Léo',
];

const contentTopics = [
  'Les débuts sur Skkup',
  'Le fonctionnement des points',
  'Les cartes à gratter',
  'Les règles de participation',
  'La boutique et ses récompenses',
  'Les tirages et leurs résultats',
  'Les bonnes pratiques du compte',
  'Les rendez-vous de la communauté',
  'Le programme de fidélité',
  'Les questions fréquentes',
];

const fraudPatterns = [
  [
    'HEARTBEAT_REGULARITY',
    'Les intervalles de suivi présentent une régularité inhabituelle.',
  ],
  [
    'SESSION_OVERLAP',
    'Deux sessions rapprochées se chevauchent sur la même période.',
  ],
  [
    'SESSION_DURATION',
    'La durée déclarée nécessite une vérification complémentaire.',
  ],
  [
    'ACCOUNT_ACTIVITY',
    'Une séquence d’activité s’écarte des habitudes récentes du compte.',
  ],
  [
    'REPEATED_INTERVAL',
    'Plusieurs intervalles identiques ont été observés dans la session.',
  ],
];

const shopRewards = [
  ['PROMO_CODE', 'Réduction de 5 % sur une prochaine commande', 120],
  ['PROMO_CODE', 'Réduction de 10 % sur une prochaine commande', 220],
  ['GIFT_CARD', 'Carte cadeau gaming de 5 €', 500],
  ['GIFT_CARD', 'Carte cadeau culture de 10 €', 950],
] as const;

function daysFrom(anchor: Date, days: number): Date {
  return new Date(anchor.getTime() - days * DAY_MS);
}

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '');
}

/** Deterministic, database-independent and local-only visual fixture plan. */
export function buildDashboardBlocksFixturePlan(
  anchor: Date,
  adminId: string,
  viewerId: string,
  includeShopDigitalCodes = true,
) {
  const users = aliases.map((pseudo, index) => ({
    id: DASHBOARD_BLOCKS_FIXTURE_IDS.users[index],
    email: `${slug(pseudo)}@fixture.invalid`,
    pseudo,
    role: 'VIEWER',
    actif: false,
    streakActuel: [0, 3, 7, 14, 21, 30][index % 6],
    streakMax: [7, 14, 21, 30, 45, 60][index % 6],
    soldePoints: 85 + ((index * 137) % 2410),
    derniereVisiteAt: index % 6 === 0 ? null : daysFrom(anchor, index % 18),
    createdAt: daysFrom(anchor, 90 - index),
  }));

  const raffles = prizes.map((prize, index) => {
    const planned = index < 10;
    const closed = index >= 35;
    return {
      id: DASHBOARD_BLOCKS_FIXTURE_IDS.raffles[index],
      titre: `À gagner : ${prize}`,
      description: `Participez au tirage Skkup pour tenter de remporter ${prize}. Les modalités et les dates figurent sur cette page.`,
      dateOuverture: planned
        ? daysFrom(anchor, -(index + 2))
        : daysFrom(anchor, index + 2),
      dateTirage: closed
        ? daysFrom(anchor, index - 25)
        : daysFrom(anchor, -(7 + index)),
      statut: closed ? 'CLOTURE' : 'OUVERT',
      ...(index === 0
        ? { engagementGraine: 'local-visual-fixture-commitment' }
        : {}),
    };
  });

  const lots = prizes.map((prize, index) => ({
    id: DASHBOARD_BLOCKS_FIXTURE_IDS.lots[index],
    raffleId: DASHBOARD_BLOCKS_FIXTURE_IDS.raffles[index],
    nom: prize.charAt(0).toUpperCase() + prize.slice(1),
    quantite: [0, 1, 2, 4, 8][index % 5],
    valeurEstimee: `${(19 + ((index * 23) % 980)).toFixed(2)}`,
    fournisseur: [
      'Atelier Pixel',
      'Le Comptoir Numérique',
      'Studio Horizon',
      'Maison Connectée',
      'Skkup',
    ][index % 5],
    imageUrl: null,
  }));

  const tickets = DASHBOARD_BLOCKS_FIXTURE_IDS.tickets.map((id, index) => ({
    id,
    raffleId: DASHBOARD_BLOCKS_FIXTURE_IDS.raffles[index],
    userId: viewerId,
    createdAt: daysFrom(anchor, (index % 24) + 1),
  }));

  const announcements = DASHBOARD_BLOCKS_FIXTURE_IDS.announcements.map(
    (id, index) => {
      const [titre, texte] =
        announcementTopics[index % announcementTopics.length];
      const status =
        index < 25 ? 'PUBLISHED' : index < 38 ? 'ARCHIVED' : 'DRAFT';
      const datedTitle = `${titre} · ${daysFrom(anchor, index).toLocaleDateString('fr-FR')}`;
      return {
        id,
        titre: datedTitle,
        texte: `${texte} ${index % 2 === 0 ? 'Les détails sont disponibles dans votre espace personnel.' : 'Retrouvez les informations pratiques depuis votre tableau de bord.'}`,
        status,
        actif: status === 'PUBLISHED',
        debutAt:
          status === 'PUBLISHED'
            ? daysFrom(anchor, index % 14)
            : daysFrom(anchor, 40 + index),
        finAt:
          status === 'PUBLISHED'
            ? daysFrom(anchor, -(15 + index))
            : daysFrom(anchor, 20 + index),
        createdById: adminId,
        createdAt: daysFrom(anchor, index % 50),
      };
    },
  );

  const sessions = DASHBOARD_BLOCKS_FIXTURE_IDS.sessions.map((id, index) => ({
    id,
    userId: users[index].id,
    platform: ['TWITCH', 'YOUTUBE', 'KICK', 'FACEBOOK'][index % 4],
    streamExternalId: `${slug(streamNames[index % streamNames.length])}-${String(index + 1).padStart(2, '0')}`,
    source: 'EXTENSION',
    debutAt: daysFrom(anchor, (index % 40) + 1),
    dernierHeartbeatAt: daysFrom(anchor, index % 40),
    dureeValideeSecondes: 900 + ((index * 137) % 7200),
    statut: index % 13 === 0 ? 'INVALIDEE' : 'TERMINEE',
    dernierIntervalleSecondes: null,
    intervallesIdentiquesConsecutifs: 0,
  }));

  const fraudFlags = DASHBOARD_BLOCKS_FIXTURE_IDS.fraudFlags.map(
    (id, index) => {
      const [type, details] = fraudPatterns[index % fraudPatterns.length];
      const open = index < 32;
      return {
        id,
        userId: users[index].id,
        watchSessionId: sessions[index].id,
        type,
        details,
        statut: open ? 'OUVERTE' : index < 44 ? 'EXAMINEE' : 'IGNOREE',
        createdAt: daysFrom(anchor, (index % 40) + 1),
        examineeAt: open ? null : daysFrom(anchor, index % 12),
      };
    },
  );

  const streams = DASHBOARD_BLOCKS_FIXTURE_IDS.streams.map((id, index) => ({
    id,
    plateforme: ['TWITCH', 'YOUTUBE', 'KICK', 'FACEBOOK'][index % 4],
    identifiantChaine: `skkup-community-${String(index + 1).padStart(2, '0')}`,
    nomAffiche: `${streamNames[index % streamNames.length]} · ${['jeux coopératifs', 'découverte', 'création', 'sessions du soir', 'rencontres'][Math.floor(index / streamNames.length)]}`,
    actif: index % 8 !== 0,
    estPartenaire: index % 5 === 0,
    bonusPointsHeure: index % 5 === 0 ? 10 : 0,
    createdAt: daysFrom(anchor, 60 - index),
  }));

  const contents = DASHBOARD_BLOCKS_FIXTURE_IDS.contents.map(
    (slugValue, index) => {
      const contentType = ['FAQ', 'LEGAL', 'ANNOUNCEMENT', 'MEDIA', 'LANDING'][
        index % 5
      ];
      const title = `${contentTopics[index % contentTopics.length]} · ${daysFrom(anchor, index).toLocaleDateString('fr-FR')}`;
      const published = index % 4 !== 0;
      return {
        slug: slugValue,
        type: contentType,
        locale: 'fr',
        status: published ? 'PUBLISHED' : 'DRAFT',
        data: {
          title,
          intro: `Informations Skkup sur le thème « ${title.toLowerCase()} ».`,
        },
        version: 1 + (index % 4),
        createdById: adminId,
        updatedById: adminId,
        publishedAt: published ? daysFrom(anchor, index % 30) : null,
        createdAt: daysFrom(anchor, 60 - index),
        updatedAt: daysFrom(anchor, index % 20),
      };
    },
  );

  const transactions = DASHBOARD_BLOCKS_FIXTURE_IDS.transactions.map(
    (id, index) => {
      const type = ['VISITE_QUOTIDIENNE', 'WATCH_TIME', 'CARTE_A_GRATTER'][
        index % 3
      ];
      return {
        id,
        userId: viewerId,
        type,
        montant:
          type === 'VISITE_QUOTIDIENNE'
            ? 5
            : type === 'WATCH_TIME'
              ? 10 + (index % 4) * 5
              : 0,
        watchSessionId:
          type === 'WATCH_TIME' ? sessions[index % sessions.length].id : null,
        createdAt: daysFrom(anchor, index % 50),
      };
    },
  );

  const scratchCards = DASHBOARD_BLOCKS_FIXTURE_IDS.scratchCards.map(
    (id, index) => {
      const scratched = index % 5 === 0;
      const gainType = index % 4 === 0 ? 'TICKET' : 'POINTS';
      return {
        id,
        userId: viewerId,
        streakPalier: [3, 7, 14, 21, 30][index % 5],
        grattee: scratched,
        gainType,
        gainMontant:
          gainType === 'TICKET' ? 1 : [10, 25, 50, 75, 100][index % 5],
        gratteeAt: scratched ? daysFrom(anchor, (index % 20) + 1) : null,
        createdAt: daysFrom(anchor, (index % 45) + 1),
      };
    },
  );

  const shopItems = DASHBOARD_BLOCKS_FIXTURE_IDS.shopItems.map((id, index) => {
    const [type, label, costPoints] = shopRewards[index % shopRewards.length];
    const edition = [
      'classique',
      'du soir',
      'découverte',
      'créateur',
      'communauté',
      'essentiel',
      'premium',
      'nomade',
      'studio',
      'collection',
      'horizon',
      'arcade',
      'festival',
    ][Math.floor(index / shopRewards.length)];
    const itemName = `${label} · ${edition}`;
    return {
      id,
      type,
      nom: itemName,
      description: `Récompense disponible dans la boutique Skkup, sélection ${edition}. Coût : ${costPoints + (index % 4) * 25} points.`,
      imageUrl: null,
      costPoints: costPoints + (index % 4) * 25,
      active: index % 7 !== 0,
      maxPerUser: 1 + (index % 3),
      raffleId: null,
      createdAt: daysFrom(anchor, 60 - index),
      updatedAt: daysFrom(anchor, index % 10),
    };
  });

  const codeItemIndexes = shopItems.map((_, index) => index);
  const shopDigitalCodes = includeShopDigitalCodes
    ? DASHBOARD_BLOCKS_FIXTURE_IDS.shopDigitalCodes.map((id, index) => {
        const shopItemIndex = codeItemIndexes[index % codeItemIndexes.length];
        return {
          id,
          shopItemId: shopItems[shopItemIndex].id,
          code: `SKKUP-LOCAL-${String(index + 1).padStart(3, '0')}-SANS-VALEUR`,
          createdAt: daysFrom(anchor, (index % 20) + 1),
        };
      })
    : [];

  const auditActions = [
    'ANNOUNCEMENT_CREATED',
    'ANNOUNCEMENT_PUBLISHED',
    'RAFFLE_CREATED',
    'RAFFLE_UPDATED',
    'SHOP_ITEM_CREATED',
    'SHOP_ITEM_UPDATED',
    'STREAM_UPDATED',
    'CONTENT_PUBLISHED',
    'CONTENT_UPDATED',
    'USER_REVIEWED',
  ];
  const auditEvents = DASHBOARD_BLOCKS_FIXTURE_IDS.auditEvents.map(
    (id, index) => ({
      id,
      actorId: adminId,
      action: auditActions[index % auditActions.length],
      entityType: [
        'Announcement',
        'Raffle',
        'ShopItem',
        'Stream',
        'ManagedContent',
      ][index % 5],
      entityId: [
        DASHBOARD_BLOCKS_FIXTURE_IDS.announcements[
          index % DASHBOARD_FIXTURE_RECORD_COUNT
        ],
        DASHBOARD_BLOCKS_FIXTURE_IDS.raffles[
          index % DASHBOARD_FIXTURE_RECORD_COUNT
        ],
        DASHBOARD_BLOCKS_FIXTURE_IDS.shopItems[
          index % DASHBOARD_FIXTURE_RECORD_COUNT
        ],
        DASHBOARD_BLOCKS_FIXTURE_IDS.streams[
          index % DASHBOARD_FIXTURE_RECORD_COUNT
        ],
        contents[index % DASHBOARD_FIXTURE_RECORD_COUNT].slug,
      ][index % 5],
      metadata: { source: 'seed-dashboard-blocks-local', fixture: true },
      createdAt: daysFrom(anchor, index % 50),
    }),
  );

  return {
    users,
    raffles,
    lots,
    tickets,
    announcements,
    fraudFlags,
    streams,
    contents,
    sessions,
    transactions,
    scratchCards,
    shopItems,
    shopDigitalCodes,
    auditEvents,
  } as const;
}
