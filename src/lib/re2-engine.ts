import { RE2JS } from 're2js';
import type {
  CaptureGroup,
  MatchDetail,
  RE2EngineService,
  RE2Flags,
  RegexRule,
  UrlMatchResult,
  URLRegexResult,
  ValidationResult,
} from './types';

export class RE2Engine implements RE2EngineService {
  compile(pattern: string, flags?: RE2Flags): RE2JS {
    const flagInt = this.buildFlagInt(flags);
    return RE2JS.compile(pattern, flagInt);
  }

  validate(pattern: string, urls: string[], flags?: RE2Flags): ValidationResult {
    if (!pattern) {
      return {
        success: false,
        pattern,
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'EMPTY_PATTERN', message: '正規表現パターンを入力してください' },
      };
    }

    const validUrls = this.filterValidUrls(urls);

    if (validUrls.length === 0) {
      return {
        success: false,
        pattern,
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'EMPTY_URLS', message: '検証する URL を入力してください' },
      };
    }

    let re2Pattern: RE2JS;
    try {
      re2Pattern = this.compile(pattern, flags);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      return {
        success: false,
        pattern,
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'COMPILE_ERROR', message: errorMessage },
      };
    }

    const results: UrlMatchResult[] = [];
    let matched = 0;
    let unmatched = 0;

    for (const { url, lineNumber } of validUrls) {
      const matchResult = this.matchUrl(re2Pattern, url, lineNumber);
      results.push(matchResult);

      if (matchResult.matches) {
        matched++;
      } else {
        unmatched++;
      }
    }

    return {
      success: true,
      pattern,
      results,
      summary: {
        total: validUrls.length,
        matched,
        unmatched,
      },
    };
  }

  private buildFlagInt(flags?: RE2Flags): number {
    let flagInt = 0;
    if (flags?.caseInsensitive) flagInt |= RE2JS.CASE_INSENSITIVE;
    if (flags?.multiline) flagInt |= RE2JS.MULTILINE;
    if (flags?.dotAll) flagInt |= RE2JS.DOTALL;
    return flagInt;
  }

  private filterValidUrls(urls: string[]): Array<{ url: string; lineNumber: number }> {
    return urls
      .map((url, index) => ({ url: url.trim(), lineNumber: index + 1 }))
      .filter(({ url }) => url.length > 0);
  }

  private matchUrl(re2Pattern: RE2JS, url: string, lineNumber: number): UrlMatchResult {
    const matcher = re2Pattern.matcher(url);
    const matches = matcher.find();

    if (!matches) {
      return {
        url,
        lineNumber,
        matches: false,
        fullMatch: null,
        partialMatches: [],
        groups: [],
      };
    }

    const fullMatch: MatchDetail = {
      start: matcher.start(),
      end: matcher.end(),
      value: matcher.group() ?? '',
    };

    const groups: CaptureGroup[] = [];
    const groupCount = matcher.groupCount();

    for (let i = 1; i <= groupCount; i++) {
      const groupValue = matcher.group(i);
      if (groupValue !== null) {
        const groupName = this.getGroupName(re2Pattern, i);
        groups.push({
          name: groupName,
          index: i,
          value: groupValue,
        });
      }
    }

    return {
      url,
      lineNumber,
      matches: true,
      fullMatch,
      partialMatches: [],
      groups,
    };
  }

  private getGroupName(re2Pattern: RE2JS, index: number): string | null {
    const namedGroups = re2Pattern.namedGroups();
    for (const [name, groupIndex] of Object.entries(namedGroups)) {
      if (groupIndex === index) {
        return name;
      }
    }
    return null;
  }

  /**
   * Include/Exclude ルールで URL を検証
   * - すべての Include パターンにマッチ AND
   * - すべての Exclude パターンにマッチしない
   * → 一致
   */
  validateWithRules(
    regexResult: URLRegexResult,
    urls: string[],
    flags?: RE2Flags
  ): ValidationResult {
    const includeRules = regexResult.rules.filter((r) => r.mode === 'include');
    const excludeRules = regexResult.rules.filter((r) => r.mode === 'exclude');

    if (includeRules.length === 0) {
      return {
        success: false,
        pattern: '',
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'EMPTY_PATTERN', message: 'Include ルールがありません' },
      };
    }

    const validUrls = this.filterValidUrls(urls);

    if (validUrls.length === 0) {
      return {
        success: false,
        pattern: includeRules[0]?.pattern ?? '',
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'EMPTY_URLS', message: '検証する URL を入力してください' },
      };
    }

    // Compile all patterns
    const compiledIncludes: RE2JS[] = [];
    const compiledExcludes: RE2JS[] = [];

    try {
      for (const rule of includeRules) {
        compiledIncludes.push(this.compile(rule.pattern, flags));
      }
      for (const rule of excludeRules) {
        compiledExcludes.push(this.compile(rule.pattern, flags));
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      return {
        success: false,
        pattern: includeRules[0]?.pattern ?? '',
        results: [],
        summary: { total: 0, matched: 0, unmatched: 0 },
        error: { type: 'COMPILE_ERROR', message: errorMessage },
      };
    }

    const results: UrlMatchResult[] = [];
    let matched = 0;
    let unmatched = 0;

    for (const { url, lineNumber } of validUrls) {
      const matchResult = this.matchUrlWithRules(
        url,
        lineNumber,
        compiledIncludes,
        compiledExcludes
      );
      results.push(matchResult);

      if (matchResult.matches) {
        matched++;
      } else {
        unmatched++;
      }
    }

    // パターン表示用に Include ルールを結合
    const patternDisplay = includeRules.map((r) => r.pattern).join(' & ');

    return {
      success: true,
      pattern: patternDisplay,
      results,
      summary: {
        total: validUrls.length,
        matched,
        unmatched,
      },
    };
  }

  private matchUrlWithRules(
    url: string,
    lineNumber: number,
    includePatterns: RE2JS[],
    excludePatterns: RE2JS[]
  ): UrlMatchResult {
    // すべての Include パターンにマッチする必要がある
    let allIncludesMatch = true;
    let firstIncludeMatch: { start: number; end: number; value: string } | null = null;

    for (const pattern of includePatterns) {
      const matcher = pattern.matcher(url);
      if (!matcher.find()) {
        allIncludesMatch = false;
        break;
      }
      if (!firstIncludeMatch) {
        firstIncludeMatch = {
          start: matcher.start(),
          end: matcher.end(),
          value: matcher.group() ?? '',
        };
      }
    }

    if (!allIncludesMatch) {
      return {
        url,
        lineNumber,
        matches: false,
        fullMatch: null,
        partialMatches: [],
        groups: [],
      };
    }

    // どの Exclude パターンにもマッチしてはいけない
    for (const pattern of excludePatterns) {
      const matcher = pattern.matcher(url);
      if (matcher.find()) {
        // Exclude にマッチした → 不一致
        return {
          url,
          lineNumber,
          matches: false,
          fullMatch: null,
          partialMatches: [],
          groups: [],
        };
      }
    }

    // すべての Include にマッチ && どの Exclude にもマッチしない → 一致
    return {
      url,
      lineNumber,
      matches: true,
      fullMatch: firstIncludeMatch,
      partialMatches: [],
      groups: [],
    };
  }
}
