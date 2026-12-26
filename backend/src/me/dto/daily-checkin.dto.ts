import { IsOptional, IsString, MaxLength } from 'class-validator';

export class DailyCheckinDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  timeZone?: string;
}
