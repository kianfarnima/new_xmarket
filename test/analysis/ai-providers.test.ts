import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aiChain,
  aiComplete,
  aiRoleForTask,
  aiStatus,
  aiTestAll,
  aiTestProvider,
  resolveAiProvider,
  type AiEnv,
  type AiProvider,
} from '../../src/ai.ts';

const env: AiEnv = {
  ALX_AI_CHAT_BASE_URL: 'https://api.freeaiapikey.com/v1',
  ALX_AI_CHAT_API_KEY: 'test-chat-key',
  ALX_AI_CHAT_MODEL: 'openai/gpt-6-sol',
  ALX_AI_FAST_BASE_URL: 'https://api.novita.ai/v3/openai',
  ALX_AI_FAST_API_KEY: 'test-fast-key',
  ALX_AI_FAST_MODEL: 'deepseek/deepseek-v4.1-flash-1214',
  ALX_AI_FALLBACK_BASE_URL: 'https://jarvisai.to/v1',
  ALX_AI_FALLBACK_API_KEY: 'test-fallback-key',
  ALX_AI_FALLBACK_MODEL: 'gpt-6-astra',
};

function httpError(status: number): Error {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

const messages = [{ role: 'user' as const, content: 'سلام' }];

test('resolves chat, fast and fallback roles from env with the right API mode', () => {
  const chat = resolveAiProvider(env, 'chat');
  const fast = resolveAiProvider(env, 'fast');
  const fallback = resolveAiProvider(env, 'fallback');
  assert.equal(chat?.model, 'openai/gpt-6-sol');
  assert.equal(chat?.api, 'chat');
  assert.equal(chat?.label, 'api.freeaiapikey.com');
  assert.equal(fast?.model, 'deepseek/deepseek-v4.1-flash-1214');
  assert.equal(fast?.api, 'chat');
  assert.equal(fallback?.model, 'gpt-6-astra');
  assert.equal(fallback?.api, 'responses');
  assert.equal(fallback?.label, 'jarvisai.to');
});

test('builds chains chat -> fallback and fast -> fallback, and keeps the old default with no env', () => {
  assert.deepEqual(
    aiChain(env, 'chat').map((p) => [p.role, p.model, p.api]),
    [
      ['chat', 'openai/gpt-6-sol', 'chat'],
      ['fallback', 'gpt-6-astra', 'responses'],
    ],
  );
  assert.deepEqual(
    aiChain(env, 'fast').map((p) => [p.role, p.model]),
    [
      ['fast', 'deepseek/deepseek-v4.1-flash-1214'],
      ['fallback', 'gpt-6-astra'],
    ],
  );
  const legacy = aiChain({}, 'chat');
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].model, 'gpt-4.1-mini');
  assert.equal(legacy[0].legacy, true);
});

test('old ALX_JARVIS_KEY alone still fills the fallback role', () => {
  const p = resolveAiProvider({ ALX_JARVIS_KEY: 'test-jarvis-key' }, 'fallback');
  assert.equal(p?.api, 'responses');
  assert.equal(p?.baseUrl, 'https://jarvisai.to/v1');
  assert.equal(p?.model, 'gpt-6-astra');
  assert.deepEqual(aiChain({ ALX_JARVIS_KEY: 'test-jarvis-key' }, 'chat').map((x) => x.role), ['fallback']);
});

test('status lists roles without exposing keys', () => {
  const status = aiStatus(env);
  assert.equal(status.model, 'openai/gpt-6-sol');
  assert.equal(status.provider, 'api.freeaiapikey.com');
  assert.deepEqual(status.roles.map((r) => [r.role, r.configured]), [
    ['chat', true],
    ['fast', true],
    ['fallback', true],
  ]);
  const text = JSON.stringify(status);
  assert.ok(!text.includes('test-chat-key'));
  assert.ok(!text.includes('test-fast-key'));
  assert.ok(!text.includes('test-fallback-key'));
  const empty = aiStatus({});
  assert.ok(empty.roles.every((r) => !r.configured));
  assert.ok(empty.roles[0].missing.includes('ALX_AI_CHAT_API_KEY'));
});

test('retries a 429 on the same provider, then uses the fallback', async () => {
  const calls: string[] = [];
  const out = await aiComplete(env, messages, {
    role: 'chat',
    maxTokens: 50,
    retryDelayMs: 0,
    sleep: async () => {},
    call: async (p) => {
      calls.push(p.model);
      if (p.role === 'chat') throw httpError(429);
      return 'پاسخ پشتیبان';
    },
  });
  assert.equal(out.ok, true);
  assert.equal(out.provider, 'jarvisai.to');
  assert.equal(out.model, 'gpt-6-astra');
  assert.equal(out.role, 'fallback');
  assert.equal(out.reply, 'پاسخ پشتیبان');
  assert.deepEqual(calls, ['openai/gpt-6-sol', 'openai/gpt-6-sol', 'gpt-6-astra']);
  assert.deepEqual(out.attempts?.map((a) => a.status), [429, 429]);
});

