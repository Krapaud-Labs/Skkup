import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildDashboardBlocksFixturePlan,
  DASHBOARD_BLOCKS_FIXTURE_IDS,
  DASHBOARD_FIXTURE_RECORD_COUNT,
} from './seed-dashboard-blocks-local.fixture';

const ANCHOR = new Date('2026-11-09T12:00:00.000Z');
const ADMIN_ID = 'fixture-admin-id';
const VIEWER_ID = 'fixture-viewer-id';
const COLLECTIONS = [
  'users',
  'raffles',
  'lots',
  'tickets',
  'announcements',
  'fraudFlags',
  'streams',
  'contents',
  'sessions',
  'transactions',
  'scratchCards',
  'shopItems',
  'shopDigitalCodes',
  'auditEvents',
] as const;

describe('plan pur des fixtures dashboard locales', () => {
  it('produit un volume stable de cinquante entités utiles par collection', () => {
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);
    for (const collection of COLLECTIONS) {
      expect(plan[collection]).toHaveLength(DASHBOARD_FIXTURE_RECORD_COUNT);
    }
    expect(plan).toEqual(
      buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID),
    );
  });

  it('conserve des identifiants gérés, uniques et liés entre eux', () => {
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);
    for (const key of Object.keys(DASHBOARD_BLOCKS_FIXTURE_IDS) as Array<
      keyof typeof DASHBOARD_BLOCKS_FIXTURE_IDS
    >) {
      const ids = DASHBOARD_BLOCKS_FIXTURE_IDS[key];
      expect(new Set(ids).size).toBe(DASHBOARD_FIXTURE_RECORD_COUNT);
    }
    expect(
      plan.lots.every((lot, index) => lot.raffleId === plan.raffles[index].id),
    ).toBe(true);
    expect(
      plan.tickets.every(
        (ticket, index) =>
          ticket.raffleId === plan.raffles[index].id &&
          ticket.userId === VIEWER_ID,
      ),
    ).toBe(true);
    expect(
      plan.fraudFlags.every(
        (flag, index) => flag.watchSessionId === plan.sessions[index].id,
      ),
    ).toBe(true);
    expect(
      plan.transactions.every(
        (transaction) => transaction.userId === VIEWER_ID,
      ),
    ).toBe(true);
    expect(plan.scratchCards.every((card) => card.userId === VIEWER_ID)).toBe(
      true,
    );
  });

  it('insère les sessions avant les signalements qui les référencent', () => {
    const seedSource = readFileSync(
      join(__dirname, 'seed-dashboard-blocks-local.ts'),
      'utf8',
    );
    const sessionUpsert = seedSource.indexOf(
      'for (const session of plan.sessions)',
    );
    const fraudFlagUpsert = seedSource.indexOf(
      'for (const flag of plan.fraudFlags)',
    );
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);

    expect(sessionUpsert).toBeGreaterThanOrEqual(0);
    expect(fraudFlagUpsert).toBeGreaterThan(sessionUpsert);
    expect(
      plan.fraudFlags.every((flag) =>
        plan.sessions.some((session) => session.id === flag.watchSessionId),
      ),
    ).toBe(true);
  });

  it('propose des données françaises naturelles et des identifiants non connectables', () => {
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);
    expect(new Set(plan.users.map(({ pseudo }) => pseudo)).size).toBe(50);
    expect(
      plan.users.every(
        ({ email, actif }) =>
          email.endsWith('@fixture.invalid') && actif === false,
      ),
    ).toBe(true);
    const visibleCopy = [
      ...plan.raffles.map(
        ({ titre, description }) => `${titre} ${description}`,
      ),
      ...plan.announcements.map(({ titre, texte }) => `${titre} ${texte}`),
      ...plan.shopItems.map(({ nom, description }) => `${nom} ${description}`),
    ]
      .join(' ')
      .toLowerCase();
    expect(visibleCopy).not.toMatch(/\b(qa|fixture|test|démo)\b/u);
    expect(new Set(plan.raffles.map(({ titre }) => titre)).size).toBe(50);
    expect(new Set(plan.announcements.map(({ titre }) => titre)).size).toBe(50);
    expect(new Set(plan.shopItems.map(({ nom }) => nom)).size).toBe(50);
  });

  it('répartit les états et exclut les cartes déjà grattées de l’inventaire', () => {
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);
    expect(
      plan.raffles.filter(({ statut }) => statut === 'OUVERT'),
    ).toHaveLength(35);
    expect(
      plan.raffles.filter(({ statut }) => statut === 'CLOTURE'),
    ).toHaveLength(15);
    expect(
      plan.announcements.filter(({ status }) => status === 'PUBLISHED'),
    ).toHaveLength(25);
    expect(
      plan.announcements.filter(({ status }) => status === 'ARCHIVED'),
    ).toHaveLength(13);
    expect(
      plan.announcements.filter(({ status }) => status === 'DRAFT'),
    ).toHaveLength(12);
    expect(
      plan.fraudFlags.filter(({ statut }) => statut === 'OUVERTE'),
    ).toHaveLength(32);
    expect(
      plan.fraudFlags.filter(({ statut }) => statut === 'EXAMINEE'),
    ).toHaveLength(12);
    expect(
      plan.fraudFlags.filter(({ statut }) => statut === 'IGNOREE'),
    ).toHaveLength(6);
    expect(plan.scratchCards.filter(({ grattee }) => !grattee)).toHaveLength(
      40,
    );
    expect(plan.scratchCards.filter(({ grattee }) => grattee)).toHaveLength(10);
    const viewerInventory = plan.scratchCards.filter(({ grattee }) => !grattee);
    expect(viewerInventory.every(({ grattee }) => grattee === false)).toBe(
      true,
    );
    expect(viewerInventory).toHaveLength(40);
    expect(plan.shopDigitalCodes).toHaveLength(50);
  });

  it('réserve le catalogue boutique aux articles utilisables sans tirage lié', () => {
    const plan = buildDashboardBlocksFixturePlan(ANCHOR, ADMIN_ID, VIEWER_ID);
    expect(
      plan.shopItems.every(
        ({ type }) => type === 'PROMO_CODE' || type === 'GIFT_CARD',
      ),
    ).toBe(true);
    expect(plan.shopItems.every(({ raffleId }) => raffleId === null)).toBe(
      true,
    );
    expect(
      plan.shopDigitalCodes.every(({ shopItemId }) =>
        plan.shopItems.some(({ id }) => id === shopItemId),
      ),
    ).toBe(true);
  });

  it('garde la fixture déterministe même sans clé de chiffrement boutique', () => {
    const plan = buildDashboardBlocksFixturePlan(
      ANCHOR,
      ADMIN_ID,
      VIEWER_ID,
      false,
    );
    expect(plan.shopItems).toHaveLength(50);
    expect(plan.shopDigitalCodes).toEqual([]);
  });
});
