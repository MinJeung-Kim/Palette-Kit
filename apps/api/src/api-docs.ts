import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { REFRESH_COOKIE_NAME } from './features/auth/auth.constants.js';
import { ACCESS_TOKEN_SCHEME, REFRESH_COOKIE_SCHEME } from './features/auth/auth.docs.js';

/** Swagger UI 경로 (개발 환경만). OpenAPI 문서는 `/api/docs-json` */
export const API_DOCS_PATH = '/api/docs';

/** True for the Swagger UI page, its assets and the OpenAPI document. */
export function isApiDocsPath(path: string): boolean {
  return (
    path === API_DOCS_PATH ||
    path.startsWith(`${API_DOCS_PATH}/`) ||
    path.startsWith(`${API_DOCS_PATH}-`)
  );
}

/** Builds the OpenAPI document from the controllers and serves Swagger UI. */
export function setupApiDocs(app: INestApplication): void {
  const options = new DocumentBuilder()
    .setTitle('PaletteKit API')
    .setDescription(
      'PaletteKit API (auth core from AuthBase). Register and login only accept an encrypted envelope, so Swagger UI cannot call them; ' +
        'log in through the web app and paste the access token into "Authorize" to try the protected routes.',
    )
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, ACCESS_TOKEN_SCHEME)
    .addCookieAuth(REFRESH_COOKIE_NAME, { type: 'apiKey', in: 'cookie' }, REFRESH_COOKIE_SCHEME)
    .build();
  SwaggerModule.setup(API_DOCS_PATH, app, SwaggerModule.createDocument(app, options));
}
