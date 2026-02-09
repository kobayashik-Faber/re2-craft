import type { SamplePattern } from './types';

export const SAMPLE_PATTERNS: SamplePattern[] = [
  {
    name: 'HTTP/HTTPS URL',
    pattern: '^https?://[\\w.-]+(?:/[\\w./-]*)?$',
    description: 'HTTP または HTTPS プロトコルの URL',
  },
  {
    name: 'URL with Query Parameters',
    pattern: '^https?://[\\w.-]+(?:/[\\w./-]*)?(?:\\?[\\w=&]+)?$',
    description: 'クエリパラメータを含む URL',
  },
  {
    name: 'Domain Capture',
    pattern: '^(?:https?://)?(?P<domain>[\\w.-]+)(?:/.*)?$',
    description: 'ドメイン部分を名前付きグループでキャプチャ',
  },
  {
    name: 'IP Address URL',
    pattern: '^https?://\\d{1,3}(?:\\.\\d{1,3}){3}(?::\\d+)?(?:/.*)?$',
    description: 'IP アドレス形式の URL',
  },
  {
    name: 'Path Capture',
    pattern: '^https?://[\\w.-]+(?P<path>/[\\w./-]*)$',
    description: 'パス部分を名前付きグループでキャプチャ',
  },
  {
    name: 'Simple Domain Match',
    pattern: '^https?://(?:www\\.)?example\\.com',
    description: 'example.com ドメインにマッチ（www 有無両方）',
  },
];
