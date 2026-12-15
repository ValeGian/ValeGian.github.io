import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recap } from '../scripts/lib/open-source.mjs';

const LIST = 'https://github.com/search?q=x';

test('counts merged pull requests per project, most contributed-to first', () => {
  const result = recap(
    [
      { repo: 'sgl-project/SpecForge', merged: '2025-09-09T09:20:38Z' },
      { repo: 'vllm-project/speculators', merged: '2026-12-15T15:29:05Z' },
      { repo: 'vllm-project/speculators', merged: '2026-12-20T10:00:00Z' },
      { repo: 'huggingface/transformers', merged: '2026-11-17T18:35:33Z' },
    ],
    LIST,
  );

  assert.deepEqual(result, {
    mergedPullRequests: 4,
    projects: ['speculators', 'SpecForge', 'transformers'],
    since: 2025,
    summary: '4 merged pull requests in speculators, SpecForge and transformers.',
    list: LIST,
  });
});

test('refuses to publish an empty recap', () => {
  assert.throws(() => recap([], LIST), /empty recap/);
});
