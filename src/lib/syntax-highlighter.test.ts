import { describe, it, expect } from 'vitest';
import { createHighlightSegments, renderHighlightHTML } from './syntax-highlighter';
import type { UnsupportedSyntax } from './types';

describe('Feature: 非対応構文のハイライト表示', () => {
  describe('Scenario: ハイライトセグメントを作成する', () => {
    it('非対応構文がない場合、パターン全体を1セグメントとして返す', () => {
      const pattern = '^https://example\\.com$';
      const segments = createHighlightSegments(pattern, []);

      expect(segments).toHaveLength(1);
      expect(segments[0].text).toBe(pattern);
      expect(segments[0].isError).toBe(false);
    });

    it('非対応構文がある場合、エラー部分を分離してセグメントを作成する', () => {
      const pattern = 'foo(?=bar)baz';
      const unsupported: UnsupportedSyntax[] = [
        {
          type: 'LOOKAHEAD',
          start: 3,
          end: 10,
          matched: '(?=bar)',
          message: 'RE2 は先読みアサーションをサポートしていません',
          hint: 'パターンを分割してください',
        },
      ];

      const segments = createHighlightSegments(pattern, unsupported);

      expect(segments).toHaveLength(3);
      expect(segments[0]).toEqual({ text: 'foo', isError: false });
      expect(segments[1].text).toBe('(?=bar)');
      expect(segments[1].isError).toBe(true);
      expect(segments[1].syntax).toBeDefined();
      expect(segments[2]).toEqual({ text: 'baz', isError: false });
    });

    it('複数の非対応構文がある場合、すべてを分離する', () => {
      const pattern = '(\\w+)\\1(?=bar)';
      const unsupported: UnsupportedSyntax[] = [
        {
          type: 'BACKREFERENCE',
          start: 5,
          end: 7,
          matched: '\\1',
          message: 'RE2 は後方参照をサポートしていません',
          hint: 'キャプチャグループを使用してください',
        },
        {
          type: 'LOOKAHEAD',
          start: 7,
          end: 14,
          matched: '(?=bar)',
          message: 'RE2 は先読みアサーションをサポートしていません',
          hint: 'パターンを分割してください',
        },
      ];

      const segments = createHighlightSegments(pattern, unsupported);

      expect(segments).toHaveLength(3);
      expect(segments[0]).toEqual({ text: '(\\w+)', isError: false });
      expect(segments[1].isError).toBe(true);
      expect(segments[1].text).toBe('\\1');
      expect(segments[2].isError).toBe(true);
      expect(segments[2].text).toBe('(?=bar)');
    });

    it('パターンの先頭に非対応構文がある場合も正しく処理する', () => {
      const pattern = '(?=foo)bar';
      const unsupported: UnsupportedSyntax[] = [
        {
          type: 'LOOKAHEAD',
          start: 0,
          end: 7,
          matched: '(?=foo)',
          message: 'RE2 は先読みアサーションをサポートしていません',
          hint: 'パターンを分割してください',
        },
      ];

      const segments = createHighlightSegments(pattern, unsupported);

      expect(segments).toHaveLength(2);
      expect(segments[0].isError).toBe(true);
      expect(segments[0].text).toBe('(?=foo)');
      expect(segments[1]).toEqual({ text: 'bar', isError: false });
    });
  });

  describe('Scenario: HTML としてレンダリングする', () => {
    it('エラーセグメントを span.syntax-error でラップする', () => {
      const pattern = 'foo(?=bar)';
      const unsupported: UnsupportedSyntax[] = [
        {
          type: 'LOOKAHEAD',
          start: 3,
          end: 10,
          matched: '(?=bar)',
          message: 'RE2 は先読みアサーションをサポートしていません',
          hint: 'パターンを分割してください',
        },
      ];

      const segments = createHighlightSegments(pattern, unsupported);
      const html = renderHighlightHTML(segments);

      expect(html).toContain('foo');
      expect(html).toContain('<span class="syntax-error"');
      expect(html).toContain('(?=bar)');
      expect(html).toContain('</span>');
    });

    it('特殊文字をエスケープする', () => {
      const pattern = '<script>';
      const segments = createHighlightSegments(pattern, []);
      const html = renderHighlightHTML(segments);

      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;');
    });
  });
});
