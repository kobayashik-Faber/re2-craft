import { describe, it, expect } from 'vitest';
import { filterResults } from './result-renderer';
import type { UrlMatchResult } from './types';

describe('Feature: 結果フィルタリング', () => {
  const mockResults: UrlMatchResult[] = [
    {
      url: 'https://example.com',
      lineNumber: 1,
      matches: true,
      fullMatch: { start: 0, end: 19, value: 'https://example.com' },
      partialMatches: [],
      groups: [],
    },
    {
      url: 'http://test.com',
      lineNumber: 2,
      matches: true,
      fullMatch: { start: 0, end: 15, value: 'http://test.com' },
      partialMatches: [],
      groups: [],
    },
    {
      url: 'ftp://other.com',
      lineNumber: 3,
      matches: false,
      fullMatch: null,
      partialMatches: [],
      groups: [],
    },
  ];

  describe('Scenario: すべての結果を表示する', () => {
    it('filter が all の場合、すべての結果を返す', () => {
      const filtered = filterResults(mockResults, 'all');

      expect(filtered).toHaveLength(3);
    });
  });

  describe('Scenario: 一致のみを表示する', () => {
    it('filter が matched の場合、一致した結果のみを返す', () => {
      const filtered = filterResults(mockResults, 'matched');

      expect(filtered).toHaveLength(2);
      expect(filtered.every((r) => r.matches)).toBe(true);
    });
  });

  describe('Scenario: 不一致のみを表示する', () => {
    it('filter が unmatched の場合、不一致の結果のみを返す', () => {
      const filtered = filterResults(mockResults, 'unmatched');

      expect(filtered).toHaveLength(1);
      expect(filtered.every((r) => !r.matches)).toBe(true);
    });
  });

  describe('Scenario: 空の結果をフィルタリングする', () => {
    it('結果が空の場合、空配列を返す', () => {
      const filtered = filterResults([], 'all');

      expect(filtered).toHaveLength(0);
    });

    it('一致結果がない場合、matched フィルターは空配列を返す', () => {
      const unmatchedOnly: UrlMatchResult[] = [
        {
          url: 'ftp://test.com',
          lineNumber: 1,
          matches: false,
          fullMatch: null,
          partialMatches: [],
          groups: [],
        },
      ];

      const filtered = filterResults(unmatchedOnly, 'matched');

      expect(filtered).toHaveLength(0);
    });
  });
});
