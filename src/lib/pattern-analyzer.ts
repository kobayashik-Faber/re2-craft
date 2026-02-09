import type {
  PatternAnalysisResult,
  PatternAnalyzerService,
  UnsupportedSyntax,
  UnsupportedSyntaxType,
} from './types';

interface UnsupportedPatternRule {
  type: UnsupportedSyntaxType;
  pattern: RegExp;
  message: string;
  hint: string;
}

const UNSUPPORTED_PATTERNS: UnsupportedPatternRule[] = [
  {
    type: 'BACKREFERENCE',
    pattern: /\\([1-9]\d*)/g,
    message: 'RE2 は後方参照をサポートしていません',
    hint: 'キャプチャグループを使用し、プログラム側で処理してください',
  },
  {
    type: 'LOOKAHEAD',
    pattern: /\(\?[=!][^)]*\)?/g,
    message: 'RE2 は先読みアサーションをサポートしていません',
    hint: 'パターンを分割して複数回マッチングしてください',
  },
  {
    type: 'LOOKBEHIND',
    pattern: /\(\?<[=!][^)]*\)?/g,
    message: 'RE2 は後読みアサーションをサポートしていません',
    hint: 'パターンを分割して複数回マッチングしてください',
  },
  {
    type: 'POSSESSIVE_QUANTIFIER',
    pattern: /[?*+]\+/g,
    message: 'RE2 は所有量指定子をサポートしていません',
    hint: '通常の量指定子 (?, *, +) を使用してください',
  },
  {
    type: 'ATOMIC_GROUP',
    pattern: /\(\?>/g,
    message: 'RE2 はアトミックグループをサポートしていません',
    hint: '非キャプチャグループ (?:...) を使用してください',
  },
  {
    type: 'CONDITIONAL',
    pattern: /\(\?\(/g,
    message: 'RE2 は条件分岐をサポートしていません',
    hint: 'パターンを分割するか、代替構文を使用してください',
  },
];

export class PatternAnalyzer implements PatternAnalyzerService {
  analyze(pattern: string): PatternAnalysisResult {
    const unsupportedSyntax: UnsupportedSyntax[] = [];

    for (const rule of UNSUPPORTED_PATTERNS) {
      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match: RegExpExecArray | null;

      while ((match = regex.exec(pattern)) !== null) {
        unsupportedSyntax.push({
          type: rule.type,
          start: match.index,
          end: match.index + match[0].length,
          matched: match[0],
          message: rule.message,
          hint: rule.hint,
        });
      }
    }

    unsupportedSyntax.sort((a, b) => a.start - b.start);

    return {
      isValid: unsupportedSyntax.length === 0,
      unsupportedSyntax,
      warnings: [],
    };
  }
}
