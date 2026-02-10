import type {
  URLRegexConfig,
  BaseUrlConfig,
  PathConfig,
  FragmentConfig,
  QueryConfig,
  QueryParamConfig,
  QueryValueConfig,
  ValueConditionGroup,
  MatchCondition,
  RegexRule,
  URLRegexResult,
} from './types';

/**
 * 正規表現の特殊文字をエスケープする
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * ベース URL パターンを生成
 */
export function buildBaseUrlPattern(config: BaseUrlConfig): string {
  if (!config.domain) {
    return '^https://';
  }

  const escapedDomain = escapeRegex(config.domain);

  if (config.matchType === 'exact') {
    return `^https://${escapedDomain}$`;
  }

  // startsWith
  return `^https://${escapedDomain}`;
}

/**
 * パスパターンを生成（Include 用、notContains 以外）
 */
export function buildPathPattern(config: PathConfig): string {
  if (config.condition === 'any' || config.condition === 'notContains') {
    return '(?:/[^?#]*)?';
  }

  if (!config.value) {
    return '(?:/[^?#]*)?';
  }

  const escapedValue = escapeRegex(config.value);
  const normalizedValue = config.value.startsWith('/') ? escapedValue : `/${escapedValue}`;

  switch (config.condition) {
    case 'exact':
      return normalizedValue;
    case 'prefix':
      return `${normalizedValue}[^?#]*`;
    case 'suffix':
      return `[^?#]*${escapedValue}`;
    case 'contains':
      return `[^?#]*${escapedValue}[^?#]*`;
    default:
      return '(?:/[^?#]*)?';
  }
}

/**
 * パス Exclude パターンを生成（notContains 用）
 */
function buildPathExcludePattern(baseUrl: string, value: string): string {
  const escapedValue = escapeRegex(value);
  // パスに特定の値を含む URL にマッチ
  return `${baseUrl}[^?#]*${escapedValue}[^?#]*`;
}

/**
 * フラグメントパターンを生成（Include 用、none/notContains 以外）
 */
export function buildFragmentPattern(config: FragmentConfig): string {
  switch (config.condition) {
    case 'none':
    case 'notContains':
      // Include パターンでは任意のフラグメントを許可（Exclude で制御）
      return '(?:#[^?]*)?';
    case 'any':
      return '(?:#[^?]*)?';
    case 'exact':
      if (!config.value) return '(?:#[^?]*)?';
      return `#${escapeRegex(config.value)}`;
    case 'prefix':
      if (!config.value) return '(?:#[^?]*)?';
      return `#${escapeRegex(config.value)}[^?]*`;
    case 'suffix':
      if (!config.value) return '(?:#[^?]*)?';
      return `#[^?]*${escapeRegex(config.value)}`;
    case 'contains':
      if (!config.value) return '(?:#[^?]*)?';
      return `#[^?]*${escapeRegex(config.value)}[^?]*`;
    default:
      return '(?:#[^?]*)?';
  }
}

/**
 * 単一の値パターンを生成
 */
function buildValuePattern(value: string, valueCondition: MatchCondition): string {
  const escapedValue = escapeRegex(value);

  switch (valueCondition) {
    case 'any':
      return '[^&#]*';
    case 'exact':
      return escapedValue;
    case 'prefix':
      return `${escapedValue}[^&#]*`;
    case 'suffix':
      return `[^&#]*${escapedValue}`;
    case 'contains':
      return `[^&#]*${escapedValue}[^&#]*`;
    default:
      return '[^&#]*';
  }
}

/**
 * グループ内の OR 条件パターンを生成
 */
function buildGroupOrPattern(conditions: QueryValueConfig[]): string {
  const validConditions = conditions.filter((v) => v.value !== '' || v.condition === 'any');
  if (validConditions.length === 0) {
    return '[^&#]*';
  }

  const patterns = validConditions.map((v) => buildValuePattern(v.value, v.condition));
  if (patterns.length === 1) {
    return patterns[0];
  }
  return `(?:${patterns.join('|')})`;
}

/**
 * キーパターンを生成
 */
function buildKeyPattern(key: string, keyCondition: MatchCondition): string {
  const escapedKey = escapeRegex(key);

  switch (keyCondition) {
    case 'exact':
      return escapedKey;
    case 'prefix':
      return `${escapedKey}[^=&]*`;
    case 'suffix':
      return `[^=&]*${escapedKey}`;
    case 'contains':
      return `[^=&]*${escapedKey}[^=&]*`;
    default:
      return escapedKey;
  }
}

/**
 * 単一のクエリパラメータパターンを生成（OR グループのみ、先読みなし）
 */
