import { describe, it, expect } from 'vitest';
import { validateInputs, parseUrls, countValidUrls } from './validator';

describe('Feature: 入力バリデーション', () => {
  describe('Scenario: 正規表現フィールドが空の場合', () => {
    it('空のパターンはエラーを返す', () => {
      const result = validateInputs('', 'https://example.com');

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('pattern');
      expect(result.errors[0].message).toContain('正規表現パターン');
    });

    it('空白のみのパターンはエラーを返す', () => {
      const result = validateInputs('   ', 'https://example.com');

      expect(result.isValid).toBe(false);
      expect(result.errors[0].field).toBe('pattern');
    });
  });

  describe('Scenario: URL フィールドが空の場合', () => {
    it('空の URL リストはエラーを返す', () => {
      const result = validateInputs('^https://', '');

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('urls');
      expect(result.errors[0].message).toContain('URL');
    });

    it('空行のみの URL リストはエラーを返す', () => {
      const result = validateInputs('^https://', '\n\n   \n');

      expect(result.isValid).toBe(false);
      expect(result.errors[0].field).toBe('urls');
    });
  });

  describe('Scenario: 両方のフィールドが空の場合', () => {
    it('両方のフィールドにエラーを返す', () => {
      const result = validateInputs('', '');

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(2);
      expect(result.errors.map((e) => e.field)).toContain('pattern');
      expect(result.errors.map((e) => e.field)).toContain('urls');
    });
  });

  describe('Scenario: 有効な入力の場合', () => {
    it('有効なパターンと URL は成功を返す', () => {
      const result = validateInputs('^https://', 'https://example.com');

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });
});

describe('Feature: URL パース', () => {
  describe('Scenario: URL リストをパースする', () => {
    it('改行で分割された URL を配列として返す', () => {
      const urls = parseUrls('https://example.com\nhttps://test.com');

      expect(urls).toHaveLength(2);
      expect(urls[0]).toBe('https://example.com');
      expect(urls[1]).toBe('https://test.com');
    });

    it('前後の空白をトリムする', () => {
      const urls = parseUrls('  https://example.com  \n  https://test.com  ');

      expect(urls[0]).toBe('https://example.com');
      expect(urls[1]).toBe('https://test.com');
    });
  });

  describe('Scenario: 有効な URL 件数をカウントする', () => {
    it('空行を除いた件数を返す', () => {
      const count = countValidUrls('https://example.com\n\nhttps://test.com\n   ');

      expect(count).toBe(2);
    });

    it('すべて空行の場合は 0 を返す', () => {
      const count = countValidUrls('\n\n   \n');

      expect(count).toBe(0);
    });
  });
});
