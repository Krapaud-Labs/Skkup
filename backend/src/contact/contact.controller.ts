import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PostAuthThrottlerGuard } from '../common/throttler.guards';
import { TRANSACTIONAL_MAIL } from '../mail/transactional-mail.port';
import type { TransactionalMailPort } from '../mail/transactional-mail.port';
import { ContactDto } from './contact.dto';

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

@Controller('contact')
export class ContactController {
  constructor(
    @Inject(TRANSACTIONAL_MAIL) private readonly mail: TransactionalMailPort,
  ) {}

  @Post()
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async envoyer(@Body() dto: ContactDto): Promise<{ accepte: true }> {
    const content = `De : ${dto.name} <${dto.email}>\n\n${dto.message}`;
    const html = `<p><strong>De :</strong> ${echapperHtml(dto.name)} &lt;${echapperHtml(dto.email)}&gt;</p><p>${echapperHtml(dto.message).replace(/\r?\n/g, '<br>')}</p>`;
    try {
      await this.mail.send({
        to: 'contact@skkup.fr',
        subject: `[Formulaire Skkup] ${dto.subject}`,
        text: content,
        html,
      });
    } catch {
      // Ne pas journaliser ni conserver le contenu du formulaire.
      throw new ServiceUnavailableException(
        'Service indisponible. Réessayez plus tard.',
      );
    }
    return { accepte: true };
  }
}
