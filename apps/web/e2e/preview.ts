import type { FrameLocator, Page } from '@playwright/test';

// 실행형 프리뷰(#39)를 E2E에서 읽는 도우미. 프리뷰는 실행용 페이지(opaque origin) 안쪽 iframe에서 실행된다.

/** 실행 중인 작업 공간 문서 */
export function runDocument(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="프리뷰 화면"]').frameLocator('iframe[title="실행 결과"]');
}

/** 실행 중인 문서에 적용된 --pk-* 변수 값 (tokens.css) */
export async function previewVar(page: Page, name: string): Promise<string> {
  try {
    return await runDocument(page)
      .locator('html')
      .evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop).trim(), name, {
        timeout: 2000,
      });
  } catch {
    // 실행 문서가 아직 그려지지 않았으면 빈 값으로 두고 다시 확인한다 (expect.poll)
    return '';
  }
}

export function previewPrimary(page: Page): Promise<string> {
  return previewVar(page, '--pk-primary');
}

export function previewSecondary(page: Page): Promise<string> {
  return previewVar(page, '--pk-secondary');
}

export const TRIADIC_LABEL = '3원색 (H+120°, H+240°)';

/** 팔레트 바의 조화 규칙을 바꾼다 (팔레트를 바꾸는 유일한 직접 조작) */
export async function chooseHarmony(page: Page, label: string): Promise<void> {
  await page.getByRole('combobox', { name: '조화 규칙' }).selectOption({ label });
}

/** 파일 트리에서 파일을 연다 */
export async function openFromTree(page: Page, name: string): Promise<void> {
  await page.getByRole('complementary', { name: '파일' }).getByRole('button', { name }).click();
}
