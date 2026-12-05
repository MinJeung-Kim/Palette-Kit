import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Name of the bearer scheme in the OpenAPI document; `@ApiBearerAuth` must use the same name. */
export const ACCESS_TOKEN_SCHEME = 'access-token';
/** Name of the refresh cookie scheme in the OpenAPI document. */
export const REFRESH_COOKIE_SCHEME = 'refresh-cookie';

// Classes below only describe request/response shapes for the OpenAPI document.

export class EnvelopeDto {
  @ApiProperty({ description: '`keyId` from GET /transport-key' })
  keyId!: string;

  @ApiProperty({ description: 'One-time AES-256 key wrapped with RSA-OAEP (SHA-256), base64' })
  encryptedKey!: string;

  @ApiProperty({ description: '12-byte AES-GCM IV, base64' })
  iv!: string;

  @ApiProperty({
    description:
      'AES-256-GCM ciphertext of `{"challenge": "...", "data": {"email": "...", "password": "..."}}` ' +
      'followed by the 16-byte tag, base64. The route purpose is the additional authenticated data.',
  })
  ciphertext!: string;
}

export class TransportKeyDto {
  @ApiProperty()
  keyId!: string;

  @ApiProperty({ example: 'RSA-OAEP-256+A256GCM' })
  algorithm!: string;

  @ApiProperty({ description: 'RSA public key, SPKI DER in base64' })
  publicKey!: string;

  @ApiProperty({ description: 'Single-use value to put inside the next encrypted envelope' })
  challenge!: string;

  @ApiProperty({ description: 'Lifetime of the challenge in seconds' })
  challengeExpiresIn!: number;
}

export class PublicUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty()
  createdAt!: Date;
}

export class UserResponseDto {
  @ApiProperty()
  user!: PublicUserDto;
}

export class SessionResponseDto {
  @ApiProperty({ description: 'JWT to send as `Authorization: Bearer <token>`' })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty({ description: 'Lifetime of the access token in seconds' })
  expiresIn!: number;

  @ApiProperty()
  user!: PublicUserDto;
}

export class ErrorDetailDto {
  @ApiProperty()
  field!: string;

  @ApiProperty()
  message!: string;
}

export class ErrorBodyDto {
  @ApiProperty({ example: 'VALIDATION_ERROR' })
  code!: string;

  @ApiProperty()
  message!: string;

  @ApiPropertyOptional({ type: [ErrorDetailDto] })
  details?: ErrorDetailDto[];
}

export class ErrorResponseDto {
  @ApiProperty()
  error!: ErrorBodyDto;
}
