import { Module } from '@nestjs/common';
import { SponsorsController } from './sponsors.controller';
import { PublicSponsorsController } from './public-sponsors.controller';
import { SponsorsService } from './sponsors.service';

@Module({
  controllers: [SponsorsController, PublicSponsorsController],
  providers: [SponsorsService],
})
export class SponsorsModule {}
