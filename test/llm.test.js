const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const { loadConfig, resolveDisableThinking } = require('../src/llm');

test('environment variables override llm.json', () => {
  const saved = { ...process.env };
  process.env.LLM_BASE_URL = 'https://api.openai.com/v1/';
  process.env.LLM_MODEL = 'gpt-4o-mini';
  process.env.LLM_API_KEY = 'sk-test';
  const cfg = loadConfig(os.tmpdir());
  assert.strictEqual(cfg.baseUrl, 'https://api.openai.com/v1/');
  assert.strictEqual(cfg.model, 'gpt-4o-mini');
  assert.strictEqual(cfg.apiKey, 'sk-test');
  assert.strictEqual(cfg.disableThinking, false); // never sent to OpenAI by default
  process.env = saved;
});

test('disable-thinking flag defaults by host and parses env strings', () => {
  assert.strictEqual(resolveDisableThinking(undefined, 'http://localhost:8000/v1/'), true);
  assert.strictEqual(resolveDisableThinking(undefined, 'https://api.openai.com/v1/'), false);
  assert.strictEqual(resolveDisableThinking('false', 'http://localhost:8000/v1/'), false);
  assert.strictEqual(resolveDisableThinking('1', 'https://api.openai.com/v1/'), true);
});
