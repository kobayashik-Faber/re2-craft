export interface InputValidationResult {
  isValid: boolean;
  errors: InputValidationError[];
}

export interface InputValidationError {
  field: 'pattern' | 'urls';
  message: string;
}

export function validateInputs(pattern: string, urls: string): InputValidationResult {
  const errors: InputValidationError[] = [];

  if (!pattern.trim()) {
    errors.push({
      field: 'pattern',
      message: '正規表現パターンを入力してください',
    });
  }

  const urlLines = urls.split('\n').filter((line) => line.trim().length > 0);
  if (urlLines.length === 0) {
    errors.push({
      field: 'urls',
      message: '検証する URL を入力してください',
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

export function parseUrls(urlsText: string): string[] {
  return urlsText.split('\n').map((line) => line.trim());
}

export function countValidUrls(urlsText: string): number {
  return urlsText
    .split('\n')
    .filter((line) => line.trim().length > 0).length;
}

export interface CompileErrorInfo {
  title: string;
  message: string;
  isWarning: boolean;
}

export function formatCompileError(errorMessage: string): CompileErrorInfo {
  return {
    title: '正規表現の構文エラー',
    message: errorMessage,
    isWarning: false,
  };
}

export function formatEmptyPatternError(): CompileErrorInfo {
  return {
    title: '入力エラー',
    message: '正規表現パターンを入力してください',
    isWarning: false,
  };
}

export function formatEmptyUrlsError(): CompileErrorInfo {
  return {
    title: '入力エラー',
    message: '検証する URL を入力してください',
    isWarning: false,
  };
}
