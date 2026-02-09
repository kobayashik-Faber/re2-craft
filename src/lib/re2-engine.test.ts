import { describe, it, expect } from 'vitest';
import { RE2Engine } from './re2-engine';

describe('Feature: RE2 正規表現による URL 検証', () => {
  const engine = new RE2Engine();

  describe('Scenario: URL が正規表現に完全一致する', () => {
    it('Given: パターン ^https://example\\.com$ が設定されている And: URL https://example.com が入力されている When: 検証を実行する Then: 一致結果が返される', () => {
      // Given
      const pattern = '^https://example\\.com$';
      const urls = ['https://example.com'];

      // When
      const result = engine.validate(pattern, urls);

      // Then
      expect(result.success).toBe(true);
      expect(result.results[0].matches).toBe(true);
      expect(result.summary.matched).toBe(1);
    });
  });

  describe('Scenario: URL が正規表現に一致しない', () => {
    it('Given: パターン ^https://example\\.com$ が設定されている And: URL https://other.com が入力されている When: 検証を実行する Then: 不一致結果が返される', () => {
      const pattern = '^https://example\\.com$';
      const urls = ['https://other.com'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(true);
      expect(result.results[0].matches).toBe(false);
      expect(result.summary.unmatched).toBe(1);
    });
  });

  describe('Scenario: キャプチャグループを抽出する', () => {
    it('Given: パターン ^https://(?P<domain>[^/]+)/ が設定されている And: URL https://example.com/path が入力されている When: 検証を実行する Then: グループ domain の値が example.com である', () => {
      const pattern = '^https://(?P<domain>[^/]+)/';
      const urls = ['https://example.com/path'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(true);
      expect(result.results[0].matches).toBe(true);
      expect(result.results[0].groups).toHaveLength(1);
      expect(result.results[0].groups[0].name).toBe('domain');
      expect(result.results[0].groups[0].value).toBe('example.com');
    });

    it('番号付きキャプチャグループを抽出する', () => {
      const pattern = '^(https?)://([^/]+)';
      const urls = ['https://example.com/path'];

      const result = engine.validate(pattern, urls);

      expect(result.results[0].groups).toHaveLength(2);
      expect(result.results[0].groups[0].index).toBe(1);
      expect(result.results[0].groups[0].value).toBe('https');
      expect(result.results[0].groups[1].index).toBe(2);
      expect(result.results[0].groups[1].value).toBe('example.com');
    });
  });

  describe('Scenario: 空行を無視して検証する', () => {
    it('Given: URL リストに空行が含まれている When: 検証を実行する Then: 空行は検証結果に含まれない', () => {
      const pattern = '^https://';
      const urls = ['https://example.com', '', 'https://test.com', '   ', 'http://other.com'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(3);
      expect(result.summary.total).toBe(3);
      expect(result.summary.matched).toBe(2);
      expect(result.summary.unmatched).toBe(1);
    });
  });

  describe('Scenario: 無効なパターンでエラーを返す', () => {
    it('Given: 無効なパターン [ が設定されている When: パターンをコンパイルする Then: コンパイルエラーが返される', () => {
      const pattern = '[';
      const urls = ['https://example.com'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('COMPILE_ERROR');
    });
  });

  describe('Scenario: 空のパターンでエラーを返す', () => {
    it('空のパターンが入力された場合はエラーを返す', () => {
      const pattern = '';
      const urls = ['https://example.com'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(false);
      expect(result.error?.type).toBe('EMPTY_PATTERN');
    });
  });

  describe('Scenario: 空の URL リストでエラーを返す', () => {
    it('空の URL リストが入力された場合はエラーを返す', () => {
      const pattern = '^https://';
      const urls: string[] = [];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(false);
      expect(result.error?.type).toBe('EMPTY_URLS');
    });

    it('空行のみの URL リストが入力された場合はエラーを返す', () => {
      const pattern = '^https://';
      const urls = ['', '   ', '\t'];

      const result = engine.validate(pattern, urls);

      expect(result.success).toBe(false);
      expect(result.error?.type).toBe('EMPTY_URLS');
    });
  });

  describe('Scenario: マッチ詳細を返す', () => {
    it('完全一致の位置情報を返す', () => {
      const pattern = 'example';
      const urls = ['https://example.com'];

      const result = engine.validate(pattern, urls);

      expect(result.results[0].fullMatch).toBeDefined();
      expect(result.results[0].fullMatch?.value).toBe('example');
      expect(result.results[0].fullMatch?.start).toBe(8);
      expect(result.results[0].fullMatch?.end).toBe(15);
    });
  });

  describe('Scenario: 行番号を保持する', () => {
    it('各 URL の元の行番号を保持する', () => {
      const pattern = '^https://';
      const urls = ['https://example.com', '', 'https://test.com'];

      const result = engine.validate(pattern, urls);

      expect(result.results[0].lineNumber).toBe(1);
      expect(result.results[1].lineNumber).toBe(3);
    });
  });

  describe('Scenario: フラグをサポートする', () => {
    it('大文字小文字を無視するフラグ', () => {
      const pattern = '^HTTPS://';
      const urls = ['https://example.com'];

      const result = engine.validate(pattern, urls, { caseInsensitive: true });

      expect(result.results[0].matches).toBe(true);
    });
  });
});