function buildSingleQueryParamPattern(param: QueryParamConfig): string {
  const keyPattern = buildKeyPattern(param.key, param.keyCondition);

  // メイン条件
  const mainCondition: QueryValueConfig = { value: param.value, condition: param.valueCondition };

  // すべての条件を OR で結合（AND グループは別の Include ルールに分離）
  const allOrConditions: QueryValueConfig[] = [mainCondition];

  if (param.valueGroups) {
    for (const group of param.valueGroups) {
      if (group.logic === 'OR') {
        allOrConditions.push(...group.conditions);
      }
      // AND グループは buildQueryRules で別ルールとして処理
    }
  }

  const valuePattern = buildGroupOrPattern(allOrConditions);
  return `[?&]${keyPattern}=${valuePattern}`;
}

/**
 * AND グループ用のパターンを生成
 */
function buildAndGroupPatterns(param: QueryParamConfig): RegexRule[] {
  const rules: RegexRule[] = [];

  if (!param.valueGroups) return rules;

  const keyPattern = buildKeyPattern(param.key, param.keyCondition);

  for (const group of param.valueGroups) {
    if (group.logic === 'AND') {
      const valuePattern = buildGroupOrPattern(group.conditions);
      rules.push({
        pattern: `[?&]${keyPattern}=${valuePattern}`,
        mode: 'include',
        description: `${param.key} の値が追加条件にマッチ`,
      });
    }
  }

  return rules;
}

/**
 * 否定パラメータ用の結合パターンを生成
 * メイン条件 + OR グループ + AND グループを結合して単一のパターンを生成
 */
function buildCombinedNegatePattern(param: QueryParamConfig): string {
  const keyPattern = buildKeyPattern(param.key, param.keyCondition);

  // メイン条件
  const mainCondition: QueryValueConfig = { value: param.value, condition: param.valueCondition };

  // OR グループの条件をメイン条件に統合（buildSingleQueryParamPattern と同じ処理）
  const allOrConditions: QueryValueConfig[] = [mainCondition];
  const andGroupConditions: QueryValueConfig[] = [];

  if (param.valueGroups) {
    for (const group of param.valueGroups) {
      if (group.logic === 'OR') {
        allOrConditions.push(...group.conditions);
      } else if (group.logic === 'AND') {
        andGroupConditions.push(...group.conditions);
      }
    }
  }

  // OR 統合後の値パターン
  const baseValuePattern = buildGroupOrPattern(allOrConditions);

  // AND グループがない場合は OR 統合パターンのみ
  if (andGroupConditions.length === 0) {
    return `[?&]${keyPattern}=${baseValuePattern}`;
  }

  // AND 条件を結合したパターンを生成
  // 例: prefix "video-" + suffix "056|070|111" → "video-[^&#]*(?:056|070|111)"
  const andPattern = buildGroupOrPattern(andGroupConditions);

  // メイン条件の種類に応じて結合方法を変える
  let combinedValuePattern: string;

  if (param.valueCondition === 'prefix') {
    // prefix + AND条件: "video-[^&#]*(?:056|070|111)"
    const escapedValue = escapeRegex(param.value);
    combinedValuePattern = `${escapedValue}[^&#]*${andPattern}`;
  } else if (param.valueCondition === 'any') {
    // any + AND条件: AND条件のみ
    combinedValuePattern = andPattern;
  } else {
    // その他の場合: OR統合パターンの後に AND パターンを追加
    combinedValuePattern = `${baseValuePattern}[^&#]*${andPattern}`;
  }

  return `[?&]${keyPattern}=${combinedValuePattern}`;
}

/**
 * クエリパラメータのルールを生成
 */
function buildQueryRules(config: QueryConfig, basePattern: string): RegexRule[] {
  const rules: RegexRule[] = [];

  if (config.params.length === 0) {
    return rules;
  }

  const positiveParams = config.params.filter((p) => !p.negate);
  const negativeParams = config.params.filter((p) => p.negate);

  // 肯定パラメータの処理
  if (positiveParams.length > 0) {
    if (config.logic === 'AND') {
      // AND: 各パラメータを個別の Include ルールとして追加
      for (const param of positiveParams) {
        const paramPattern = buildSingleQueryParamPattern(param);
        rules.push({
          pattern: `${basePattern}[^?#]*${paramPattern}`,
          mode: 'include',
          description: `${param.key}=${param.value || '(任意)'} を含む`,
        });

        // AND グループの追加ルール
        const andGroupRules = buildAndGroupPatterns(param);
        for (const rule of andGroupRules) {
          rules.push({
            pattern: `${basePattern}[^?#]*${rule.pattern}`,
            mode: 'include',
            description: rule.description,
          });
        }
      }
    } else {
      // OR: 全パラメータを1つの Include ルールにまとめる
      const paramPatterns = positiveParams.map((p) => buildSingleQueryParamPattern(p));
      const combinedPattern = paramPatterns.length === 1
        ? paramPatterns[0]
        : `(?:${paramPatterns.join('|')})`;
      rules.push({
        pattern: `${basePattern}[^?#]*${combinedPattern}`,
        mode: 'include',
        description: `クエリパラメータのいずれかを含む`,
      });
    }
  }

  // 否定パラメータの処理（Exclude ルール）
  for (const param of negativeParams) {
    // AND グループがある場合は結合パターンを使用
    const paramPattern = buildCombinedNegatePattern(param);
    const hasAndGroups = param.valueGroups?.some((g) => g.logic === 'AND') ?? false;
    const description = hasAndGroups
      ? `${param.key} が条件にマッチしない`
      : `${param.key}=${param.value || '(任意)'} を含まない`;
    rules.push({
      pattern: `${basePattern}[^?#]*${paramPattern}`,
      mode: 'exclude',
      description,
    });
  }

  return rules;
}

