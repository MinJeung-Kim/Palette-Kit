import { expect, test, type Page } from '@playwright/test';

const PALETTE_KEYS = [
  'background',
  'surface',
  'primary',
  'secondary',
  'accent',
  'textPrimary',
  'textMuted',
];

function previewPrimary(page: Page) {
  return page
    .getByRole('region', { name: '프리뷰 화면' })
    .evaluate((el) => el.style.getPropertyValue('--pk-primary'));
}

test.describe('팔레트 공유 링크', () => {
  test('복사한 링크를 다른 탭에서 열면 같은 카테고리·팔레트가 적용되고 해시는 지워진다', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByRole('combobox', { name: '디자인 카테고리' }).selectOption('poster');
    await page.getByRole('textbox', { name: '기준색' }).fill('#9C4521');
    await page.getByRole('textbox', { name: '기준색' }).press('Enter');
    await expect.poll(() => previewPrimary(page)).toBe('#9C4521');
    const senderPrimary = await previewPrimary(page);

    await page.getByRole('button', { name: /공유 링크 복사/ }).click();
    await expect(page.getByText('공유 링크를 복사했습니다', { exact: false })).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());

    const url = new URL(link);
    expect(url.search).toBe('');
    expect([...new URLSearchParams(url.hash.slice(1)).keys()]).toEqual(['c', ...PALETTE_KEYS]);

    const receiver = await context.newPage();
    await receiver.goto(link);
    await expect(receiver.getByText('공유받은 팔레트를 적용했습니다')).toBeVisible();
    await expect(receiver.getByRole('status', { name: '팔레트 출처' })).toHaveText(
      '공유받은 팔레트',
    );
    await expect(receiver.getByRole('status', { name: '프리뷰 주소' })).toHaveText(
      'Preview: /poster',
    );
    await expect.poll(() => previewPrimary(receiver)).toBe(senderPrimary);
    await expect.poll(() => new URL(receiver.url()).hash).toBe('');

    await receiver.reload();
    await expect(receiver.getByRole('status', { name: '팔레트 출처' })).toHaveText('색채학 조화');
  });

  test('변조된 링크는 무시하고 기본 팔레트로 시작하며 안내한다', async ({ page }) => {
    await page.goto('/#c=poster&background=%23FFF6D6&primary=red;url(x)');

    await expect(
      page.getByText('공유 링크 형식이 올바르지 않아 기본 팔레트로 시작합니다'),
    ).toBeVisible();
    await expect(page.getByRole('status', { name: '팔레트 출처' })).toHaveText('색채학 조화');
    await expect(page.getByRole('status', { name: '프리뷰 주소' })).toHaveText('Preview: /landing');
    await expect.poll(() => new URL(page.url()).hash).toBe('');
  });
});
