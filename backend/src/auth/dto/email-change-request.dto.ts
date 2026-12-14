import { IsEmail, IsString, MinLength } from 'class-validator';

export class EmailChangeRequestDto {
  @IsEmail()
  newEmail!: string;

  @IsString()
  @MinLength(1)
  currentPassword!: string;
}
