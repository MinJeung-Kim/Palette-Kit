import type { FrameLocator, Page } from '@playwright/test';

// 실행형 프리뷰(#39)를 E2E에서 읽는 도우미. 프리뷰는 실행용 페이지(opaque origin) 안쪽 iframe에서 실행된다.

/** 실행 중인 작업 공간 문서 */
export function runDocument(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="프리뷰 화면"]').frameLocator('iframe[title="실행 결과"]');
}

/** 실행 중인 문서에 적용된 --pk-primary 값 (tokens.css) */
export async function previewPrimary(page: Page): Promise<string> {
  try {
    return await runDocument(page)
      .locator('html')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('--pk-primary').trim(), undefined, {
        timeout: 2000,
      });
  } catch {
    // 실행 문서가 아직 그려지지 않았으면 빈 값으로 두고 다시 확인한다 (expect.poll)
    return '';
  }
}
