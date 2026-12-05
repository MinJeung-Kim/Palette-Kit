import crypto from 'node:crypto';
import { AppError, ERROR_CODES, HTTP_STATUS } from './errors.js';

const RSA_MODULUS_BITS = 2048;
const OAEP_HASH = 'sha256';
const AES_ALGORITHM = 'aes-256-gcm';
const AES_KEY_BYTES = 32;
const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const KEY_ID_HEX_LENGTH = 16;
const ALGORITHM_LABEL = 'RSA-OAEP-256+A256GCM';

/** Base64 fields; `ciphertext` carries the GCM tag in its last 16 bytes (WebCrypto layout). */
export interface Envelope {
  keyId: string;
  encryptedKey: string;
  iv: string;
  ciphertext: string;
}

export interface PublicKeyInfo {
  keyId: string;
  algorithm: string;
  publicKey: string;
}

function invalidPayload(): AppError {
  // One uniform error for every failure so the endpoint is not a decryption oracle.
  return new AppError(
    HTTP_STATUS.BAD_REQUEST,
    ERROR_CODES.INVALID_ENCRYPTED_PAYLOAD,
    'Encrypted payload is invalid',
  );
}

function loadPrivateKey(privateKeyPem?: string | null): crypto.KeyObject {
  if (!privateKeyPem) {
    return crypto.generateKeyPairSync('rsa', { modulusLength: RSA_MODULUS_BITS }).privateKey;
  }
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  if (privateKey.asymmetricKeyType !== 'rsa') {
    throw new Error('Transport private key must be an RSA key');
  }
  return privateKey;
}

/**
 * Application-layer hybrid encryption for sensitive request bodies.
 * The client encrypts the body with a one-time AES-256-GCM key and wraps that
 * key with the server's RSA public key (RSA-OAEP, SHA-256). This runs on top of
 * HTTPS so the plaintext stays hidden from TLS-terminating proxies and their logs.
 */
export class TransportCrypto {
  private readonly privateKey: crypto.KeyObject;
  private readonly keyId: string;
  private readonly publicKey: string;

  /** @param options.privateKeyPem omit to generate an ephemeral key pair */
  constructor(options?: { privateKeyPem?: string | null }) {
    this.privateKey = loadPrivateKey(options?.privateKeyPem);
    const publicKeyDer = crypto
      .createPublicKey(this.privateKey)
      .export({ type: 'spki', format: 'der' });
    this.keyId = crypto
      .createHash('sha256')
      .update(publicKeyDer)
      .digest('hex')
      .slice(0, KEY_ID_HEX_LENGTH);
    this.publicKey = publicKeyDer.toString('base64');
  }

  getPublicKeyInfo(): PublicKeyInfo {
    return { keyId: this.keyId, algorithm: ALGORITHM_LABEL, publicKey: this.publicKey };
  }

  /**
   * @param purpose bound as GCM additional data so an envelope built
   *   for one endpoint cannot be replayed against another
   * @returns decrypted UTF-8 plaintext
   */
  decryptEnvelope(envelope: Envelope, purpose: string): string {
    if (envelope.keyId !== this.keyId) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.TRANSPORT_KEY_MISMATCH,
        'Transport key has changed; fetch a new one and retry',
      );
    }
    try {
      const iv = Buffer.from(envelope.iv, 'base64');
      const sealed = Buffer.from(envelope.ciphertext, 'base64');
      if (iv.length !== GCM_IV_BYTES || sealed.length <= GCM_TAG_BYTES) {
        throw invalidPayload();
      }
      const tagOffset = sealed.length - GCM_TAG_BYTES;
      const decipher = crypto.createDecipheriv(
        AES_ALGORITHM,
        this.unwrapAesKey(envelope.encryptedKey),
        iv,
      );
      decipher.setAAD(Buffer.from(purpose, 'utf8'));
      decipher.setAuthTag(sealed.subarray(tagOffset));
      return Buffer.concat([
        decipher.update(sealed.subarray(0, tagOffset)),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw invalidPayload();
    }
  }

  private unwrapAesKey(encryptedKey: string): Buffer {
    const aesKey = crypto.privateDecrypt(
      {
        key: this.privateKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: OAEP_HASH,
      },
      Buffer.from(encryptedKey, 'base64'),
    );
    if (aesKey.length !== AES_KEY_BYTES) {
      throw invalidPayload();
    }
    return aesKey;
  }
}
