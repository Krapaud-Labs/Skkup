import { Module } from '@nestjs/common';
import { HostingerMailTransport } from './hostinger-mail.transport';
import { TRANSACTIONAL_MAIL } from './transactional-mail.port';

@Module({
  providers: [
    HostingerMailTransport,
    {
      provide: TRANSACTIONAL_MAIL,
      useExisting: HostingerMailTransport,
    },
  ],
  exports: [TRANSACTIONAL_MAIL],
})
export class MailModule {}
