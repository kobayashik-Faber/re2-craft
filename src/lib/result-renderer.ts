import type { UrlMatchResult, ResultSummary, CaptureGroup, MatchDetail } from './types';

export type FilterType = 'all' | 'matched' | 'unmatched';

export function updateSummary(
  summaryElement: HTMLElement,
  summary: ResultSummary
): void {
  const totalEl = summaryElement.querySelector('[data-type="total"]');
  const matchedEl = summaryElement.querySelector('[data-type="matched"]');
  const unmatchedEl = summaryElement.querySelector('[data-type="unmatched"]');

  if (totalEl) totalEl.textContent = String(summary.total);
  if (matchedEl) matchedEl.textContent = String(summary.matched);
  if (unmatchedEl) unmatchedEl.textContent = String(summary.unmatched);
}

export function renderResults(
  containerElement: HTMLElement,
  templateElement: HTMLTemplateElement,
  results: UrlMatchResult[],
  filter: FilterType = 'all'
): void {
  containerElement.innerHTML = '';

  const filteredResults = filterResults(results, filter);

  if (filteredResults.length === 0) {
    const emptyMessage = filter === 'all'
      ? '検証結果がありません'
      : filter === 'matched'
        ? '一致する URL がありません'
        : '不一致の URL がありません';

    containerElement.innerHTML = `<div class="result-empty">${emptyMessage}</div>`;
    return;
  }

  for (const result of filteredResults) {
    const item = createResultItem(templateElement, result);
    containerElement.appendChild(item);
  }
}

export function filterResults(
  results: UrlMatchResult[],
  filter: FilterType
): UrlMatchResult[] {
  switch (filter) {
    case 'matched':
      return results.filter((r) => r.matches);
    case 'unmatched':
      return results.filter((r) => !r.matches);
    default:
      return results;
  }
}

function createResultItem(
  template: HTMLTemplateElement,
  result: UrlMatchResult
): HTMLElement {
  const clone = template.content.cloneNode(true) as DocumentFragment;
  const item = clone.querySelector('.result-item') as HTMLElement;

  item.dataset.matches = String(result.matches);

  const statusText = item.querySelector('.status-text');
  if (statusText) {
    statusText.textContent = result.matches ? '一致' : '不一致';
  }

  const lineNumber = item.querySelector('.result-line-number');
  if (lineNumber) {
    lineNumber.textContent = `行 ${result.lineNumber}`;
  }

  const urlEl = item.querySelector('.result-url');
  if (urlEl) {
    urlEl.textContent = result.url;
  }

  if (result.matches && result.fullMatch) {
    const highlightEl = item.querySelector('.result-match-highlight');
    if (highlightEl) {
      highlightEl.innerHTML = renderMatchHighlight(result.url, result.fullMatch);
    }
  }

  if (result.groups.length > 0) {
    const groupsEl = item.querySelector('.result-groups');
    if (groupsEl) {
      groupsEl.classList.add('has-groups');
      groupsEl.innerHTML = renderGroups(result.groups);
    }
  }

  return item;
}

function renderMatchHighlight(url: string, match: MatchDetail): string {
  const before = escapeHTML(url.slice(0, match.start));
  const matchedPart = escapeHTML(match.value);
  const after = escapeHTML(url.slice(match.end));

  return `${before}<span class="match">${matchedPart}</span>${after}`;
}

function renderGroups(groups: CaptureGroup[]): string {
  const groupItems = groups
    .map((group) => {
      const name = group.name ? group.name : `$${group.index}`;
      return `
        <div class="result-group-item">
          <span class="group-name">${escapeHTML(name)}:</span>
          <span class="group-value">${escapeHTML(group.value)}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="result-groups-title">キャプチャグループ</div>
    <div class="result-group-list">${groupItems}</div>
  `;
}

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
