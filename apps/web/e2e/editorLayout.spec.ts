import { expect, test, type Page } from '@playwright/test';

import { previewVar, runDocument } from './preview.js';

// 편집기 탭 끌기·창 분할 (#43)과 컬러 패드 (#42)

function pane(page: Page, n: number) {
  return page.getByRole('group', { name: `편집기 ${n}` });
}

function codeArea(page: Page, n: number) {
  return page.getByLabel(`편집기 ${n} 코드`);
}

test.describe('편집기 칸 나누기', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  // 처음 칸: 1 HTML, 2 script.js, 3 tokens.css·wireframe.css
  const LAYOUT_TAB = 'preview/wireframe.css';

  async function dragToRightEdge(page: Page, name: string) {
    // 나눌 때마다 칸 번호가 바뀌므로 편집기 영역 전체에서 탭을 찾는다
    const tab = page
      .getByRole('region', { name: '코드 편집기' })
      .getByRole('button', { name, exact: true });
    const target = codeArea(page, 1);
    const box = await target.boundingBox();
    if (!box) throw new Error('편집기 1이 보이지 않음');
    await tab.dragTo(target, { targetPosition: { x: box.width - 8, y: box.height / 2 } });
  }

  test('탭을 다른 칸 오른쪽 가장자리로 끌면 좌우로 나누고, 가운데로 끌면 그 칸으로 옮긴다', async ({
    page,
  }) => {
    await expect(pane(page, 3)).toBeVisible();
    await dragToRightEdge(page, LAYOUT_TAB);

    // 위 칸이 좌우로 나뉘어 새 칸이 편집기 2가 된다
    await expect(pane(page, 4)).toBeVisible();
    await expect(
      pane(page, 2).getByRole('button', { name: LAYOUT_TAB, exact: true }),
    ).toBeVisible();
    const left = await pane(page, 1).boundingBox();
    const right = await pane(page, 2).boundingBox();
    expect((right?.x ?? 0) > (left?.x ?? 0)).toBe(true);

    // 새 칸의 탭을 맨 아래 칸 가운데로 옮기면 빈 칸이 닫힌다
    const moving = pane(page, 2).getByRole('button', { name: LAYOUT_TAB, exact: true });
    const bottom = codeArea(page, 4);
    const bottomBox = await bottom.boundingBox();
    if (!bottomBox) throw new Error('편집기 4가 보이지 않음');
    await moving.dragTo(bottom, {
      targetPosition: { x: bottomBox.width / 2, y: bottomBox.height / 2 },
    });
    await expect(pane(page, 4)).toHaveCount(0);
    await expect(
      pane(page, 3).getByRole('button', { name: LAYOUT_TAB, exact: true }),
    ).toBeVisible();
  });

  test('칸은 4개까지만 나뉘고, 그 뒤로 가장자리에 놓으면 그 칸으로 옮긴다', async ({ page }) => {
    await dragToRightEdge(page, LAYOUT_TAB);
    await expect(pane(page, 4)).toBeVisible();

    await dragToRightEdge(page, 'tokens.css');
    await expect(pane(page, 5)).toHaveCount(0);
    await expect(
      pane(page, 1).getByRole('button', { name: 'tokens.css', exact: true }),
    ).toBeVisible();
  });
});

test.describe('컬러 패드', () => {
  test('스와치를 눌러 HEX를 넣거나 패드를 끌면 프리뷰 색이 바로 바뀐다', async ({ page }) => {
    await page.goto('/');
    await expect(runDocument(page).getByText('팀의 색을 한 번에')).toBeVisible();

    await page.getByRole('button', { name: /^Accent/ }).click();
    const hex = page.getByRole('textbox', { name: 'Accent HEX' });
    await hex.fill('#E11D48');
    await hex.press('Enter');
    await expect.poll(() => previewVar(page, '--pk-accent')).toBe('#E11D48');

    const area = page.getByRole('slider', { name: /채도·명도/ });
    const box = await area.boundingBox();
    if (!box) throw new Error('패드가 보이지 않음');
    await page.mouse.click(box.x + 4, box.y + box.height - 4);
    // 왼쪽 아래 끝(명도 0)에 가까우면 거의 검정이다
    await expect
      .poll(() => previewVar(page, '--pk-accent'))
      .toMatch(/^#0[0-9A-F]0[0-9A-F]0[0-9A-F]$/);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Accent 색 고르기' })).toHaveCount(0);
  });
});
