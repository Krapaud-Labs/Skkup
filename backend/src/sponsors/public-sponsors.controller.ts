import { Controller, Get } from '@nestjs/common';
import { SponsorsService } from './sponsors.service';

@Controller('public/partners')
export class PublicSponsorsController {
  constructor(private readonly sponsors: SponsorsService) {}

  @Get()
  lister() {
    return this.sponsors.listerPublics();
  }
}
