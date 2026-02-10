export type UnsupportedSyntaxType =
  | 'BACKREFERENCE'
  | 'LOOKAHEAD'
  | 'LOOKBEHIND'
  | 'POSSESSIVE_QUANTIFIER'
  | 'ATOMIC_GROUP'
  | 'CONDITIONAL';

export interface UnsupportedSyntax {
  type: UnsupportedSyntaxType;
  start: number;
  end: number;
  matched: string;
  message: string;
  hint: string;
}

export interface PatternWarning {
  type: 'INFO' | 'WARNING';
  message: string;
}

export interface PatternAnalysisResult {
  isValid: boolean;
  unsupportedSyntax: UnsupportedSyntax[];
  warnings: PatternWarning[];
}

export interface PatternAnalyzerService {
  analyze(pattern: string): PatternAnalysisResult;
}

export interface RE2Flags {
  caseInsensitive?: boolean;
  multiline?: boolean;
  dotAll?: boolean;
}

export interface MatchDetail {
  start: number;
  end: number;
  value: string;
}

export interface CaptureGroup {
  name: string | null;
  index: number;
  value: string;
}

export interface UrlMatchResult {
  url: string;
  lineNumber: number;
  matches: boolean;
  fullMatch: MatchDetail | null;
  partialMatches: MatchDetail[];
  groups: CaptureGroup[];
}

export interface ResultSummary {
  total: number;
  matched: number;
  unmatched: number;
}

export type ValidationError =
  | { type: 'COMPILE_ERROR'; message: string; position?: number }
  | { type: 'EMPTY_PATTERN'; message: string }
  | { type: 'EMPTY_URLS'; message: string };

export interface ValidationResult {
  success: boolean;
  pattern: string;
  results: UrlMatchResult[];
  summary: ResultSummary;
  error?: ValidationError;
}

export interface RE2EngineService {
  compile(pattern: string, flags?: RE2Flags): void;
  validate(pattern: string, urls: string[], flags?: RE2Flags): ValidationResult;
}

export interface SamplePattern {
  name: string;
  pattern: string;
  description: string;
}

// URL Regex Builder Types

export type MatchCondition =
  | 'exact'       // 完全一致
  | 'prefix'      // 前方一致
  | 'suffix'      // 後方一致
  | 'contains'    // 含む
  | 'notContains' // 含まない
  | 'any'         // 任意
  | 'none';       // なし（フラグメント/クエリ用）

export interface BaseUrlConfig {
  domain: string;
  matchType: 'startsWith' | 'exact';
}

export interface PathConfig {
  condition: MatchCondition;
  value: string;
}

export interface FragmentConfig {
  condition: MatchCondition;
  value: string;
}

export interface QueryValueConfig {
  value: string;
  condition: Exclude<MatchCondition, 'notContains' | 'none'>;
}

// 値条件グループ（グループ内は OR）
export interface ValueConditionGroup {
  id: string;
  logic: 'AND' | 'OR'; // 前のグループ/メイン値との論理演算子
  conditions: QueryValueConfig[]; // OR で結合される条件
}

export interface QueryParamConfig {
  id: string;
  keyCondition: Exclude<MatchCondition, 'notContains' | 'any' | 'none'>;
  key: string;
  valueCondition: Exclude<MatchCondition, 'notContains' | 'none'>;
  value: string;
  valueGroups?: ValueConditionGroup[]; // 追加の値グループ（グループ間は AND）
  negate?: boolean; // true の場合、このパラメータが存在しないことを確認
}

export interface QueryConfig {
  logic: 'AND' | 'OR';
  params: QueryParamConfig[];
}

export interface URLRegexConfig {
  baseUrl: BaseUrlConfig;
  path: PathConfig;
  fragment: FragmentConfig;
  query: QueryConfig;
}

// 正規表現ルール（Include/Exclude モード付き）
export interface RegexRule {
  pattern: string;
  mode: 'include' | 'exclude';
  description: string;
}

// ビルダーの出力結果
export interface URLRegexResult {
  rules: RegexRule[];
}
