import { createApp } from './app.js';
import { loadConfig } from './core/config.js';

/** 진입점: 설정을 읽고 앱을 만들어 포트를 연다 */
async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const app = await createApp();
  await app.listen(config.port);
}

void main();
