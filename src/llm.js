// OpenAI-compatible chat client (/v1/chat/completions).
// Config (never committed): ~/.config/sakura-calendar/llm.json
//   { "baseUrl": "...", "model": "...", "apiKey": "..." }
// Environment variables LLM_BASE_URL / LLM_MODEL / LLM_API_KEY override it.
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
    baseUrl: process.env.LLM_BASE_URL || file.baseUrl || DEFAULTS.baseUrl,
    model: process.env.LLM_MODEL || file.model || DEFAULTS.model,
    apiKey: process.env.LLM_API_KEY || file.apiKey || DEFAULTS.apiKey,
    thinking: Boolean(file.thinking),
  };
}

class LLM {
  constructor(configDir) {
    this.configDir = configDir;
  }

  get config() {
    return loadConfig(this.configDir); // re-read so edits apply without restart
  }

  async chat(messages, { temperature = 0, maxTokens = 800, timeoutMs = 30000 } = {}) {
    const { baseUrl, model, apiKey } = this.config;
    if (!apiKey) throw new Error(`Chưa có API key: tạo ${path.join(this.configDir, 'llm.json')} hoặc đặt biến LLM_API_KEY`);
    const res = await fetch(new URL('chat/completions', baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        top_p: 0.9,
        max_tokens: maxTokens,
        stream: false,
        // vLLM / Qwen-style servers: answer directly without a thinking phase.
        // Set "thinking": true in llm.json to omit this for strict OpenAI APIs.
        ...(this.config.thinking ? {} : { chat_template_kwargs: { enable_thinking: false } }),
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

module.exports = { LLM, loadConfig };
