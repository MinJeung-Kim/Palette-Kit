// 웹 ↔ API 서버가 함께 쓰는 요청·응답 스키마 (docs/architecture/api.md).
// 런타임 의존은 zod뿐이다. AI 서버의 pydantic 모델은 이 스키마와 같은 모양을 유지한다.
export * from './auth.js';
export * from './health.js';
