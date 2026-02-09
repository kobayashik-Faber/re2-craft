import { describe, it, expect } from 'vitest';
import {
  escapeRegex,
  buildBaseUrlPattern,
  buildPathPattern,
  buildFragmentPattern,
  buildQueryPattern,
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

    it('値なしの場合は / プレフィックスを追加する', () => {
      const pattern = buildPathPattern({ condition: 'exact', value: 'path' });
      expect(pattern).toBe('/path');
    });
  });

  describe('Scenario: フラグメントパターンの生成', () => {
    it('none 条件でフラグメントがないことを確認するパターンを生成する', () => {
      const pattern = buildFragmentPattern({ condition: 'none', value: '' });
      expect(pattern).toBe('(?!#)');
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

  describe('Scenario: クエリパラメータパターンの生成', () => {
    it('パラメータがない場合は任意のクエリにマッチするパターンを生成する', () => {
      const pattern = buildQueryPattern({ logic: 'AND', params: [] });
      expect(pattern).toBe('(?:\\?[^#]*)?');
    });

    it('OR 条件で複数パラメータのいずれかにマッチするパターンを生成する', () => {
      const pattern = buildQueryPattern({
        logic: 'OR',
        params: [
          { id: '1', key: 'page', keyCondition: 'exact', value: '1', valueCondition: 'exact' },
          { id: '2', key: 'sort', keyCondition: 'exact', value: 'asc', valueCondition: 'exact' },
        ],
      });

      expect(pattern).toContain('page=1');
      expect(pattern).toContain('sort=asc');
      expect(pattern).toContain('|');
    });

    it('値が any 条件の場合、任意の値にマッチする', () => {
      const pattern = buildQueryPattern({
        logic: 'OR',
        params: [
          { id: '1', key: 'id', keyCondition: 'exact', value: '', valueCondition: 'any' },
        ],
      });

      expect(pattern).toContain('[^&#]*');
    });

    it('negate が true の場合、否定パターンを生成する', () => {
      const pattern = buildQueryPattern({
        logic: 'AND',
        params: [
          { id: '1', key: 'debug', keyCondition: 'exact', value: '', valueCondition: 'any', negate: true },
        ],
      });

      expect(pattern).toContain('(?!');
    });

    it('肯定と否定のパラメータを組み合わせることができる', () => {
      const pattern = buildQueryPattern({
        logic: 'AND',
        params: [
          { id: '1', key: 'page', keyCondition: 'exact', value: '1', valueCondition: 'exact', negate: false },
          { id: '2', key: 'debug', keyCondition: 'exact', value: '', valueCondition: 'any', negate: true },
        ],
      });

      expect(pattern).toContain('page=1');
      expect(pattern).toContain('(?!');
    });

    it('値グループで AND 条件を設定できる', () => {
      const pattern = buildQueryPattern({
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
                conditions: [
                  { value: '_active', condition: 'suffix' },
                ],
              },
            ],
          },
        ],
      });

      // AND 条件: admin で始まり、かつ _active で終わる
      expect(pattern).toContain('(?=admin[^&#]*)'); // prefix の先読み
      expect(pattern).toContain('_active'); // suffix
    });

    it('グループ内で OR 条件を設定できる', () => {
      const pattern = buildQueryPattern({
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
                logic: 'AND',
                conditions: [
                  { value: '_v1', condition: 'suffix' },
                  { value: '_v2', condition: 'suffix' },
                ],
              },
            ],
          },
        ],
      });

      // admin で始まり、かつ (_v1 で終わる OR _v2 で終わる)
      expect(pattern).toContain('admin');
      expect(pattern).toContain('_v1');
      expect(pattern).toContain('_v2');
      expect(pattern).toContain('|'); // OR
    });

    it('複数の AND グループを組み合わせることができる', () => {
      const pattern = buildQueryPattern({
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
                logic: 'AND',
                conditions: [
                  { value: '_v1', condition: 'suffix' },
                  { value: '_v2', condition: 'suffix' },
                ],
              },
              {
                id: 'g2',
                logic: 'AND',
                conditions: [
                  { value: 'prod', condition: 'contains' },
                ],
              },
            ],
          },
        ],
      });

      // admin で始まり AND (_v1 OR _v2 で終わる) AND prod を含む
      expect(pattern).toContain('admin');
      expect(pattern).toContain('_v1');
      expect(pattern).toContain('_v2');
      expect(pattern).toContain('prod');
    });

    it('グループ間で OR 条件を設定できる', () => {
      const pattern = buildQueryPattern({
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
                conditions: [
                  { value: 'user', condition: 'exact' },
                ],
              },
            ],
          },
        ],
      });

      // admin で始まる OR user と完全一致
      expect(pattern).toContain('admin');
      expect(pattern).toContain('user');
      expect(pattern).toContain('|'); // OR between groups
    });

    it('AND と OR グループを混合できる', () => {
      const pattern = buildQueryPattern({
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
                logic: 'AND',
                conditions: [
                  { value: 'prod', condition: 'contains' },
                ],
              },
              {
                id: 'g2',
                logic: 'OR',
                conditions: [
                  { value: 'guest', condition: 'exact' },
                ],
              },
            ],
          },
        ],
      });

      // (admin で始まり AND prod を含む) OR guest と完全一致
      expect(pattern).toContain('admin');
      expect(pattern).toContain('prod');
      expect(pattern).toContain('guest');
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
        fragment: { condition: 'none', value: '' },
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
