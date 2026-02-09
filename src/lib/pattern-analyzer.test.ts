import { describe, it, expect } from 'vitest';
import { PatternAnalyzer } from './pattern-analyzer';

describe('Feature: RE2 非対応構文の検出', () => {
  const analyzer = new PatternAnalyzer();

  describe('Scenario: 後方参照を検出する', () => {
    it('Given: パターン (\\w+)\\1 が入力されている When: パターンを解析する Then: 後方参照 \\1 が非対応構文として検出される', () => {
      // Given
      const pattern = '(\\w+)\\1';

      // When
      const result = analyzer.analyze(pattern);

      // Then
      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax).toHaveLength(1);
      expect(result.unsupportedSyntax[0].type).toBe('BACKREFERENCE');
      expect(result.unsupportedSyntax[0].matched).toBe('\\1');
    });

    it('And: 検出位置が正しく特定される', () => {
      const pattern = '(\\w+)\\1';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].start).toBe(5);
      expect(result.unsupportedSyntax[0].end).toBe(7);
    });

    it('And: 「RE2 は後方参照をサポートしていません」というメッセージが表示される', () => {
      const pattern = '(\\w+)\\1';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].message).toContain('後方参照');
      expect(result.unsupportedSyntax[0].message).toContain('サポートしていません');
    });

    it('複数の後方参照を検出する', () => {
      const pattern = '(\\w+)(\\d+)\\1\\2';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax).toHaveLength(2);
      expect(result.unsupportedSyntax[0].matched).toBe('\\1');
      expect(result.unsupportedSyntax[1].matched).toBe('\\2');
    });
  });

  describe('Scenario: 先読みアサーションを検出する', () => {
    it('Given: パターン foo(?=bar) が入力されている When: パターンを解析する Then: 先読み (?=bar) が非対応構文として検出される', () => {
      const pattern = 'foo(?=bar)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax).toHaveLength(1);
      expect(result.unsupportedSyntax[0].type).toBe('LOOKAHEAD');
      expect(result.unsupportedSyntax[0].start).toBe(3);
    });

    it('否定先読み (?!...) を検出する', () => {
      const pattern = 'foo(?!bar)';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].type).toBe('LOOKAHEAD');
    });
  });

  describe('Scenario: 後読みアサーションを検出する', () => {
    it('肯定後読み (?<=...) を検出する', () => {
      const pattern = '(?<=foo)bar';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax[0].type).toBe('LOOKBEHIND');
    });

    it('否定後読み (?<!...) を検出する', () => {
      const pattern = '(?<!foo)bar';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].type).toBe('LOOKBEHIND');
    });
  });

  describe('Scenario: 所有量指定子を検出する', () => {
    it('?+ を検出する', () => {
      const pattern = 'a?+b';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax[0].type).toBe('POSSESSIVE_QUANTIFIER');
      expect(result.unsupportedSyntax[0].matched).toBe('?+');
    });

    it('*+ を検出する', () => {
      const pattern = 'a*+b';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].type).toBe('POSSESSIVE_QUANTIFIER');
      expect(result.unsupportedSyntax[0].matched).toBe('*+');
    });

    it('++ を検出する', () => {
      const pattern = 'a++b';
      const result = analyzer.analyze(pattern);

      expect(result.unsupportedSyntax[0].type).toBe('POSSESSIVE_QUANTIFIER');
      expect(result.unsupportedSyntax[0].matched).toBe('++');
    });
  });

  describe('Scenario: アトミックグループを検出する', () => {
    it('(?>...) を検出する', () => {
      const pattern = '(?>abc)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax[0].type).toBe('ATOMIC_GROUP');
    });
  });

  describe('Scenario: 条件分岐を検出する', () => {
    it('(?(condition)then|else) を検出する', () => {
      const pattern = '(?(1)then|else)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax[0].type).toBe('CONDITIONAL');
    });
  });

  describe('Scenario: RE2 対応パターンでは警告なし', () => {
    it('シンプルなパターンは警告なし', () => {
      const pattern = '^https?://[\\w.-]+$';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });

    it('キャプチャグループは警告なし', () => {
      const pattern = '(\\w+)@(\\w+)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });

    it('名前付きグループは警告なし', () => {
      const pattern = '(?P<name>\\w+)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });

    it('非キャプチャグループは警告なし', () => {
      const pattern = '(?:abc)+';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });

    it('空のパターンは警告なし', () => {
      const pattern = '';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });
  });

  describe('複合パターンのテスト', () => {
    it('複数の非対応構文を同時に検出する', () => {
      const pattern = '(\\w+)\\1(?=bar)';
      const result = analyzer.analyze(pattern);

      expect(result.isValid).toBe(false);
      expect(result.unsupportedSyntax).toHaveLength(2);

      const types = result.unsupportedSyntax.map((s) => s.type);
      expect(types).toContain('BACKREFERENCE');
      expect(types).toContain('LOOKAHEAD');
    });
  });
});
