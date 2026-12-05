import jwt from 'jsonwebtoken';
import { AppError, ERROR_CODES, HTTP_STATUS } from './errors.js';

const JWT_ALGORITHM = 'HS256';

interface TokenServiceOptions {
  secret: string;
  ttlSeconds: number;
  issuer: string;
}

export interface AccessTokenSubject {
  userId: string;
}

/** Access token wrapper. The only module that imports jsonwebtoken. */
export class TokenService {
  readonly accessTtlSeconds: number;
  private readonly secret: string;
  private readonly issuer: string;

  constructor({ secret, ttlSeconds, issuer }: TokenServiceOptions) {
    this.secret = secret;
    this.issuer = issuer;
    this.accessTtlSeconds = ttlSeconds;
  }

  signAccessToken({ userId }: AccessTokenSubject): string {
    return jwt.sign({}, this.secret, {
      algorithm: JWT_ALGORITHM,
      subject: userId,
      issuer: this.issuer,
      expiresIn: this.accessTtlSeconds,
    });
  }

  verifyAccessToken(token: string): AccessTokenSubject {
    try {
      // Pinning the algorithm blocks "alg" substitution attacks.
      const payload = jwt.verify(token, this.secret, {
        algorithms: [JWT_ALGORITHM],
        issuer: this.issuer,
      });
      if (typeof payload === 'string' || typeof payload.sub !== 'string') {
        throw new Error('Access token has no subject');
      }
      return { userId: payload.sub };
    } catch {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Invalid or expired access token',
      );
    }
  }
}
