import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import type {
  TransactionalMailMessage,
  TransactionalMailPort,
} from './transactional-mail.port';

/**
 * Transport officiel Hostinger Mail API. Hostinger choisit l'adresse From
 * de la mailbox gérée; le contrat ne fournit que display_name, donc aucune
 * adresse expéditeur ni Reply-To ne sont envoyés dans la requête.
 */
@Injectable()
export class HostingerMailTransport
  implements TransactionalMailPort, OnModuleInit
{
  private readonly logger = new Logger(HostingerMailTransport.name);
  private readonly baseUrl = 'https://api.mail.hostinger.com/api/v1';
  private readonly timeoutMs = 8_000;

  onModuleInit(): void {
    if (!this.configurationPresente()) {
      this.logger.warn('transactional_mail configuration_unavailable');
    }
  }

  private configurationPresente(): boolean {
    return Boolean(
      process.env.HOSTINGER_MAIL_API_TOKEN?.trim() &&
      process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID?.trim(),
    );
  }

  async send(message: TransactionalMailMessage): Promise<void> {
    const token = process.env.HOSTINGER_MAIL_API_TOKEN?.trim();
    const mailboxResourceId =
      process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID?.trim();
    if (!token || !mailboxResourceId) {
      throw new ServiceUnavailableException('Service indisponible.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const payload = {
      to: [message.to],
      display_name: 'Skkup',
      subject: message.subject,
      text: message.text,
      html: message.html,
    };

    try {
      const response = await fetch(
        `${this.baseUrl}/mailboxes/${encodeURIComponent(mailboxResourceId)}/send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
          redirect: 'error',
        },
      );
      if (response.status !== 204) {
        throw new ServiceUnavailableException('Service indisponible.');
      }
    } catch {
      throw new ServiceUnavailableException('Service indisponible.');
    } finally {
      clearTimeout(timeout);
    }
  }
}
