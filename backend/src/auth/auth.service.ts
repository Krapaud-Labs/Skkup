import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
  ServiceUnavailableException,
  Inject,
  Optional,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SessionRevocationService } from './session-revocation.service';
import { erreurInterne } from '../common/erreur-interne';
import { ajouterMoisCalendairesUTC } from '../common/date-retention';
import { RealtimeService } from '../realtime/realtime.service';
import { DUREE_SESSION_SECONDES, jourConnexion } from './cookie-session';
import { TRANSACTIONAL_MAIL } from '../mail/transactional-mail.port';
import type { TransactionalMailPort } from '../mail/transactional-mail.port';
import { creerEmailBienvenue } from '../mail/welcome-email';
import { PointsTransactionType } from '../../generated/prisma/enums';
import { DOCUMENTS_LEGAUX_INSCRIPTION } from './legal-documents';

const NOMBRE_TOURS_HASH = 12;
const DUREE_VERIFICATION_MS = 24 * 60 * 60 * 1000;
const DUREE_RESET_MS = 60 * 60 * 1000;
const DUREE_CHANGEMENT_EMAIL_MS = 24 * 60 * 60 * 1000;
const RETENTION_APRES_SUPPRESSION_MOIS = 12;

function empreinteJeton(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function urlPubliqueSecurisee(chemin: string, token: string): string {
  const origine = process.env.FRONTEND_PUBLIC_URL?.trim();
  if (!origine) throw new Error('URL frontend absente.');
  let url: URL;
  try {
    url = new URL(origine);
  } catch {
    throw new Error('URL frontend invalide.');
  }
  const production = process.env.NODE_ENV === 'production';
  const hoteProductionAutorise =
    url.hostname === 'skkup.fr' || url.hostname.endsWith('.skkup.fr');
  const localhostAutorise =
    !production && ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== '/' && url.pathname !== '') ||
    (production
      ? url.protocol !== 'https:' || !hoteProductionAutorise
      : !['https:', 'http:'].includes(url.protocol) ||
        (url.protocol === 'http:' && !localhostAutorise))
  ) {
    throw new Error('URL frontend non autorisée.');
  }
  return `${url.origin}${chemin}#token=${encodeURIComponent(token)}`;
}

function echapperHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly realtime?: RealtimeService,
    @Optional()
    @Inject(TRANSACTIONAL_MAIL)
    private readonly mail?: TransactionalMailPort,
  ) {}

  async register(dto: RegisterDto) {
    if (
      dto.accepteCgu !== true ||
      dto.accepteReglement !== true ||
      dto.attesteMajoriteResidence !== true
    ) {
      throw new BadRequestException(
        'Les CGU et le règlement doivent être acceptés, et l’attestation de majorité et de résidence doit être confirmée.',
      );
    }
    const acceptationAt = new Date();
    const passwordHash = await bcrypt.hash(dto.motDePasse, NOMBRE_TOURS_HASH);
    let parrain: { id: string; email: string; pseudo: string } | null = null;
    if (dto.codeParrainage) {
      parrain = await this.prisma.user.findUnique({
        where: { codeParrainage: dto.codeParrainage.toUpperCase() },
        select: { id: true, email: true, pseudo: true },
      });
      if (!parrain || parrain.email.toLowerCase() === dto.email.toLowerCase()) {
        throw new BadRequestException('Code de parrainage invalide.');
      }
    }
    let utilisateur: {
      id: string;
      email: string;
      pseudo: string;
      codeParrainage: string;
      sessionVersion?: number;
    };
    try {
      const donnees = {
        email: dto.email,
        passwordHash,
        pseudo: dto.pseudo,
        codeParrainage: randomBytes(6).toString('hex').toUpperCase(),
        cguVersion: DOCUMENTS_LEGAUX_INSCRIPTION.cgu.version,
        cguAcceptedAt: acceptationAt,
        reglementVersion: DOCUMENTS_LEGAUX_INSCRIPTION.reglement.version,
        reglementAcceptedAt: acceptationAt,
        attestationAgeResidenceVersion:
          DOCUMENTS_LEGAUX_INSCRIPTION.reglement.version,
        attestationAgeResidenceAt: acceptationAt,
        ...(parrain ? { parrainId: parrain.id } : {}),
      };
      if (parrain) {
        utilisateur = await this.prisma.$transaction(async (tx) => {
          const filleul = await tx.user.create({ data: donnees });
          for (const beneficiaireId of [parrain.id, filleul.id]) {
            await tx.user.update({
              where: { id: beneficiaireId },
              data: { soldePoints: { increment: 15 } },
            });
            await tx.pointsTransaction.create({
              data: {
                userId: beneficiaireId,
                type: PointsTransactionType.REFERRAL_BONUS,
                montant: 15,
              },
            });
          }
          return filleul;
        });
      } else {
        utilisateur = await this.prisma.user.create({ data: donnees });
      }
    } catch (erreur) {
      if (
        erreur instanceof Prisma.PrismaClientKnownRequestError &&
        erreur.code === 'P2002'
      ) {
        throw new ConflictException(
          'Inscription impossible avec ces informations.',
        );
      }
      throw erreurInterne();
    }

    await this.realtime?.notifierNombreUtilisateurs();
    const emailVerificationSent = await this.envoyerVerificationSiDisponible(
      utilisateur,
      false,
      'signup',
    );
    if (parrain) await this.notifierParrainage(utilisateur, parrain);
    return {
      ...(await this.genererSession(utilisateur)),
      codeParrainage: utilisateur.codeParrainage,
      emailVerificationSent,
    };
  }

  async obtenirCodeParrainage(userId: string): Promise<string> {
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { codeParrainage: true },
    });
    if (!utilisateur) throw new UnauthorizedException();
    return utilisateur.codeParrainage;
  }

  async demanderChangementEmail(
    userId: string,
    newEmailRaw: string,
    currentPassword: string,
  ): Promise<void> {
    if (!this.mail)
      throw new ServiceUnavailableException('E-mail indisponible.');
    const newEmail = newEmailRaw.trim().toLowerCase();
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!utilisateur) throw new UnauthorizedException('Session invalide.');
    if (!(await bcrypt.compare(currentPassword, utilisateur.passwordHash))) {
      throw new UnauthorizedException('Mot de passe incorrect.');
    }
    if (newEmail === utilisateur.email.trim().toLowerCase()) {
      throw new BadRequestException('Cette adresse e-mail est déjà utilisée.');
    }
    const adresseOccupee = await this.prisma.user.findFirst({
      where: { email: { equals: newEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (adresseOccupee) {
      throw new ConflictException('Cette adresse e-mail est déjà utilisée.');
    }

    await this.creerJetonChangementEmail(utilisateur, newEmail);
  }

  async renvoyerChangementEmail(userId: string): Promise<void> {
    if (!this.mail)
      throw new ServiceUnavailableException('E-mail indisponible.');
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!utilisateur) throw new UnauthorizedException('Session invalide.');
    const demande = await this.prisma.emailChangeToken.findFirst({
      where: { userId, consumedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { newEmail: true },
    });
    if (demande)
      await this.creerJetonChangementEmail(utilisateur, demande.newEmail);
  }

  async annulerChangementEmail(userId: string): Promise<void> {
    await this.prisma.emailChangeToken.deleteMany({
      where: { userId, consumedAt: null },
    });
  }

  async confirmerChangementEmail(token: string): Promise<void> {
    const tokenHash = empreinteJeton(token);
    const candidat = await this.prisma.emailChangeToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, newEmail: true },
    });
    if (!candidat) throw new BadRequestException('Lien invalide ou expiré.');

    const maintenant = new Date();
    try {
      const consomme = await this.prisma.$transaction(async (tx) => {
        const collision = await tx.user.findFirst({
          where: {
            email: { equals: candidat.newEmail, mode: 'insensitive' },
            id: { not: candidat.userId },
          },
          select: { id: true },
        });
        if (collision) {
          throw new ConflictException(
            'Cette adresse e-mail est déjà utilisée.',
          );
        }
        const prise = await tx.emailChangeToken.updateMany({
          where: {
            id: candidat.id,
            tokenHash,
            userId: candidat.userId,
            consumedAt: null,
            expiresAt: { gt: maintenant },
          },
          data: { consumedAt: maintenant },
        });
        if (prise.count !== 1) return false;
        await tx.user.update({
          where: { id: candidat.userId },
          data: { email: candidat.newEmail, emailVerifiedAt: maintenant },
        });
        await tx.emailChangeToken.deleteMany({
          where: { userId: candidat.userId, consumedAt: null },
        });
        return true;
      });
      if (!consomme) throw new BadRequestException('Lien invalide ou expiré.');
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Cette adresse e-mail est déjà utilisée.');
      }
      throw error;
    }

    const utilisateur = await this.prisma.user.findUnique({
      where: { id: candidat.userId },
      select: { email: true },
    });
    if (utilisateur && this.mail) {
      try {
        await this.mail.send({
          to: utilisateur.email,
          subject: 'Adresse e-mail modifiée sur Skkup',
          text: 'L’adresse e-mail de votre compte Skkup vient d’être modifiée. Si vous n’êtes pas à l’origine de cette action, contactez le support.',
          html: '<p>L’adresse e-mail de votre compte Skkup vient d’être modifiée.</p><p>Si vous n’êtes pas à l’origine de cette action, contactez le support.</p>',
        });
      } catch {
        // La confirmation de sécurité ne doit pas annuler le changement déjà validé.
      }
    }
  }

  private async creerJetonChangementEmail(
    utilisateur: { id: string; email: string },
    newEmail: string,
  ): Promise<void> {
    const token = randomBytes(32).toString('hex');
    const tokenHash = empreinteJeton(token);
    await this.prisma.emailChangeToken.deleteMany({
      where: { userId: utilisateur.id, consumedAt: null },
    });
    await this.prisma.emailChangeToken.create({
      data: {
        userId: utilisateur.id,
        newEmail,
        tokenHash,
        expiresAt: new Date(Date.now() + DUREE_CHANGEMENT_EMAIL_MS),
      },
    });
    try {
      const url = urlPubliqueSecurisee('/confirmer-changement-email', token);
      await this.mail!.send({
        to: newEmail,
        subject: 'Confirmez votre nouvelle adresse e-mail Skkup',
        text: `Pour confirmer cette adresse e-mail : ${url}\nCe lien expire dans 24 heures.`,
        html: `<p>Une demande de changement d’adresse e-mail a été faite pour votre compte Skkup.</p><p><a href="${echapperHtml(url)}">Confirmer cette adresse e-mail</a></p><p>Ce lien expire dans 24 heures. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>`,
      });
    } catch {
      await this.prisma.emailChangeToken.deleteMany({ where: { tokenHash } });
      throw new ServiceUnavailableException(
        'Le courriel de confirmation n’a pas pu être envoyé.',
      );
    }
    try {
      await this.mail!.send({
        to: utilisateur.email,
        subject: 'Demande de changement d’adresse Skkup',
        text: `Une demande de changement d’adresse e-mail a été initiée sur votre compte. Si vous n’êtes pas à l’origine de cette demande, annulez-la depuis votre compte ou contactez le support.`,
        html: '<p>Une demande de changement d’adresse e-mail a été initiée sur votre compte.</p><p>Si vous n’êtes pas à l’origine de cette demande, annulez-la depuis votre compte ou contactez le support.</p>',
      });
    } catch {
      // L’alerte sur l’adresse actuelle est best-effort; le lien de confirmation reste disponible.
    }
  }

  /** Notification best-effort, une seule fois car le lien est posé à l'inscription. */
  private async notifierParrainage(
    filleul: { email: string; pseudo: string },
    parrain: { email: string; pseudo: string },
  ): Promise<void> {
    if (!this.mail) return;
    const pseudoFilleul = echapperHtml(filleul.pseudo);
    const pseudoParrain = echapperHtml(parrain.pseudo);
    const notifications = [
      {
        to: filleul.email,
        subject: 'Ton inscription avec un code de parrainage Skkup',
        text: `Ton inscription a été effectuée avec le code de parrainage de ${parrain.pseudo}. Tu as reçu 15 points de bonus.`,
        html: `<p>Ton inscription a été effectuée avec le code de parrainage de <strong>${pseudoParrain}</strong>.</p><p>Tu as reçu 15 points de bonus.</p>`,
      },
      {
        to: parrain.email,
        subject: 'Une personne a utilisé ton code de parrainage Skkup',
        text: `Le compte ${filleul.pseudo} vient d'utiliser ton code de parrainage. Tu as reçu 15 points de bonus.`,
        html: `<p>Le compte <strong>${pseudoFilleul}</strong> vient d'utiliser ton code de parrainage.</p><p>Tu as reçu 15 points de bonus.</p>`,
      },
    ];
    for (const message of notifications) {
      try {
        await this.mail.send(message);
      } catch {
        // Le lien unique en base empêche de créer une seconde association.
        // Aucun message n'est déclaré distribué si le transport échoue.
      }
    }
  }

  /** Une inscription reste possible même si l'envoi transactionnel est indisponible. */
  private async envoyerVerificationSiDisponible(
    utilisateur: {
      id: string;
      email: string;
    },
    invaliderAnciensJetons = false,
    contexte: 'signup' | 'resend' = 'resend',
  ): Promise<boolean> {
    if (!this.mail) {
      this.logger.warn(
        `transactional_mail verification ${contexte} transport_unavailable`,
      );
      return false;
    }
    const token = randomBytes(32).toString('hex');
    const tokenHash = empreinteJeton(token);
    try {
      const data = {
        userId: utilisateur.id,
        tokenHash,
        expiresAt: new Date(Date.now() + DUREE_VERIFICATION_MS),
      };
      if (invaliderAnciensJetons) {
        await this.prisma.$transaction(async (tx) => {
          await tx.emailVerificationToken.deleteMany({
            where: { userId: utilisateur.id },
          });
          await tx.emailVerificationToken.create({ data });
        });
      } else {
        await this.prisma.emailVerificationToken.create({ data });
      }
      const url = urlPubliqueSecurisee('/verifier-email', token);
      await this.mail.send({
        to: utilisateur.email,
        subject: 'Vérifiez votre adresse e-mail Skkup',
        text: `Confirmez votre adresse avec ce lien : ${url}\nCe lien expire dans 24 heures.`,
        html: `<p>Confirmez votre adresse e-mail Skkup :</p><p><a href="${echapperHtml(url)}">Vérifier mon adresse</a></p><p>Ce lien expire dans 24 heures.</p>`,
      });
      this.logger.log(`transactional_mail verification ${contexte} accepted`);
      return true;
    } catch {
      // L'inscription ne prétend jamais que le message a été distribué.
      try {
        await this.prisma.emailVerificationToken.deleteMany({
          where: { tokenHash },
        });
      } catch {
        // Une table absente ne doit pas transformer une inscription en panne.
      }
      this.logger.warn(`transactional_mail verification ${contexte} failed`);
      return false;
    }
  }

  /** Demande neutre pour ne pas révéler l'existence d'un compte. */
  demanderReinitialisationMotDePasse(email: string): Promise<void> {
    const mail = this.mail;
    if (!mail) return Promise.resolve();
    // Ne jamais attendre la recherche du compte, ni le fournisseur, avant le
    // 202. Une différence de délai permettrait autrement d'énumérer les mails.
    void this.traiterDemandeReinitialisation(email, mail);
    return Promise.resolve();
  }

  private async traiterDemandeReinitialisation(
    email: string,
    mail: TransactionalMailPort,
  ): Promise<void> {
    let tokenHash: string | undefined;
    try {
      const utilisateur = await this.prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true },
      });
      if (!utilisateur) return;

      const token = randomBytes(32).toString('hex');
      tokenHash = empreinteJeton(token);
      await this.prisma.passwordResetToken.deleteMany({
        where: { userId: utilisateur.id },
      });
      await this.prisma.passwordResetToken.create({
        data: {
          userId: utilisateur.id,
          tokenHash,
          expiresAt: new Date(Date.now() + DUREE_RESET_MS),
        },
      });
      const url = urlPubliqueSecurisee('/reinitialiser-mot-de-passe', token);
      await mail.send({
        to: utilisateur.email,
        subject: 'Réinitialisation de votre mot de passe Skkup',
        text: `Pour choisir un nouveau mot de passe : ${url}\nCe lien expire dans une heure.`,
        html: `<p>Une demande de réinitialisation a été faite pour votre compte Skkup.</p><p><a href="${echapperHtml(url)}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans une heure.</p>`,
      });
    } catch {
      if (tokenHash) {
        try {
          await this.prisma.passwordResetToken.deleteMany({
            where: { tokenHash },
          });
        } catch {
          // Une erreur différée ne doit modifier la réponse HTTP déjà envoyée.
        }
      }
      // L'erreur reste silencieuse pour ne pas corréler l'existence du compte.
    }
  }

  async confirmerReinitialisationMotDePasse(
    token: string,
    nouveauMotDePasse: string,
  ): Promise<void> {
    const tokenHash = empreinteJeton(token);
    const candidat = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });
    if (!candidat) throw new BadRequestException('Lien invalide ou expiré.');
    const maintenant = new Date();
    const passwordHash = await bcrypt.hash(
      nouveauMotDePasse,
      NOMBRE_TOURS_HASH,
    );
    const consume = await this.prisma.$transaction(async (tx) => {
      const prise = await tx.passwordResetToken.updateMany({
        where: {
          tokenHash,
          userId: candidat.userId,
          consumedAt: null,
          expiresAt: { gt: maintenant },
        },
        data: { consumedAt: maintenant },
      });
      if (prise.count !== 1) return false;
      await tx.user.update({
        where: { id: candidat.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await tx.authSession.updateMany({
        where: { userId: candidat.userId, revokedAt: null },
        data: { revokedAt: maintenant },
      });
      await tx.extensionPairing.updateMany({
        where: { userId: candidat.userId, revoqueAt: null },
        data: { revoqueAt: maintenant },
      });
      await tx.extensionPairingToken.deleteMany({
        where: { userId: candidat.userId, consommeAt: null },
      });
      await tx.watchSession.updateMany({
        where: { userId: candidat.userId, statut: 'EN_COURS' },
        data: { statut: 'INVALIDEE', dernierHeartbeatAt: maintenant },
      });
      return true;
    });
    if (!consume) throw new BadRequestException('Lien invalide ou expiré.');
    this.sessionRevocation.revoquer(candidat.userId);
  }

  async confirmerAdresseEmail(token: string): Promise<void> {
    const tokenHash = empreinteJeton(token);
    const candidat = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });
    if (!candidat) throw new BadRequestException('Lien invalide ou expiré.');
    const maintenant = new Date();
    const consume = await this.prisma.$transaction(async (tx) => {
      const prise = await tx.emailVerificationToken.updateMany({
        where: {
          tokenHash,
          userId: candidat.userId,
          consumedAt: null,
          expiresAt: { gt: maintenant },
        },
        data: { consumedAt: maintenant },
      });
      if (prise.count !== 1) return false;
      const utilisateur = await tx.user.update({
        where: { id: candidat.userId },
        data: { emailVerifiedAt: maintenant },
        select: {
          email: true,
          pseudo: true,
          cguVersion: true,
          cguAcceptedAt: true,
          reglementVersion: true,
          reglementAcceptedAt: true,
        },
      });
      return utilisateur;
    });
    if (!consume) throw new BadRequestException('Lien invalide ou expiré.');
    if (this.mail) {
      try {
        await this.mail.send(
          creerEmailBienvenue(consume.email, consume.pseudo, {
            cguVersion: consume.cguVersion,
            cguAcceptedAt: consume.cguAcceptedAt,
            reglementVersion: consume.reglementVersion,
            reglementAcceptedAt: consume.reglementAcceptedAt,
          }),
        );
        this.logger.log('transactional_mail welcome accepted');
      } catch {
        this.logger.warn('transactional_mail welcome failed');
      }
    } else {
      this.logger.warn('transactional_mail welcome transport_unavailable');
    }
  }

  async renvoyerVerificationEmail(userId: string): Promise<boolean> {
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    if (!utilisateur || utilisateur.emailVerifiedAt) return false;
    return this.envoyerVerificationSiDisponible(utilisateur, true, 'resend');
  }

  async login(dto: LoginDto) {
    const utilisateur = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!utilisateur) {
      throw new UnauthorizedException('Identifiants invalides.');
    }
    if (utilisateur.actif === false) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const motDePasseValide = await bcrypt.compare(
      dto.motDePasse,
      utilisateur.passwordHash,
    );
    if (!motDePasseValide) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const activite = await this.prisma.user.updateMany({
      where: { id: utilisateur.id, actif: true },
      data: { derniereVisiteAt: new Date(), retentionNoticeSentAt: null },
    });
    if (activite.count !== 1) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    return this.genererSession(utilisateur);
  }

  /** Retourne le profil public de la session, ou un état anonyme. */
  async session(userId?: string) {
    if (!userId) {
      return { authentifie: false, profil: null };
    }

    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        pseudo: true,
        role: true,
        soldePoints: true,
        streakActuel: true,
        streakMax: true,
        derniereVisiteAt: true,
        createdAt: true,
      },
    });

    return utilisateur
      ? { authentifie: true, profil: utilisateur }
      : { authentifie: false, profil: null };
  }

  /** Change le secret et invalide les sessions web et appareils associés. */
  async changerMotDePasse(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<void> {
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!utilisateur) {
      throw new UnauthorizedException('Session invalide.');
    }
    if (
      !(await bcrypt.compare(dto.ancienMotDePasse, utilisateur.passwordHash))
    ) {
      throw new UnauthorizedException('Ancien mot de passe incorrect.');
    }
    if (dto.ancienMotDePasse === dto.nouveauMotDePasse) {
      throw new BadRequestException(
        'Le nouveau mot de passe doit être différent de l’ancien.',
      );
    }
    const maintenant = new Date();
    const passwordHash = await bcrypt.hash(
      dto.nouveauMotDePasse,
      NOMBRE_TOURS_HASH,
    );
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      }),
      this.prisma.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: maintenant },
      }),
      this.prisma.extensionPairing.updateMany({
        where: { userId, revoqueAt: null },
        data: { revoqueAt: maintenant },
      }),
      this.prisma.extensionPairingToken.deleteMany({
        where: { userId, consommeAt: null },
      }),
      this.prisma.watchSession.updateMany({
        where: { userId, statut: 'EN_COURS' },
        data: { statut: 'INVALIDEE', dernierHeartbeatAt: maintenant },
      }),
    ]);
    this.sessionRevocation.revoquer(userId);
  }

  /** Invalide toutes les sessions et sockets de l'utilisateur courant. */
  async deconnecter(userId: string, sessionId: string): Promise<void> {
    const resultat = await this.prisma.authSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (resultat.count > 0) {
      this.sessionRevocation.revoquerSession(userId, sessionId);
    }
  }

  /**
   * Supprime les accès et les liens personnels d'un viewer.
   * Les preuves métier échues sont détachées, jamais effacées en cascade.
   */
  async supprimerCompteViewer(userId: string): Promise<void> {
    const maintenant = new Date();
    const echeanceRetention = ajouterMoisCalendairesUTC(
      maintenant,
      RETENTION_APRES_SUPPRESSION_MOIS,
    );

    await this.prisma.$transaction(
      async (tx) => {
        const compte = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, role: true, actif: true },
        });
        if (!compte) throw new UnauthorizedException('Session invalide.');
        if (compte.role !== 'VIEWER') {
          throw new ForbiddenException(
            'La suppression libre est réservée aux comptes viewer.',
          );
        }
        if (!compte.actif) throw new UnauthorizedException('Session invalide.');

        // Verrouille le compte avant l'examen des liens afin qu'une opération
        // de suppression ne concurrence pas une autre clôture du compte.
        const verrou = await tx.user.updateMany({
          where: { id: userId, role: 'VIEWER', actif: true },
          data: { actif: false },
        });
        if (verrou.count !== 1) {
          throw new ConflictException(
            'Le compte a changé pendant la demande. Réessaie.',
          );
        }

        const [fraudeOuverte, ticketEnCours, remiseEnCours, contenuAdmin] =
          await Promise.all([
            tx.fraudFlag.findFirst({
              where: { userId, statut: 'OUVERTE' },
              select: { id: true },
            }),
            tx.raffleTicket.findFirst({
              where: {
                userId,
                raffle: {
                  statut: {
                    in: ['OUVERT', 'EN_ATTENTE_BEACON', 'CLOTURE'],
                  },
                },
              },
              select: { id: true },
            }),
            tx.raffleWinner.findFirst({
              where: { userId, remiseClotureeAt: null },
              select: { id: true },
            }),
            tx.announcement.findFirst({
              where: { createdById: userId },
              select: { id: true },
            }),
          ]);

        const [
          contenuCree,
          contenuModifie,
          versionContenu,
          audit,
          tirageAdmin,
          remiseAdmin,
        ] = await Promise.all([
          tx.managedContent.findFirst({
            where: { createdById: userId },
            select: { id: true },
          }),
          tx.managedContent.findFirst({
            where: { updatedById: userId },
            select: { id: true },
          }),
          tx.contentVersion.findFirst({
            where: { createdById: userId },
            select: { id: true },
          }),
          tx.contentAuditEvent.findFirst({
            where: { actorId: userId },
            select: { id: true },
          }),
          tx.raffleDrawAudit.findFirst({
            where: { adminUserId: userId },
            select: { id: true },
          }),
          tx.raffleWinner.findFirst({
            where: { remiseClotureeParId: userId },
            select: { id: true },
          }),
        ]);

        if (fraudeOuverte || ticketEnCours || remiseEnCours) {
          throw new ConflictException(
            'La suppression attend la clôture du signalement, du tirage ou de la remise de lot en cours.',
          );
        }
        if (
          contenuAdmin ||
          contenuCree ||
          contenuModifie ||
          versionContenu ||
          audit ||
          tirageAdmin ||
          remiseAdmin
        ) {
          throw new ConflictException(
            'Ce compte est rattaché à des actions d’administration et doit être traité par un administrateur.',
          );
        }

        await tx.watchSession.updateMany({
          where: { userId, statut: 'EN_COURS' },
          data: { statut: 'INVALIDEE', dernierHeartbeatAt: maintenant },
        });
        await tx.watchSession.updateMany({
          where: { userId },
          data: { userId: null },
        });
        await tx.pointsTransaction.updateMany({
          where: { userId },
          data: { userId: null, retentionExpiresAt: echeanceRetention },
        });
        await tx.shopPurchase.updateMany({
          where: { userId },
          data: { userId: null, retentionExpiresAt: echeanceRetention },
        });
        await tx.raffleTicket.deleteMany({
          where: { userId, raffleId: null },
        });
        await tx.raffleTicket.updateMany({
          where: { userId },
          data: { userId: null },
        });
        await tx.raffleWinner.updateMany({
          where: { userId },
          data: { userId: null },
        });
        await tx.scratchCard.deleteMany({ where: { userId } });
        await tx.fraudFlag.updateMany({
          where: { userId },
          data: {
            userId: null,
            details: 'Détail neutralisé après suppression du compte.',
          },
        });
        await tx.user.delete({ where: { id: userId } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    this.sessionRevocation.revoquer(userId);
    try {
      await this.realtime?.notifierNombreUtilisateurs();
    } catch {
      this.logger.warn('La notification du nombre de comptes a échoué.');
    }
  }

  /**
   * Renvoie le jeton et les seules informations non sensibles destinées
   * au client. Le jeton n'est pas sérialisé dans la réponse HTTP : le
   * contrôleur le pose dans le cookie de session et ne renvoie que le
   * reste (voir cookie-session.ts).
   */
  async genererSession(utilisateur: {
    id: string;
    email: string;
    pseudo: string;
    sessionVersion?: number;
  }): Promise<{ accessToken: string; pseudo: string }> {
    const sessionId = randomUUID();
    const expireAt = new Date(Date.now() + DUREE_SESSION_SECONDES * 1000);
    await this.prisma.authSession.create({
      data: {
        id: sessionId,
        userId: utilisateur.id,
        sessionVersion: utilisateur.sessionVersion ?? 0,
        expiresAt: expireAt,
      },
    });
    const accessToken = this.jwtService.sign(
      {
        sub: utilisateur.id,
        email: utilisateur.email,
        sessionVersion: utilisateur.sessionVersion ?? 0,
        jourConnexion: jourConnexion(),
        sid: sessionId,
      },
      { expiresIn: DUREE_SESSION_SECONDES },
    );
    return { accessToken, pseudo: utilisateur.pseudo };
  }
}
