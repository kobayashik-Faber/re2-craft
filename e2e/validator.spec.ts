import { test, expect } from '@playwright/test';

test.describe('Feature: URL 検証ワークフロー', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Scenario: 複数 URL を一括検証する', () => {
    test('Given: ユーザーがアプリにアクセスしている And: パターン ^https:// を入力する And: URL リストを入力する（3件中2件が https）When: 検証ボタンをクリックする Then: 結果一覧に3件の結果が表示される And: 2件が一致、1件が不一致と表示される', async ({
      page,
    }) => {
      // Given: パターンを入力
      await page.fill('#regex-input', '^https://');

      // And: URL リストを入力（3件中2件が https）
      await page.fill(
        '#url-textarea',
        'https://example.com\nhttps://test.com\nhttp://other.com'
      );

      // When: 検証ボタンをクリック
      await page.click('#validate-button');

      // Then: 結果一覧に3件の結果が表示される
      await expect(page.locator('[data-type="total"]')).toHaveText('3');

      // And: 2件が一致、1件が不一致と表示される
      await expect(page.locator('[data-type="matched"]')).toHaveText('2');
      await expect(page.locator('[data-type="unmatched"]')).toHaveText('1');
    });
  });

  test.describe('Scenario: RE2 非対応構文を入力するとハイライトされる', () => {
    test('Given: ユーザーがアプリにアクセスしている When: パターン foo(?=bar) を入力する Then: エラーメッセージが表示される', async ({
      page,
    }) => {
      // When: パターン foo(?=bar) を入力
      await page.fill('#regex-input', 'foo(?=bar)');

      // 少し待ってデバウンスを完了させる
      await page.waitForTimeout(200);

      // Then: エラーメッセージが表示される
      const errorMessages = page.locator('#regex-input-errors .error-item');
      await expect(errorMessages).toHaveCount(1);
      await expect(errorMessages.first()).toContainText('先読み');
    });
  });

  test.describe('Scenario: サンプルパターンを選択する', () => {
    test('Given: ユーザーがアプリにアクセスしている When: サンプルパターン「HTTP/HTTPS URL」を選択する Then: 正規表現入力フィールドにパターンが自動入力される', async ({
      page,
    }) => {
      // When: サンプルパターンを選択
      await page.click('.pattern-button[data-index="0"]');

      // Then: 正規表現入力フィールドにパターンが自動入力される
      const inputValue = await page.inputValue('#regex-input');
      expect(inputValue).toContain('https?://');
    });
  });

  test.describe('Scenario: 結果をフィルタリングする', () => {
    test('Given: 検証結果が表示されている（一致2件、不一致1件）When: 「一致のみ」フィルタを選択する Then: 一致した結果のみが表示される And: サマリーは元の値を維持する', async ({
      page,
    }) => {
      // Given: 検証を実行して結果を表示
      await page.fill('#regex-input', '^https://');
      await page.fill(
        '#url-textarea',
        'https://example.com\nhttps://test.com\nhttp://other.com'
      );
      await page.click('#validate-button');

      // サマリーが更新されるのを待つ
      await expect(page.locator('[data-type="total"]')).toHaveText('3');

      // When: 「一致のみ」フィルタを選択
      await page.click('[data-filter="matched"]');

      // Then: 一致した結果のみが表示される
      const resultItems = page.locator('.result-item[data-matches="true"]');
      await expect(resultItems).toHaveCount(2);

      // And: サマリーは元の値を維持
      await expect(page.locator('[data-type="total"]')).toHaveText('3');
      await expect(page.locator('[data-type="matched"]')).toHaveText('2');
      await expect(page.locator('[data-type="unmatched"]')).toHaveText('1');
    });
  });

  test.describe('Scenario: 空のパターンでエラーが表示される', () => {
    test('Given: ユーザーがアプリにアクセスしている When: パターンを入力せずに検証ボタンをクリックする Then: エラーメッセージが表示される', async ({
      page,
    }) => {
      // Given: URL のみ入力
      await page.fill('#url-textarea', 'https://example.com');

      // When: 検証ボタンをクリック
      await page.click('#validate-button');

      // Then: エラーメッセージが表示される
      const errorDisplay = page.locator('#error-display');
      await expect(errorDisplay).not.toHaveAttribute('hidden');
      await expect(errorDisplay).toContainText('正規表現パターン');
    });
  });

  test.describe('Scenario: キャプチャグループの結果が表示される', () => {
    test('Given: 名前付きキャプチャグループを含むパターンを入力する When: 検証を実行する Then: キャプチャグループの結果が表示される', async ({
      page,
    }) => {
      // Given: 名前付きキャプチャグループを含むパターン
      await page.fill('#regex-input', '^https://(?P<domain>[^/]+)');
      await page.fill('#url-textarea', 'https://example.com/path');

      // When: 検証を実行
      await page.click('#validate-button');

      // Then: キャプチャグループの結果が表示される
      await expect(page.locator('.result-groups')).toHaveCount(1);
      await expect(page.locator('.group-name')).toContainText('domain');
      await expect(page.locator('.group-value')).toContainText('example.com');
    });
  });
});
