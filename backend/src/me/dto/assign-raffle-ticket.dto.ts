import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AssignRaffleTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  raffleId!: string;
}
