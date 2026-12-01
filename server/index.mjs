import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSet, AiServiceError } from './core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const envPath = join(here, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const key = line.slice(0, i).trim();
    if (!(key in process.env)) process.env[key] = line.slice(i + 1).trim();
  }
}
const knowledgePath = process.env.KNOWLEDGE_PATH || join(here, 'private', 'knowledge.json');
let knowledge = null;
if (existsSync(knowledgePath)) {
  knowledge = JSON.parse(readFileSync(knowledgePath, 'utf8'));
  if (!Array.isArray(knowledge.chapters) || knowledge.chapters.length !== 10 || !Array.isArray(knowledge.questions)) {
    throw new Error('Knowledge file failed structural validation');
  }
}
const config = {
  apiKey: process.env.DEEPSEEK_API_KEY || '',
  model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  timeoutMs: Number(process.env.AI_TIMEOUT_MS || 120000),
  totalTimeoutMs: Number(process.env.AI_TOTAL_TIMEOUT_MS || 210000),
  onDiagnostic({ stage, attempt, errors }) {
    console.log(`AI ${stage}${attempt === undefined ? '' : ` attempt ${attempt + 1}`}: ${errors.length ? errors.join('；') : 'passed'}`);
  },
};
const accessCode = process.env.AI_ACCESS_CODE || '';
const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS || 'https://mcc-rnb.github.io,http://localhost:8787,http://127.0.0.1:8787,http://localhost:8765,http://127.0.0.1:8765').split(',').map(x => x.trim()));
const hits = new Map();
let active = 0;

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Access-Code');
  res.setHeader('Access-Control-Max-Age', '600');
}
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
function allowed(req) {
  const origin = req.headers.origin;
  return !origin || allowedOrigins.has(origin);
}
function rateAllowed(req) {
  const key = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(x => now - x < 3600000);
  if (recent.length >= 8) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 1000) hits.clear();
  return true;
}
async function bodyJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 24000) throw new AiServiceError('请求内容过大', 413, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new AiServiceError('请求必须是合法JSON', 400, 'BAD_JSON'); }
}
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };
async function staticFile(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  if (pathname.startsWith('/server') || pathname.startsWith('/.git') || pathname.startsWith('/.env')) { res.writeHead(404); res.end('Not found'); return; }
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { res.writeHead(400); res.end(); return; }
  const relative = normalize(decoded).replace(/^([/\\])+/, '');
  let path = resolve(projectRoot, relative || 'index.html');
  if (!path.startsWith(projectRoot + '/') && path !== projectRoot) { res.writeHead(403); res.end(); return; }
  try {
    let info = await stat(path);
    if (info.isDirectory()) { path = join(path, 'index.html'); info = await stat(path); }
    if (!info.isFile()) throw new Error('not file');
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end(); else res.end(await readFile(path));
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('页面不存在'); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (!allowed(req)) { json(res, 403, { error: { code: 'ORIGIN_DENIED', message: '不允许的访问来源' } }); return; }
    if (url.pathname === '/api/health' && req.method === 'GET') {
      json(res, 200, { ok: true, keyConfigured: Boolean(config.apiKey), knowledgeReady: Boolean(knowledge), chapters: knowledge?.chapters.length || 0, referenceChunks: knowledge?.chapters.reduce((n, x) => n + x.referenceChunks.length, 0) || 0, accessCodeRequired: Boolean(accessCode) });
      return;
    }
    if (url.pathname !== '/api/generate') { json(res, 404, { error: { code: 'NOT_FOUND', message: '接口不存在' } }); return; }
    if (req.method !== 'POST') { json(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: '仅支持POST' } }); return; }
    if (!knowledge) { json(res, 503, { error: { code: 'KNOWLEDGE_MISSING', message: '私有知识库尚未配置' } }); return; }
    if (!rateAllowed(req)) { json(res, 429, { error: { code: 'RATE_LIMITED', message: '生成次数较频繁，请一小时后再试' } }); return; }
    if (active >= 2) { json(res, 429, { error: { code: 'BUSY', message: '正在生成其他练习，请稍后重试' } }); return; }
    active++;
    try {
      const body = await bodyJson(req);
      if (accessCode && body.accessCode !== accessCode) throw new AiServiceError('AI访问码不正确', 401, 'ACCESS_CODE_REQUIRED');
      const result = await generateSet(knowledge, body, config);
      json(res, 200, result);
    } catch (error) {
      const safe = error instanceof AiServiceError ? error : new AiServiceError('生成失败，请稍后重试', 500, 'INTERNAL_ERROR');
      if (!(error instanceof AiServiceError)) console.error('AI generation failed:', error.message);
      json(res, safe.status, { error: { code: safe.code, message: safe.message } });
    } finally { active--; }
    return;
  }
  await staticFile(req, res, url.pathname);
});
const port = Number(process.env.PORT || 8787);
server.listen(port, '0.0.0.0', () => {
  console.log(`Sociology review server listening on ${port}`);
  console.log(`Knowledge: ${knowledge ? 'ready' : 'missing'}; AI key: ${config.apiKey ? 'configured' : 'missing'}`);
});
