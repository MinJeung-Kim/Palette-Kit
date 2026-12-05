import { expect, type Page, test } from '@playwright/test';

// 가짜 계정만 쓴다 (.claude/rules/privacy.md). 테스트끼리 겹치지 않게 이메일을 매번 새로 만든다
const PASSWORD = 'violet harbor lantern 7';
const NEW_PASSWORD = 'amber meadow compass 9';

function uniqueEmail(): string {
  return `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

function submit(page: Page, name: string) {
  return page.getByRole('dialog').locator('button[type="submit"]', { hasText: name });
}

async function signUp(page: Page, email: string) {
  await page.getByRole('button', { name: '로그인' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '회원가입' }).click();
  await dialog.getByLabel('이메일').fill(email);
  await dialog.getByLabel(/^비밀번호 \(/).fill(PASSWORD);
  await dialog.getByLabel('비밀번호 확인').fill(PASSWORD);
  await submit(page, '가입하고 시작').click();
  await expect(accountMenu(page, email)).toBeVisible();
}

async function logIn(page: Page, email: string, password: string) {
  await page.getByRole('button', { name: '로그인' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('이메일').fill(email);
  await dialog.getByLabel('비밀번호', { exact: true }).fill(password);
  await submit(page, '로그인').click();
}

function accountMenu(page: Page, email: string) {
  return page.getByRole('button', { name: `계정 메뉴 (${email})` });
}

async function openMenuItem(page: Page, email: string, item: string) {
  await accountMenu(page, email).click();
  await page.getByRole('button', { name: item }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
});

test('가입하면 바로 로그인되고, 새로고침해도 로그인이 유지된다', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);

  await page.reload();

  await expect(accountMenu(page, email)).toBeVisible();
});

test('로그아웃하면 새로고침해도 로그인 전 상태다', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);

  await openMenuItem(page, email, '로그아웃');
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
  await page.reload();

  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
});

test('비밀번호가 틀리면 계정 존재 여부를 알리지 않는 문구를 보여 준다', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await openMenuItem(page, email, '로그아웃');

  await logIn(page, email, 'wrong password!');

  await expect(page.getByRole('alert')).toHaveText('이메일 또는 비밀번호가 맞지 않습니다.');
});

test('가입 때 흔한 비밀번호는 서버에 보내기 전에 막는다', async ({ page }) => {
  let registerCalled = false;
  page.on('request', (request) => {
    if (request.url().endsWith('/api/auth/register')) registerCalled = true;
  });
  await page.getByRole('button', { name: '로그인' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '회원가입' }).click();
  await dialog.getByLabel('이메일').fill(uniqueEmail());
  await dialog.getByLabel(/^비밀번호 \(/).fill('password1234');
  await dialog.getByLabel('비밀번호 확인').fill('password1234');
  await submit(page, '가입하고 시작').click();

  await expect(page.getByRole('alert')).toContainText('흔하거나 추측하기 쉬운 비밀번호');
  expect(registerCalled).toBe(false);
});

test('비밀번호를 바꾸면 새 비밀번호로만 로그인된다', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);

  await openMenuItem(page, email, '비밀번호 변경');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('지금 비밀번호').fill(PASSWORD);
  await dialog.getByLabel(/^새 비밀번호 \(/).fill(NEW_PASSWORD);
  await dialog.getByLabel('새 비밀번호 확인').fill(NEW_PASSWORD);
  await submit(page, '바꾸기').click();
  await expect(page.getByRole('status').filter({ hasText: '비밀번호를 바꿨습니다' })).toBeVisible();

  await openMenuItem(page, email, '로그아웃');
  await logIn(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toHaveText('이메일 또는 비밀번호가 맞지 않습니다.');
  await page.getByRole('dialog').getByLabel('비밀번호', { exact: true }).fill(NEW_PASSWORD);
  await submit(page, '로그인').click();
  await expect(accountMenu(page, email)).toBeVisible();
});

test('탈퇴하면 로그인 전 상태가 되고 같은 계정으로 다시 로그인할 수 없다', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);

  await openMenuItem(page, email, '회원 탈퇴');
  await page.getByRole('dialog').getByLabel('비밀번호 다시 입력').fill(PASSWORD);
  await submit(page, '탈퇴').click();
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();

  await logIn(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toHaveText('이메일 또는 비밀번호가 맞지 않습니다.');
});
