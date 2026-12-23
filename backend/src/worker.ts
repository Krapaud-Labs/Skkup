// Point d'entrée du worker BullMQ : tirages planifiés et maintenance
// périodique. Les heartbeats et crédits de visionnage sont traités dans l'API.

import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { executerTiragesDus } from './raffles/raffle-draw';
import { publierEvenementTempsReel } from './realtime/realtime.bridge';
import {
  EVENEMENT_TIRAGE_RESULTAT,
  ROOM_TIRAGES,
} from './realtime/realtime.constants';
import type { NotificationResultatTirage } from './realtime/realtime.service';
import { nettoyerEtatsTemporaires } from './maintenance/maintenance-cleanup';
import { requireRedisUrl } from './common/redis-config';
import { erreurWorker } from './common/worker-error';
import { tiragesAutorisesParApprobationJuridique } from './raffles/raffle-legal-gate';
import { HostingerMailTransport } from './mail/hostinger-mail.transport';

const NOM_FILE_TIRAGES = 'raffles';
const JOB_TIRAGES_DUS = 'tirages-dus';

// Le job repasse toutes les minutes : la date de tirage exacte est portée
// par le Raffle en base, la planification n'a donc qu'à vérifier
// régulièrement s'il y a quelque chose à tirer. Une exécution ratée
// (worker redémarré) est ainsi rattrapée à la minute suivante.
const INTERVALLE_VERIFICATION_MS = 60_000;
const NOM_FILE_MAINTENANCE = 'maintenance';
const JOB_NETTOYAGE_ETATS = 'nettoyage-etats-temporaires';
const INTERVALLE_NETTOYAGE_MS = 15 * 60_000;
// `maxRetriesPerRequest: null` est imposé par BullMQ pour les workers
// (les commandes bloquantes ne doivent pas expirer côté client).
const redisUrl = requireRedisUrl(process.env.REDIS_URL);

const connexionRedis = new IORedis(redisUrl, { maxRetriesPerRequest: null });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const mailRetention =
  process.env.HOSTINGER_MAIL_API_TOKEN?.trim() &&
  process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID?.trim()
    ? new HostingerMailTransport()
    : null;

const fileTirages = new Queue(NOM_FILE_TIRAGES, {
  connection: connexionRedis,
});
const fileMaintenance = new Queue(NOM_FILE_MAINTENANCE, {
  connection: connexionRedis,
});

const workerTirages = new Worker(
  NOM_FILE_TIRAGES,
  async () => {
    if (!tiragesAutorisesParApprobationJuridique()) {
      return { tiragesExecutes: 0, suspended: true };
    }
    try {
      const resultats = await executerTiragesDus(prisma, {
        onTirageTermine: async (resultat) => {
          console.log(
            `Tirage ${resultat.raffleId} exécuté : ${resultat.gagnants.length} gagnant(s) ` +
              `sur ${resultat.nombreTickets} ticket(s)`,
          );
          try {
            const donnees: NotificationResultatTirage = {
              raffleId: resultat.raffleId,
              graineAleatoire: resultat.graineAleatoire,
              empreinteParticipants: resultat.empreinteParticipants,
              resultatPublieAt: resultat.resultatPublieAt,
              nombreTickets: resultat.nombreTickets,
              gagnants: resultat.gagnants.map((gagnant) => ({
                lotId: gagnant.lotId,
                ticketId: gagnant.ticketId,
              })),
            };
            await publierEvenementTempsReel(connexionRedis, {
              room: ROOM_TIRAGES,
              evenement: EVENEMENT_TIRAGE_RESULTAT,
              donnees,
            });
          } catch {
            console.error(
              `Notification temps réel du tirage ${resultat.raffleId} non publiée.`,
            );
          }
        },
      });
      return { tiragesExecutes: resultats.length };
    } catch {
      throw erreurWorker();
    }
  },
  { connection: connexionRedis },
);

const workerMaintenance = new Worker(
  NOM_FILE_MAINTENANCE,
  async () => {
    const debut = Date.now();
    try {
      // La rétention peut supprimer ou anonymiser des données. Le worker
      // reste donc en aperçu tant que l'exploitation n'a pas activé
      // explicitement les purges avec MAINTENANCE_CLEANUP_DRY_RUN=false.
      const dryRun = process.env.MAINTENANCE_CLEANUP_DRY_RUN !== 'false';
      const resultat = await nettoyerEtatsTemporaires(prisma, new Date(), {
        dryRun,
        mail: mailRetention,
      });
      console.log(
        JSON.stringify({
          event: 'maintenance.cleanup.completed',
          durationMs: Date.now() - debut,
          ...resultat,
        }),
      );
      return resultat;
    } catch {
      console.error(
        JSON.stringify({
          event: 'maintenance.cleanup.failed',
          durationMs: Date.now() - debut,
        }),
      );
      throw erreurWorker();
    }
  },
  { connection: connexionRedis },
);

workerTirages.on('failed', (job) => {
  console.error(
    JSON.stringify({
      event: 'worker.job.failed',
      job: job?.name ?? '?',
    }),
  );
});

workerMaintenance.on('failed', (job) => {
  console.error(
    JSON.stringify({
      event: 'worker.job.failed',
      job: job?.name ?? '?',
    }),
  );
});

async function demarrer() {
  // `jobId` fixe : réenregistrer la planification au redémarrage ne crée
  // pas de doublon de job répété.
  await fileTirages.upsertJobScheduler(
    JOB_TIRAGES_DUS,
    { every: INTERVALLE_VERIFICATION_MS },
    { name: JOB_TIRAGES_DUS },
  );
  await fileMaintenance.upsertJobScheduler(
    JOB_NETTOYAGE_ETATS,
    { every: INTERVALLE_NETTOYAGE_MS },
    {
      name: JOB_NETTOYAGE_ETATS,
      opts: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 60_000 },
        removeOnComplete: { age: 86_400, count: 100 },
        removeOnFail: { age: 604_800, count: 100 },
      },
    },
  );
  console.log(
    'Worker démarré : jobs de tirage et de maintenance opérationnelle actifs.',
  );
}

async function arreter() {
  await workerMaintenance.close();
  await fileMaintenance.close();
  await workerTirages.close();
  await fileTirages.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void arreter());
process.on('SIGINT', () => void arreter());

void demarrer();
