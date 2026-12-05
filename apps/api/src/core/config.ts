// 환경 변수는 이 파일에서만 읽는다 (rules/backend.md "설정·환경 변수").
// loadConfig는 순수 함수라 테스트에서 임의의 env를 넣을 수 있다.

const DEFAULT_PORT = 3000;
const MAX_PORT = 65_535;

export interface AppConfig {
  port: number;
}

export type Env = Readonly<Record<string, string | undefined>>;

/** 환경 변수에서 설정을 만든다. 잘못된 값이면 기동 시 바로 실패한다 */
export function loadConfig(env: Env): AppConfig {
  return { port: parsePort(env['PORT']) };
}

function parsePort(value: string | undefined): number {
  if (value === undefined || value === '') return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
    throw new Error('PORT는 1~65535 사이의 정수여야 합니다');
  }
  return port;
}
