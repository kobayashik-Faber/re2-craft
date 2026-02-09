import type { UnsupportedSyntax } from './types';

export interface HighlightSegment {
  text: string;
  isError: boolean;
  syntax?: UnsupportedSyntax;
}

export function createHighlightSegments(
  pattern: string,
  unsupportedSyntax: UnsupportedSyntax[]
): HighlightSegment[] {
  if (unsupportedSyntax.length === 0) {
    return [{ text: pattern, isError: false }];
  }

  const sorted = [...unsupportedSyntax].sort((a, b) => a.start - b.start);
  const segments: HighlightSegment[] = [];
  let lastEnd = 0;

  for (const syntax of sorted) {
    if (syntax.start > lastEnd) {
      segments.push({
        text: pattern.slice(lastEnd, syntax.start),
        isError: false,
      });
    }

    segments.push({
      text: pattern.slice(syntax.start, syntax.end),
      isError: true,
      syntax,
    });

    lastEnd = syntax.end;
  }

  if (lastEnd < pattern.length) {
    segments.push({
      text: pattern.slice(lastEnd),
      isError: false,
    });
  }

  return segments;
}

export function renderHighlightHTML(segments: HighlightSegment[]): string {
  return segments
    .map((segment) => {
      const escapedText = escapeHTML(segment.text);
      if (segment.isError) {
        return `<span class="syntax-error" title="${escapeHTML(segment.syntax?.message || '')}">${escapedText}</span>`;
      }
      return escapedText;
    })
    .join('');
}

export function renderErrorMessages(unsupportedSyntax: UnsupportedSyntax[]): string {
  if (unsupportedSyntax.length === 0) {
    return '';
  }

  return unsupportedSyntax
    .map(
      (syntax) => `
      <div class="error-item">
        <svg class="error-icon" viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
        </svg>
        <div class="error-content">
          <div class="error-message"><code>${escapeHTML(syntax.matched)}</code>: ${escapeHTML(syntax.message)}</div>
          <div class="error-hint">${escapeHTML(syntax.hint)}</div>
        </div>
      </div>
    `
    )
    .join('');
}

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
