import { Type } from 'class-transformer';
import {
  IsArray,
  IsISO8601,
  IsInt,
  IsNumberString,
  IsString,
  IsOptional,
  IsUrl,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateRaffleLotDto {
  @IsString()
  @Length(1, 160)
  nom!: string;

  @IsString()
  @Length(1, 32)
  @IsNumberString(
    {},
    { message: 'La valeur estimée doit être un montant numérique.' },
  )
  valeurEstimee!: string;

  @IsInt()
  @Min(1)
  quantite!: number;

  @IsString()
  @Length(1, 160)
  fournisseur!: string;

  @IsOptional()
  @IsString()
  sponsorId?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @Length(1, 2048)
  imageUrl?: string;
}

export class CreateRaffleDto {
  @IsString()
  @Length(1, 160)
  titre!: string;

  @IsString()
  @Length(1, 2000)
  description!: string;

  @IsISO8601()
  dateOuverture!: string;

  @IsISO8601()
  dateTirage!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRaffleLotDto)
  lots!: CreateRaffleLotDto[];
}

export class UpdateRaffleDto {
  @IsOptional()
  @IsString()
  @Length(1, 160)
  titre?: string;

  @IsOptional()
  @IsString()
  @Length(1, 2000)
  description?: string;

  @IsOptional()
  @IsISO8601()
  dateTirage?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRaffleLotDto)
  lots?: CreateRaffleLotDto[];
}

/** Aucun paramètre de tirage client n’est autorisé. */
export class EmptyDrawRaffleDto {}
