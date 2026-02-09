import type {
  URLRegexConfig,
  BaseUrlConfig,
  PathConfig,
  FragmentConfig,
  QueryConfig,
  QueryValueConfig,
  ValueConditionGroup,
  MatchCondition,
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
 * パスパターンを生成
 */
export function buildPathPattern(config: PathConfig): string {
  if (config.condition === 'any') {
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
    case 'notContains':
      return `(?!/[^?#]*${escapedValue})[^?#]*`;
    default:
      return '(?:/[^?#]*)?';
  }
}

/**
 * フラグメントパターンを生成
 */
export function buildFragmentPattern(config: FragmentConfig): string {
  switch (config.condition) {
    case 'none':
      return '(?!#)';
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
    case 'notContains':
      if (!config.value) return '(?:#[^?]*)?';
      return `(?!#[^?]*${escapeRegex(config.value)})(?:#[^?]*)?`;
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
 * グループ用の先読みパターンを生成（グループ内は OR、グループ間は AND）
 */
function buildGroupLookahead(conditions: QueryValueConfig[]): string {
  const validConditions = conditions.filter((v) => v.value !== '' || v.condition === 'any');
  if (validConditions.length === 0) {
    return '';
  }

  // グループ内の各条件を OR で結合した先読みパターン
  const orPatterns = validConditions.map((v) => {
    const escapedValue = escapeRegex(v.value);
    switch (v.condition) {
      case 'any':
        return '[^&#]*'; // any は常にマッチ
      case 'exact':
        return `${escapedValue}(?:[&#]|$)`;
      case 'prefix':
        return `${escapedValue}[^&#]*`;
      case 'suffix':
        return `[^&#]*${escapedValue}(?:[&#]|$)`;
      case 'contains':
        return `[^&#]*${escapedValue}[^&#]*`;
      default:
        return '[^&#]*';
    }
  });

  if (orPatterns.length === 1) {
    return `(?=${orPatterns[0]})`;
  }
  return `(?=(?:${orPatterns.join('|')}))`;
}

/**
 * AND チェーンのパターンを生成（複数グループを先読みで結合）
 */
function buildAndChain(groups: QueryValueConfig[][]): string {
  if (groups.length === 0) {
    return '[^&#]*';
  }

  if (groups.length === 1) {
    return buildGroupOrPattern(groups[0]);
  }

  const lookaheads = groups
    .map((group) => buildGroupLookahead(group))
    .filter((p) => p !== '')
    .join('');

  return `${lookaheads}[^&#]*`;
}

/**
 * 単一のクエリパラメータパターンを生成
 */
function buildSingleQueryParamPattern(
  key: string,
  keyCondition: MatchCondition,
  value: string,
  valueCondition: MatchCondition,
  valueGroups?: ValueConditionGroup[]
): string {
  // キーパターン
  let keyPattern: string;
  const escapedKey = escapeRegex(key);

  switch (keyCondition) {
    case 'exact':
      keyPattern = escapedKey;
      break;
    case 'prefix':
      keyPattern = `${escapedKey}[^=&]*`;
      break;
    case 'suffix':
      keyPattern = `[^=&]*${escapedKey}`;
      break;
    case 'contains':
      keyPattern = `[^=&]*${escapedKey}[^=&]*`;
      break;
    default:
      keyPattern = escapedKey;
  }

  // 値パターン
  let valuePattern: string;

  // メイン条件をグループとして扱う
  const mainGroup: QueryValueConfig[] = [{ value, condition: valueCondition }];

  if (!valueGroups || valueGroups.length === 0) {
    // 追加グループがない場合はシンプルにメイン値のパターン
    valuePattern = buildValuePattern(value, valueCondition);
  } else {
    // グループを AND/OR ロジックで処理
    // 連続する AND グループはチェーンとしてまとめ、OR で分岐
    let currentAndChain: QueryValueConfig[][] = [mainGroup];
    const orAlternatives: string[] = [];

    for (const group of valueGroups) {
      if (group.logic === 'AND') {
        // AND: 現在のチェーンに追加
        currentAndChain.push(group.conditions);
      } else {
        // OR: 現在の AND チェーンを確定し、新しいチェーンを開始
        if (currentAndChain.length > 0) {
          orAlternatives.push(buildAndChain(currentAndChain));
        }
        currentAndChain = [group.conditions];
      }
    }

    // 最後の AND チェーンを追加
    if (currentAndChain.length > 0) {
      orAlternatives.push(buildAndChain(currentAndChain));
    }

    if (orAlternatives.length === 1) {
      valuePattern = orAlternatives[0];
    } else {
      valuePattern = `(?:${orAlternatives.join('|')})`;
    }
  }

  return `[?&]${keyPattern}=${valuePattern}`;
}

/**
 * クエリパラメータパターンを生成
 */
export function buildQueryPattern(config: QueryConfig): string {
  if (config.params.length === 0) {
    return '(?:\\?[^#]*)?';
  }

  const paramPatterns = config.params.map((param) => {
    const basePattern = buildSingleQueryParamPattern(
      param.key,
      param.keyCondition,
      param.value,
      param.valueCondition,
      param.valueGroups
    );

    if (param.negate) {
      // 否定: このパラメータが存在しないことを確認（負の先読み）
      return { pattern: `(?!.*${basePattern})`, negate: true };
    }
    return { pattern: basePattern, negate: false };
  });

  if (config.logic === 'AND') {
    // AND: 先読みアサーションを使用（RE2 非対応だが、ユーザーに警告を表示）
    // 肯定条件: パラメータが存在する
    // 否定条件: パラメータが存在しない
    const lookaheads = paramPatterns.map((p) => {
      if (p.negate) {
        return p.pattern; // 否定は既に先読みパターン
      }
      return `(?=.*${p.pattern})`;
    }).join('');
    return `${lookaheads}\\?[^#]*`;
  }

  // OR: いずれかのパラメータ条件が満たされればマッチ
  // 否定条件の場合は負の先読みを使用
  const orPatterns = paramPatterns.map((p) => p.pattern);
  return `(?:${orPatterns.join('|')})`;
}

/**
 * 完全な URL 正規表現を生成
 */
export function buildUrlRegex(config: URLRegexConfig): string {
  const parts: string[] = [];

  // ベース URL（必須）
  parts.push(buildBaseUrlPattern(config.baseUrl));

  // パス（ベース URL が完全一致でない場合のみ）
  if (config.baseUrl.matchType !== 'exact') {
    parts.push(buildPathPattern(config.path));

    // クエリパラメータ
    if (config.query.params.length > 0) {
      parts.push(buildQueryPattern(config.query));
    } else {
      parts.push('(?:\\?[^#]*)?');
    }

    // フラグメント
    parts.push(buildFragmentPattern(config.fragment));
  }

  // 末尾に $ を追加（完全一致の場合は既に含まれている）
  let pattern = parts.join('');
  if (config.baseUrl.matchType !== 'exact' && !pattern.endsWith('$')) {
    pattern += '$';
  }

  return pattern;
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
