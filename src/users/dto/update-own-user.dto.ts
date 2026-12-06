import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateOwnUserDto {
  @ApiPropertyOptional({ example: 'usuario@email.com', maxLength: 150 })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(150)
  email?: string;

  @ApiPropertyOptional({ minLength: 8, maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  senha?: string;
}