test('402 and 403 move directly to the next provider without retrying the same one', async () => {
  for (const status of [402, 403]) {
    const calls: string[] = [];
    const out = await aiComplete(env, messages, {
      role: 'chat',
      maxTokens: 50,
      retryDelayMs: 0,
      sleep: async () => {},
      call: async (p) => {
        calls.push(p.model);
        if (p.role === 'chat') throw httpError(status);
        return 'OK';
      },
    });
    assert.equal(out.ok, true);
    assert.equal(out.model, 'gpt-6-astra');
    assert.deepEqual(calls, ['openai/gpt-6-sol', 'gpt-6-astra']);
  }
});

test('fast tasks use the fast model first and fall back to the fallback provider', async () => {
  const calls: string[] = [];
  const out = await aiComplete(env, messages, {
    role: 'fast',
    maxTokens: 50,
    retryDelayMs: 0,
    sleep: async () => {},
    call: async (p) => {
      calls.push(p.model);
      if (p.role === 'fast') throw httpError(403);
      return 'OK';
    },
  });
  assert.equal(out.ok, true);
  assert.equal(out.model, 'gpt-6-astra');
  assert.deepEqual(calls, ['deepseek/deepseek-v4.1-flash-1214', 'gpt-6-astra']);
});

test('returns an error and keeps no key when every provider fails', async () => {
  const calls: string[] = [];
  const out = await aiComplete(env, messages, {
    role: 'chat',
    maxTokens: 50,
    retryDelayMs: 0,
    sleep: async () => {},
    call: async (p) => {
      calls.push(p.model);
      throw httpError(403);
    },
  });
  assert.equal(out.ok, false);
  assert.equal(out.status, 403);
  assert.equal(out.model, 'gpt-6-astra');
  assert.equal(out.error, 'پاسخ مدل در دسترس نیست.');
  assert.equal(out.attempts?.length, 2);
  assert.deepEqual(calls, ['openai/gpt-6-sol', 'gpt-6-astra']);
  assert.ok(!JSON.stringify(out).includes('test-'));
});

test('streams from the fallback when the primary fails before any text', async () => {
  const deltas: string[] = [];
  const calls: string[] = [];
  const out = await aiComplete(env, messages, {
    role: 'chat',
    maxTokens: 50,
    retryDelayMs: 0,
    sleep: async () => {},
    onDelta: (d) => deltas.push(d),
    call: async (p, req) => {
      calls.push(p.model);
      if (p.role === 'chat') throw httpError(429);
      req.onDelta?.('از ');
      req.onDelta?.('پشتیبان');
      return 'از پشتیبان';
    },
  });
  assert.equal(out.ok, true);
  assert.deepEqual(calls, ['openai/gpt-6-sol', 'openai/gpt-6-sol', 'gpt-6-astra']);
  assert.deepEqual(deltas, ['از ', 'پشتیبان']);
  assert.equal(out.reply, 'از پشتیبان');
});

test('does not switch providers after part of a streamed reply was sent', async () => {
  const deltas: string[] = [];
  const calls: string[] = [];
  const out = await aiComplete(env, messages, {
    role: 'chat',
    maxTokens: 50,
    retryDelayMs: 0,
    sleep: async () => {},
    onDelta: (d) => deltas.push(d),
    call: async (p, req) => {
      calls.push(p.model);
      if (p.role === 'chat') {
        req.onDelta?.('نیمه');
        throw httpError(429);
      }
      return 'پاسخ دوم';
    },
  });
  assert.equal(out.ok, false);
  assert.deepEqual(deltas, ['نیمه']);
  assert.deepEqual(calls, ['openai/gpt-6-sol']);
});

test('aiTestAll checks each configured provider separately', async () => {
  const calls: Array<{ role: string; model: string }> = [];
  const tested = await aiTestAll(env, 'Reply with exactly: OK', {
    retryDelayMs: 0,
    sleep: async () => {},
    call: async (p: AiProvider) => {
      calls.push({ role: p.role, model: p.model });
      if (p.role === 'chat') throw httpError(403);
      return `OK:${p.model}`;
    },
  });
  assert.equal(tested.ok, false);
  assert.equal(tested.results.length, 3);
  assert.deepEqual(calls.map((c) => c.role), ['chat', 'fast', 'fallback']);
  const byRole = Object.fromEntries(tested.results.map((r) => [r.role, r]));
  assert.equal(byRole.chat.ok, false);
  assert.equal(byRole.chat.status, 403);
  assert.equal(byRole.fast.ok, true);
  assert.equal(byRole.fallback.ok, true);
  assert.equal(byRole.fallback.reply, 'OK:gpt-6-astra');
});

test('aiTestProvider tests one role and reports a missing role', async () => {
  const calls: string[] = [];
  const one = await aiTestProvider(env, 'fast', 'hi', {
    call: async (p) => {
      calls.push(p.role);
      return 'OK';
    },
  });
  assert.equal(one.ok, true);
  assert.equal(one.role, 'fast');
  assert.deepEqual(calls, ['fast']);
  const missing = await aiTestProvider({}, 'fast', 'hi');
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 503);
  assert.match(missing.error || '', /ALX_AI_FAST_API_KEY/);
});

test('fast role is used only for translate and explain tasks', () => {
  assert.equal(aiRoleForTask('translate'), 'fast');
  assert.equal(aiRoleForTask('EXPLAIN'), 'fast');
  assert.equal(aiRoleForTask('chat'), 'chat');
  assert.equal(aiRoleForTask('news'), 'chat');
  assert.equal(aiRoleForTask('chart'), 'chat');
  assert.equal(aiRoleForTask(undefined), 'chat');
});
