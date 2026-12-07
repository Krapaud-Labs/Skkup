// Fixture opt-in pour les tableaux de bord Admin et Viewer.
// Elle n'est destinée qu'à une base PostgreSQL locale de développement/test.
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { Prisma, PrismaClient } from '../../generated/prisma/client';
import { ManagedContentType, Role } from '../../generated/prisma/enums';
import { chiffrerCode } from '../shop/shop-code-crypto';
import { buildDashboardBlocksFixturePlan } from './seed-dashboard-blocks-local.fixture';
import {
  dashboardBlocksAnchorDate,
  validateDashboardBlocksSeedTarget,
} from './seed-dashboard-blocks-local.guard';

function requiredEmail(name: string): string {
  const email = process.env[name]?.trim().toLowerCase();
  if (!email)
    throw new Error(
      `Seed refusé : définir ${name} avec le compte local ciblé.`,
    );
  return email;
}

async function seed(
  prisma: Prisma.TransactionClient,
  adminId: string,
  viewerId: string,
  anchor: Date,
) {
  const encryptionKeyAvailable = Boolean(
    process.env.SHOP_CODE_ENCRYPTION_KEY_V1,
  );
  const plan = buildDashboardBlocksFixturePlan(
    anchor,
    adminId,
    viewerId,
    encryptionKeyAvailable,
  );

  const disabledFixturePasswordHash = await bcrypt.hash(
    'local-dashboard-fixture-account-disabled',
    10,
  );
  for (const user of plan.users) {
    const { id, ...data } = user;
    await prisma.user.upsert({
      where: { id },
      update: {
        ...data,
        passwordHash: disabledFixturePasswordHash,
      } as Prisma.UserUncheckedUpdateInput,
      create: {
        ...user,
        passwordHash: disabledFixturePasswordHash,
      } as Prisma.UserUncheckedCreateInput,
    });
  }

  for (const raffle of plan.raffles) {
    const { id, ...data } = raffle;
    await prisma.raffle.upsert({
      where: { id },
      update: data as Prisma.RaffleUncheckedUpdateInput,
      create: raffle as Prisma.RaffleUncheckedCreateInput,
    });
  }

  for (const lot of plan.lots) {
    const { id, ...data } = lot;
    await prisma.raffleLot.upsert({
      where: { id },
      update: data,
      create: lot,
    });
  }

  for (const ticket of plan.tickets) {
    const { id, ...data } = ticket;
    await prisma.raffleTicket.upsert({
      where: { id },
      update: data,
      create: ticket,
    });
  }

  for (const announcement of plan.announcements) {
    const { id, ...data } = announcement;
    await prisma.announcement.upsert({
      where: { id },
      update: data as Prisma.AnnouncementUncheckedUpdateInput,
      create: announcement as Prisma.AnnouncementUncheckedCreateInput,
    });
  }

  for (const stream of plan.streams) {
    const { id, ...data } = stream;
    await prisma.stream.upsert({
      where: { id },
      update: data as Prisma.StreamUncheckedUpdateInput,
      create: stream as Prisma.StreamUncheckedCreateInput,
    });
  }

  for (const content of plan.contents) {
    const { slug, type, locale, ...data } = content;
    await prisma.managedContent.upsert({
      where: {
        slug_type_locale: { slug, type: type as ManagedContentType, locale },
      },
      update: data as Prisma.ManagedContentUncheckedUpdateInput,
      create: content as Prisma.ManagedContentUncheckedCreateInput,
    });
  }

  for (const session of plan.sessions) {
    const { id, ...data } = session;
    await prisma.watchSession.upsert({
      where: { id },
      update: data as Prisma.WatchSessionUncheckedUpdateInput,
      create: session as Prisma.WatchSessionUncheckedCreateInput,
    });
  }

  // Fraud flags reference watch sessions, so persist the parent rows first.
  for (const flag of plan.fraudFlags) {
    const { id, ...data } = flag;
    await prisma.fraudFlag.upsert({
      where: { id },
      update: data as Prisma.FraudFlagUncheckedUpdateInput,
      create: flag as Prisma.FraudFlagUncheckedCreateInput,
    });
  }

  for (const transaction of plan.transactions) {
    const { id, ...data } = transaction;
    await prisma.pointsTransaction.upsert({
      where: { id },
      update: data as Prisma.PointsTransactionUncheckedUpdateInput,
      create: transaction as Prisma.PointsTransactionUncheckedCreateInput,
    });
  }

  for (const card of plan.scratchCards) {
    const { id, ...data } = card;
    await prisma.scratchCard.upsert({
      where: { id },
      update: data,
      create: card,
    });
  }

  for (const item of plan.shopItems) {
    const { id, ...data } = item;
    await prisma.shopItem.upsert({
      where: { id },
      update: data,
      create: item,
    });
  }

  if (encryptionKeyAvailable) {
    // Keep the synthetic code stock stable across reruns and never overwrite a
    // code that may have been assigned after a local demo purchase.
    const digitalCodes = plan.shopDigitalCodes.map((item) => {
      const encrypted = chiffrerCode(item.code);
      return {
        id: item.id,
        shopItemId: item.shopItemId,
        codeCiphertext: encrypted.ciphertext,
        keyVersion: encrypted.keyVersion,
        codeHash: encrypted.codeHash,
        createdAt: item.createdAt,
      };
    });
    await prisma.shopDigitalCode.createMany({
      data: digitalCodes,
      skipDuplicates: true,
    });
  } else {
    console.log(
      'Clé boutique absente : articles de démonstration créés avec un stock numérique nul.',
    );
  }

  for (const event of plan.auditEvents) {
    const { id, ...data } = event;
    await prisma.contentAuditEvent.upsert({
      where: { id },
      update: data,
      create: event,
    });
  }
}

async function main() {
  const target = validateDashboardBlocksSeedTarget(process.env);
  const anchor = dashboardBlocksAnchorDate(
    process.env.DASHBOARD_BLOCKS_SEED_DATE,
  );
  const adminEmail = requiredEmail('DASHBOARD_BLOCKS_ADMIN_EMAIL');
  const viewerEmail = requiredEmail('DASHBOARD_BLOCKS_VIEWER_EMAIL');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: target.connectionString }),
  });

  try {
    const [admin, viewer] = await Promise.all([
      prisma.user.findUnique({
        where: { email: adminEmail },
        select: { id: true, role: true },
      }),
      prisma.user.findUnique({
        where: { email: viewerEmail },
        select: { id: true, role: true },
      }),
    ]);
    if (!admin || admin.role !== Role.ADMIN) {
      throw new Error(
        'Le compte DASHBOARD_BLOCKS_ADMIN_EMAIL doit exister et être ADMIN.',
      );
    }
    if (!viewer || (viewer.role !== Role.VIEWER && viewer.id !== admin.id)) {
      throw new Error(
        'Le compte DASHBOARD_BLOCKS_VIEWER_EMAIL doit exister et être VIEWER, sauf si le même compte ADMIN est ciblé pour afficher ses données de démonstration.',
      );
    }

    await prisma.$transaction((tx) => seed(tx, admin.id, viewer.id, anchor));
    console.log(
      `Fixtures dashboard locales prêtes dans ${target.databaseName} pour ${anchor.toISOString().slice(0, 10)}. Les comptes synthétiques sont désactivés et utilisent des adresses .invalid.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
