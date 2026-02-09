import { describe, it, expect } from 'vitest';
import { SAMPLE_PATTERNS } from './sample-patterns';
import { RE2Engine } from './re2-engine';
import { PatternAnalyzer } from './pattern-analyzer';

describe('Feature: サンプルパターン', () => {
  const engine = new RE2Engine();
  const analyzer = new PatternAnalyzer();

  describe('Scenario: すべてのサンプルパターンが RE2 互換である', () => {
    it.each(SAMPLE_PATTERNS)('$name は RE2 でコンパイル可能である', (sample) => {
      expect(() => engine.compile(sample.pattern)).not.toThrow();
    });

    it.each(SAMPLE_PATTERNS)('$name は RE2 非対応構文を含まない', (sample) => {
      const result = analyzer.analyze(sample.pattern);
      expect(result.isValid).toBe(true);
      expect(result.unsupportedSyntax).toHaveLength(0);
    });
  });

  describe('Scenario: HTTP/HTTPS URL パターンのテスト', () => {
    const httpPattern = SAMPLE_PATTERNS.find((p) => p.name === 'HTTP/HTTPS URL')!;

    it('https://example.com にマッチする', () => {
      const result = engine.validate(httpPattern.pattern, ['https://example.com']);
      expect(result.results[0].matches).toBe(true);
    });

    it('http://example.com/path にマッチする', () => {
      const result = engine.validate(httpPattern.pattern, ['http://example.com/path']);
      expect(result.results[0].matches).toBe(true);
    });

    it('ftp://example.com にはマッチしない', () => {
      const result = engine.validate(httpPattern.pattern, ['ftp://example.com']);
      expect(result.results[0].matches).toBe(false);
    });
  });

  describe('Scenario: Domain Capture パターンのテスト', () => {
    const domainPattern = SAMPLE_PATTERNS.find((p) => p.name === 'Domain Capture')!;

    it('ドメイン名をキャプチャする', () => {
      const result = engine.validate(domainPattern.pattern, ['https://example.com/path']);
      expect(result.results[0].groups).toHaveLength(1);
      expect(result.results[0].groups[0].name).toBe('domain');
      expect(result.results[0].groups[0].value).toBe('example.com');
    });
  });
});
