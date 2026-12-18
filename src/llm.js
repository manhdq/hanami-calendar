// OpenAI-compatible chat client (/v1/chat/completions).
// Config (never committed): ~/.config/sakura-calendar/llm.json
//   { "baseUrl": "...", "model": "...", "apiKey": "...", "disableThinking": true }
// Environment variables override the file:
//   LLM_BASE_URL, LLM_MODEL, LLM_API_KEY, LLM_DISABLE_THINKING (true/false)
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  baseUrl: 'https://api.openai.com/v1/',
  model: 'gpt-4o-mini',
  apiKey: '',
};

function loadConfig(dir) {
  let file = {};
  try {
    file = JSON.parse(fs.readFileSync(path.join(dir, 'llm.json'), 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('llm.json:', err.message);
  }
  return {
    baseUrl: baseUrl(file),
    model: process.env.LLM_MODEL || file.model || DEFAULTS.model,
    apiKey: process.env.LLM_API_KEY || file.apiKey || DEFAULTS.apiKey,
    disableThinking: resolveDisableThinking(process.env.LLM_DISABLE_THINKING ?? file.disableThinking, baseUrl(file)),
  };
}

function baseUrl(file) {
  return process.env.LLM_BASE_URL || file.baseUrl || DEFAULTS.baseUrl;
}

function isOpenAI(url) {
  try {
    return new URL(url).hostname === 'api.openai.com';
  } catch {
    return false;
  }
}

/**
 * Whether to send chat_template_kwargs.enable_thinking=false (vLLM / Qwen-style
 * servers answer directly instead of "thinking" first). OpenAI rejects unknown
 * parameters, so by default it is sent to every server except api.openai.com.
 */
function resolveDisableThinking(value, url) {
  if (value === undefined || value === null || value === '') return !isOpenAI(url);
  if (typeof value === 'boolean') return value;
  return !['0', 'false', 'no', 'off'].includes(String(value).trim().toLowerCase());
}

class LLM {
  constructor(configDir) {
    this.configDir = configDir;
  }

  get config() {
    return loadConfig(this.configDir); // re-read so edits apply without restart
  }

  async chat(messages, { temperature = 0, maxTokens = 800, timeoutMs = 30000 } = {}) {
    const { baseUrl: url, model, apiKey, disableThinking } = this.config;
    if (!apiKey) throw new Error(`Chưa có API key: tạo ${path.join(this.configDir, 'llm.json')} hoặc đặt biến LLM_API_KEY`);
    const res = await fetch(new URL('chat/completions', url.endsWith('/') ? url : `${url}/`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        top_p: 0.9,
        // OpenAI's newer models only accept max_completion_tokens.
        ...(isOpenAI(url) ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
        stream: false,
        ...(disableThinking ? { chat_template_kwargs: { enable_thinking: false } } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  }

  /** Ask for JSON: the model often wraps it in ```json, so cut from first { to last }. */
  async chatJson(messages, opts) {
    const text = await this.chat(messages, opts);
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error(`LLM không trả JSON: ${text.slice(0, 200)}`);
    return JSON.parse(text.slice(start, end + 1));
  }
}

module.exports = { LLM, loadConfig, resolveDisableThinking };
