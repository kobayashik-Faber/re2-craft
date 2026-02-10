import { describe, it, expect } from 'vitest';
import {
  escapeRegex,
  buildBaseUrlPattern,
  buildPathPattern,
  buildFragmentPattern,
  buildUrlRegexRules,
  buildUrlRegex,
  getDefaultConfig,
} from './url-regex-builder';
import type { URLRegexConfig } from './types';

describe('Feature: URL 正規表現ビルダー', () => {
  describe('Scenario: 特殊文字のエスケープ', () => {
    it('正規表現の特殊文字をエスケープする', () => {
      expect(escapeRegex('example.com')).toBe('example\\.com');
      expect(escapeRegex('test?query=1')).toBe('test\\?query=1');
      expect(escapeRegex('path/to/file')).toBe('path/to/file');
      expect(escapeRegex('a+b*c')).toBe('a\\+b\\*c');
    });
  });

  describe('Scenario: ベース URL パターンの生成', () => {
    it('ドメインが空の場合、https:// のみ生成する', () => {
      const pattern = buildBaseUrlPattern({ domain: '', matchType: 'startsWith' });
      expect(pattern).toBe('^https://');
    });

    it('startsWith タイプでドメインを含むパターンを生成する', () => {
      const pattern = buildBaseUrlPattern({ domain: 'example.com', matchType: 'startsWith' });
      expect(pattern).toBe('^https://example\\.com');

      const regex = new RegExp(pattern);
      expect(regex.test('https://example.com')).toBe(true);
      expect(regex.test('https://example.com/path')).toBe(true);
      expect(regex.test('https://other.com')).toBe(false);
    });

    it('exact タイプで完全一致パターンを生成する', () => {
      const pattern = buildBaseUrlPattern({ domain: 'example.com', matchType: 'exact' });
      expect(pattern).toBe('^https://example\\.com$');

      const regex = new RegExp(pattern);
      expect(regex.test('https://example.com')).toBe(true);
      expect(regex.test('https://example.com/path')).toBe(false);
    });
  });

  describe('Scenario: パスパターンの生成', () => {
    it('any 条件で任意のパスにマッチするパターンを生成する', () => {
      const pattern = buildPathPattern({ condition: 'any', value: '' });
      expect(pattern).toBe('(?:/[^?#]*)?');
    });

    it('exact 条件で完全一致パターンを生成する', () => {
      const pattern = buildPathPattern({ condition: 'exact', value: '/path/to/page' });
      expect(pattern).toBe('/path/to/page');
    });

    it('prefix 条件で前方一致パターンを生成する', () => {
      const pattern = buildPathPattern({ condition: 'prefix', value: '/api' });
      expect(pattern).toBe('/api[^?#]*');

      // 完全な URL パターンでの使用をシミュレート（ベース URL の直後に配置される）
      const regex = new RegExp('^' + pattern);
      expect(regex.test('/api/users')).toBe(true);
      expect(regex.test('/api')).toBe(true);
      expect(regex.test('/other/api')).toBe(false);
    });

    it('suffix 条件で後方一致パターンを生成する', () => {
      const pattern = buildPathPattern({ condition: 'suffix', value: '.html' });
      expect(pattern).toContain('.html');

      const regex = new RegExp(pattern);
      expect(regex.test('/page.html')).toBe(true);
      expect(regex.test('/dir/index.html')).toBe(true);
    });

    it('contains 条件で部分一致パターンを生成する', () => {
      const pattern = buildPathPattern({ condition: 'contains', value: 'admin' });
      expect(pattern).toContain('admin');

      const regex = new RegExp(pattern);
      expect(regex.test('/admin/users')).toBe(true);
      expect(regex.test('/path/admin/page')).toBe(true);
    });

    it('notContains 条件では任意パスパターンを返す（Exclude ルールで処理）', () => {
      const pattern = buildPathPattern({ condition: 'notContains', value: 'admin' });
      expect(pattern).toBe('(?:/[^?#]*)?');
    });

    it('値なしの場合は / プレフィックスを追加する', () => {
      const pattern = buildPathPattern({ condition: 'exact', value: 'path' });
      expect(pattern).toBe('/path');
    });
  });

  describe('Scenario: フラグメントパターンの生成', () => {
    it('none 条件では任意フラグメントパターンを返す（Exclude ルールで処理）', () => {
      const pattern = buildFragmentPattern({ condition: 'none', value: '' });
      expect(pattern).toBe('(?:#[^?]*)?');
    });

    it('any 条件で任意のフラグメントにマッチするパターンを生成する', () => {
      const pattern = buildFragmentPattern({ condition: 'any', value: '' });
      expect(pattern).toBe('(?:#[^?]*)?');
    });

    it('exact 条件で完全一致パターンを生成する', () => {
      const pattern = buildFragmentPattern({ condition: 'exact', value: 'section1' });
      expect(pattern).toBe('#section1');
    });

    it('prefix 条件で前方一致パターンを生成する', () => {
      const pattern = buildFragmentPattern({ condition: 'prefix', value: 'tab' });
      expect(pattern).toBe('#tab[^?]*');
    });

    it('contains 条件で部分一致パターンを生成する', () => {
      const pattern = buildFragmentPattern({ condition: 'contains', value: 'test' });
      expect(pattern).toContain('test');
    });
  });

  describe('Scenario: 複数ルールの生成（Include/Exclude）', () => {
    it('パス notContains で Exclude ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'notContains', value: 'admin' },
        fragment: { condition: 'any', value: '' },
        query: { logic: 'AND', params: [] },
      };

      const result = buildUrlRegexRules(config);
      const excludeRules = result.rules.filter((r) => r.mode === 'exclude');

      expect(excludeRules.length).toBeGreaterThan(0);
      expect(excludeRules[0].pattern).toContain('admin');
      expect(excludeRules[0].description).toContain('含まない');
    });

    it('フラグメント none で Exclude ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'none', value: '' },
        query: { logic: 'AND', params: [] },
      };

      const result = buildUrlRegexRules(config);
      const excludeRules = result.rules.filter((r) => r.mode === 'exclude');

      expect(excludeRules.length).toBeGreaterThan(0);
      expect(excludeRules[0].pattern).toContain('#');
    });

    it('クエリパラメータ OR で単一 Include ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: {
          logic: 'OR',
          params: [
            { id: '1', key: 'page', keyCondition: 'exact', value: '1', valueCondition: 'exact' },
            { id: '2', key: 'sort', keyCondition: 'exact', value: 'asc', valueCondition: 'exact' },
          ],
        },
      };

      const result = buildUrlRegexRules(config);
      const includeRules = result.rules.filter((r) => r.mode === 'include');

      expect(includeRules.length).toBe(1);
      expect(includeRules[0].pattern).toContain('page=1');
      expect(includeRules[0].pattern).toContain('sort=asc');
      expect(includeRules[0].pattern).toContain('|');
    });

    it('クエリパラメータ AND で複数 Include ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: {
          logic: 'AND',
          params: [
            { id: '1', key: 'page', keyCondition: 'exact', value: '1', valueCondition: 'exact' },
            { id: '2', key: 'sort', keyCondition: 'exact', value: 'asc', valueCondition: 'exact' },
          ],
        },
      };

      const result = buildUrlRegexRules(config);
      const includeRules = result.rules.filter((r) => r.mode === 'include');

      expect(includeRules.length).toBe(2);
      expect(includeRules[0].pattern).toContain('page=1');
      expect(includeRules[1].pattern).toContain('sort=asc');
    });

    it('negate パラメータで Exclude ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: {
          logic: 'AND',
          params: [
            { id: '1', key: 'debug', keyCondition: 'exact', value: '', valueCondition: 'any', negate: true },
          ],
        },
      };

      const result = buildUrlRegexRules(config);
      const excludeRules = result.rules.filter((r) => r.mode === 'exclude');

      expect(excludeRules.length).toBe(1);
      expect(excludeRules[0].pattern).toContain('debug');
      expect(excludeRules[0].mode).toBe('exclude');
    });

    it('値グループ OR で結合される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: {
          logic: 'AND',
          params: [
            {
              id: '1',
              key: 'type',
              keyCondition: 'exact',
              value: 'admin',
              valueCondition: 'prefix',
              valueGroups: [
                {
                  id: 'g1',
                  logic: 'OR',
                  conditions: [{ value: 'user', condition: 'exact' }],
                },
              ],
            },
          ],
        },
      };

      const result = buildUrlRegexRules(config);
      const includeRules = result.rules.filter((r) => r.mode === 'include');

      expect(includeRules.length).toBe(1);
      expect(includeRules[0].pattern).toContain('admin');
      expect(includeRules[0].pattern).toContain('user');
      expect(includeRules[0].pattern).toContain('|');
    });

    it('値グループ AND で追加の Include ルールが生成される', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: {
          logic: 'AND',
          params: [
            {
              id: '1',
              key: 'status',
              keyCondition: 'exact',
              value: 'admin',
              valueCondition: 'prefix',
              valueGroups: [
                {
                  id: 'g1',
                  logic: 'AND',
                  conditions: [{ value: '_active', condition: 'suffix' }],
                },
              ],
            },
          ],
        },
      };

      const result = buildUrlRegexRules(config);
      const includeRules = result.rules.filter((r) => r.mode === 'include');

      // メインの値条件 + AND グループ = 2つの Include ルール
      expect(includeRules.length).toBe(2);
      expect(includeRules[0].pattern).toContain('admin');
      expect(includeRules[1].pattern).toContain('_active');
    });
  });

  describe('Scenario: RE2 互換性（先読みなし）', () => {
    it('生成されたパターンに先読み構文が含まれない', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'notContains', value: 'admin' },
        fragment: { condition: 'none', value: '' },
        query: {
          logic: 'AND',
          params: [
            { id: '1', key: 'page', keyCondition: 'exact', value: '1', valueCondition: 'exact' },
            { id: '2', key: 'debug', keyCondition: 'exact', value: '', valueCondition: 'any', negate: true },
          ],
        },
      };

      const result = buildUrlRegexRules(config);

      for (const rule of result.rules) {
        expect(rule.pattern).not.toMatch(/\(\?[=!]/);
      }
    });
  });

  describe('Scenario: 完全な URL 正規表現の生成', () => {
    it('基本的な設定で正規表現を生成する', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: { logic: 'AND', params: [] },
      };

      const pattern = buildUrlRegex(config);
      const regex = new RegExp(pattern);

      expect(regex.test('https://example.com')).toBe(true);
      expect(regex.test('https://example.com/path')).toBe(true);
      expect(regex.test('https://example.com/path?query=1')).toBe(true);
      expect(regex.test('https://example.com/path#section')).toBe(true);
      expect(regex.test('https://other.com')).toBe(false);
    });

    it('パスとフラグメントの条件を含む正規表現を生成する', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'startsWith' },
        path: { condition: 'prefix', value: '/api' },
        fragment: { condition: 'any', value: '' },
        query: { logic: 'AND', params: [] },
      };

      const pattern = buildUrlRegex(config);
      const regex = new RegExp(pattern);

      expect(regex.test('https://example.com/api/users')).toBe(true);
      expect(regex.test('https://example.com/api')).toBe(true);
      expect(regex.test('https://example.com/other')).toBe(false);
    });

    it('完全一致の場合はパスやクエリを追加しない', () => {
      const config: URLRegexConfig = {
        baseUrl: { domain: 'example.com', matchType: 'exact' },
        path: { condition: 'any', value: '' },
        fragment: { condition: 'any', value: '' },
        query: { logic: 'AND', params: [] },
      };

      const pattern = buildUrlRegex(config);
      expect(pattern).toBe('^https://example\\.com$');
    });
  });

  describe('Scenario: デフォルト設定', () => {
    it('デフォルト設定を取得する', () => {
      const config = getDefaultConfig();

      expect(config.baseUrl.domain).toBe('');
      expect(config.baseUrl.matchType).toBe('startsWith');
      expect(config.path.condition).toBe('any');
      expect(config.fragment.condition).toBe('any');
      expect(config.query.logic).toBe('AND');
      expect(config.query.params).toHaveLength(0);
    });
  });
});
