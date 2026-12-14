import { IsString, MinLength } from 'class-validator';

export class EmailChangeConfirmDto {
  @IsString()
  @MinLength(64)
  token!: string;
}
