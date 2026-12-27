import {
  Equals,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

/** Payload de POST /auth/register. */
export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(12)
  @Matches(/[a-z]/)
  @Matches(/[A-Z]/)
  @Matches(/[0-9]/)
  @Matches(/[^A-Za-z0-9]/)
  motDePasse!: string;

  @IsString()
  @MinLength(2)
  pseudo!: string;

  @Equals(true)
  accepteCgu!: boolean;

  @Equals(true)
  accepteReglement!: boolean;

  @Equals(true)
  attesteMajoriteResidence!: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Fa-f0-9]{12}$/)
  codeParrainage?: string;
}
