import { generateSet, AiServiceError } from '../server/core.mjs';
import knowledge from './knowledge.generated.mjs';

const hits = new Map();
let active = 0;

function origins(env) {
  return new Set(String(env.ALLOWED_ORIGINS || 'https://mcc-rnb.github.io').split(',').map(x => x.trim()).filter(Boolean));
}
function headers(env, request) {
  const origin = request.headers.get('Origin');
  const out = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
  if (origin && origins(env).has(origin)) out['Access-Control-Allow-Origin'] = origin;
  return out;
}
function json(env, request, status, value) {
  return new Response(JSON.stringify(value), { status, headers: headers(env, request) });
}
function rateAllowed(request) {
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(x => now - x < 3600000);
  if (recent.length >= 8) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 1000) hits.clear();
  return true;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return json(env, request, 404, { error: { code: 'NOT_FOUND', message: '接口不存在' } });
    const origin = request.headers.get('Origin');
    if (origin && !origins(env).has(origin)) return json(env, request, 403, { error: { code: 'ORIGIN_DENIED', message: '不允许的访问来源' } });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers(env, request), 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Access-Code', 'Access-Control-Max-Age': '600' } });
    }
    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json(env, request, 200, { ok: true, keyConfigured: Boolean(env.DEEPSEEK_API_KEY), knowledgeReady: true, chapters: knowledge.chapters.length, referenceChunks: knowledge.chapters.reduce((n, x) => n + x.referenceChunks.length, 0), accessCodeRequired: Boolean(env.AI_ACCESS_CODE) });
    }
    if (url.pathname !== '/api/generate') return json(env, request, 404, { error: { code: 'NOT_FOUND', message: '接口不存在' } });
    if (request.method !== 'POST') return json(env, request, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: '仅支持POST' } });
    if (!env.DEEPSEEK_API_KEY) return json(env, request, 503, { error: { code: 'KEY_NOT_CONFIGURED', message: '服务器尚未配置AI密钥' } });
    if (!rateAllowed(request)) return json(env, request, 429, { error: { code: 'RATE_LIMITED', message: '生成次数较频繁，请一小时后再试' } });
    if (active >= 2) return json(env, request, 429, { error: { code: 'BUSY', message: '正在生成其他练习，请稍后重试' } });
    active++;
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).length > 24000) throw new AiServiceError('请求内容过大', 413, 'BODY_TOO_LARGE');
      let body;
      try { body = JSON.parse(text || '{}'); } catch { throw new AiServiceError('请求必须是合法JSON', 400, 'BAD_JSON'); }
      if (env.AI_ACCESS_CODE && body.accessCode !== env.AI_ACCESS_CODE) throw new AiServiceError('AI访问码不正确', 401, 'ACCESS_CODE_REQUIRED');
      const result = await generateSet(knowledge, body, {
        apiKey: env.DEEPSEEK_API_KEY,
        model: env.DEEPSEEK_MODEL || 'deepseek-chat',
        timeoutMs: Number(env.AI_TIMEOUT_MS || 120000),
        totalTimeoutMs: Number(env.AI_TOTAL_TIMEOUT_MS || 210000),
        onDiagnostic({ stage, attempt, errors }) {
          console.log(`AI ${stage}${attempt === undefined ? '' : ` attempt ${attempt + 1}`}: ${errors.length ? errors.join('；') : 'passed'}`);
        },
      });
      return json(env, request, 200, result);
    } catch (error) {
      const safe = error instanceof AiServiceError ? error : new AiServiceError('生成失败，请稍后重试', 500, 'INTERNAL_ERROR');
      if (!(error instanceof AiServiceError)) console.error('AI generation failed:', error?.message || error);
      return json(env, request, safe.status, { error: { code: safe.code, message: safe.message } });
    } finally { active--; }
  },
};