/**
 * 完全な URL 正規表現ルールを生成
 */
export function buildUrlRegexRules(config: URLRegexConfig): URLRegexResult {
  const rules: RegexRule[] = [];

  // ベース URL が完全一致の場合
  if (config.baseUrl.matchType === 'exact') {
    rules.push({
      pattern: buildBaseUrlPattern(config.baseUrl),
      mode: 'include',
      description: `https://${config.baseUrl.domain || '(任意)'} に完全一致`,
    });
    return { rules };
  }

  // ベースパターン（ドメインまで）
  const baseUrlPattern = buildBaseUrlPattern(config.baseUrl);

  // メインの Include パターンを構築
  const pathPattern = buildPathPattern(config.path);
  const fragmentPattern = buildFragmentPattern(config.fragment);

  // クエリパラメータがない場合のメイン Include パターン
  if (config.query.params.length === 0 || config.query.params.every((p) => p.negate)) {
    const mainPattern = `${baseUrlPattern}${pathPattern}(?:\\?[^#]*)?${fragmentPattern}$`;
    rules.push({
      pattern: mainPattern,
      mode: 'include',
      description: 'ベース URL パターン',
    });
  }

  // クエリパラメータのルール
  const queryBasePattern = `${baseUrlPattern}${pathPattern}`;
  const queryRules = buildQueryRules(config.query, queryBasePattern);

  // クエリルールがある場合、フラグメントパターンを追加
  for (const rule of queryRules) {
    if (rule.mode === 'include') {
      rule.pattern = `${rule.pattern}[^#]*${fragmentPattern}$`;
    } else {
      rule.pattern = `${rule.pattern}`;
    }
    rules.push(rule);
  }

  // パス notContains → Exclude ルール
  if (config.path.condition === 'notContains' && config.path.value) {
    rules.push({
      pattern: buildPathExcludePattern(baseUrlPattern, config.path.value),
      mode: 'exclude',
      description: `パスに「${config.path.value}」を含まない`,
    });
  }

  // フラグメント none → Exclude ルール
  if (config.fragment.condition === 'none') {
    rules.push({
      pattern: `${baseUrlPattern}[^#]*#`,
      mode: 'exclude',
      description: 'フラグメントなし',
    });
  }

  // フラグメント notContains → Exclude ルール
  if (config.fragment.condition === 'notContains' && config.fragment.value) {
    rules.push({
      pattern: `${baseUrlPattern}[^#]*#[^?]*${escapeRegex(config.fragment.value)}`,
      mode: 'exclude',
      description: `フラグメントに「${config.fragment.value}」を含まない`,
    });
  }

  return { rules };
}

/**
 * 後方互換性のため、単一パターン文字列を生成（Include ルールのみ結合）
 * @deprecated buildUrlRegexRules を使用してください
 */
export function buildUrlRegex(config: URLRegexConfig): string {
  const result = buildUrlRegexRules(config);
  const includeRules = result.rules.filter((r) => r.mode === 'include');

  if (includeRules.length === 0) {
    return '^https://';
  }

  if (includeRules.length === 1) {
    return includeRules[0].pattern;
  }

  // 複数の Include ルールがある場合、最初のものを返す（後方互換性）
  return includeRules[0].pattern;
}

/**
 * デフォルト設定を取得
 */
export function getDefaultConfig(): URLRegexConfig {
  return {
    baseUrl: {
      domain: '',
      matchType: 'startsWith',
    },
    path: {
      condition: 'any',
      value: '',
    },
    fragment: {
      condition: 'any',
      value: '',
    },
    query: {
      logic: 'AND',
      params: [],
    },
  };
}

/**
 * ユニーク ID を生成（クエリパラメータ用）
 */
export function generateParamId(): string {
  return `param-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * ユニーク ID を生成（値グループ用）
 */
export function generateGroupId(): string {
  return `group-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
