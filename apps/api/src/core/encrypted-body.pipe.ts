import { Injectable, mixin, type PipeTransform, type Type } from '@nestjs/common';
import { ChallengeStore } from './challenge-store.js';
import { AppError, ERROR_CODES, HTTP_STATUS } from './errors.js';
import { TransportCrypto, type Envelope } from './transport-crypto.js';

const ENVELOPE_FIELDS = ['keyId', 'encryptedKey', 'iv', 'ciphertext'] as const;

function isEnvelope(body: unknown): body is Envelope {
  if (body === null || typeof body !== 'object') {
    return false;
  }
  const candidate = body as Record<string, unknown>;
  return ENVELOPE_FIELDS.every(
    (field) => typeof candidate[field] === 'string' && candidate[field] !== '',
  );
}

/**
 * Builds a body pipe that only accepts an encrypted envelope and yields the decrypted data.
 * Plaintext bodies are rejected, so a password can never be accepted unencrypted.
 * Use it as `@Body(EncryptedBodyPipe(purpose), ...)` on every route that receives a password.
 * @param purpose bound into the envelope; the browser client must use the same string
 */
export function EncryptedBodyPipe(purpose: string): Type<PipeTransform> {
  @Injectable()
  class EncryptedBodyMixinPipe implements PipeTransform {
    constructor(
      private readonly transportCrypto: TransportCrypto,
      private readonly challengeStore: ChallengeStore,
    ) {}

    transform(body: unknown): unknown {
      if (!isEnvelope(body)) {
        throw new AppError(
          HTTP_STATUS.BAD_REQUEST,
          ERROR_CODES.INVALID_ENCRYPTED_PAYLOAD,
          'Request body must be an encrypted envelope',
        );
      }
      try {
        const payload: { challenge?: unknown; data?: unknown } = JSON.parse(
          this.transportCrypto.decryptEnvelope(body, purpose),
        );
        if (!this.challengeStore.consume(payload.challenge)) {
          throw new AppError(
            HTTP_STATUS.BAD_REQUEST,
            ERROR_CODES.TRANSPORT_CHALLENGE_INVALID,
            'Challenge is expired or already used; fetch a new transport key and retry',
          );
        }
        return payload.data;
      } catch (error) {
        throw error instanceof AppError
          ? error
          : new AppError(
              HTTP_STATUS.BAD_REQUEST,
              ERROR_CODES.INVALID_ENCRYPTED_PAYLOAD,
              'Encrypted payload is invalid',
            );
      }
    }
  }
  return mixin(EncryptedBodyMixinPipe);
}
