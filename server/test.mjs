import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeRequest, retrieveContext, validateGeneratedItems, generateSet } from './core.mjs';

const questions = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url), 'utf8')).items;
const names = ['社会研究概论','研究选题','研究设计','测量与操作化','问卷设计与问卷调查','抽样调查','实地研究','文献研究','定性资料的整理与分析','定量资料的整理与分析'];
const knowledge = {
  chapters: names.map((name, i) => ({ ch: i + 1, name, courseRef: `COURSE_CH_${i + 1}`, courseText: `第${i + 1}章课程范围：${name}。定义、类型、实施程序和常见错误。抽样调查包括简单随机、系统、分层、整群、多阶段、PPS以及非概率抽样。`, referenceChunks: [] })),
  questions,
};
const validPayload = { items: [
  { type: 'single', q: '某研究者从完整学生名册中用随机数直接抽取学生，这属于哪种抽样？', opts: ['分层抽样', '简单随机抽样', '定额抽样', '滚雪球抽样'], ans: 'B', exp: '从名册直接按随机数抽取符合简单随机抽样。', sourceRefs: ['COURSE_CH_6'] },
  { type: 'single', q: '研究者先随机抽取若干班级，再调查选中班级的全体学生，这种方法是？', opts: ['整群抽样', '系统抽样', '判断抽样', '偶遇抽样'], ans: 'A', exp: '抽中群后调查群内全部单位是整群抽样。', sourceRefs: ['COURSE_CH_6'] },
  { type: 'multi', q: '下列哪些做法属于概率抽样的基本特征？', opts: ['总体单位入样概率可知', '可以基于随机原则抽取', '完全依赖调查员方便选择', '可讨论抽样误差'], ans: 'ABD', exp: '概率抽样强调已知概率和随机原则，方便选择不属于此列。', sourceRefs: ['COURSE_CH_6'] },
  { type: 'term', q: '偶遇抽样', ans: '偶遇抽样是调查者在方便接触的地点或情境中，选择恰好遇到的合格对象进入样本的非概率抽样方法，其入样概率未知。', exp: '作答应指出方便接触、非概率和入样概率未知。', sourceRefs: ['COURSE_CH_6'] },
  { type: 'short', q: '在校园调查中，偶遇抽样和判断抽样分别怎样选择调查对象？', ans: '偶遇抽样由调查者选择在现场方便接触、恰好遇到的合格对象；判断抽样则依据研究目的和调查者的专业判断，主动选择被认为具有代表性的对象。两者都属于非概率抽样。', exp: '应区分“恰好遇到”和“依据判断主动选择”。', sourceRefs: ['COURSE_CH_6'] },
] };

test('request defaults and limits', () => {
  assert.deepEqual(normalizeRequest({ ch: 6 }), { ch: 6, count: 5, kind: 'mixed', focus: 'weak', weakIds: [], avoidStems: [] });
  assert.throws(() => normalizeRequest({ ch: 11 }), /第一至第十章/);
  assert.throws(() => normalizeRequest({ ch: 1, count: 7 }), /5题或10题/);
});

test('retrieval prioritizes course and weak questions', () => {
  const req = normalizeRequest({ ch: 6, weakIds: ['c6-single-1'] });
  const bundle = retrieveContext(knowledge, req);
  assert.equal(bundle.chapter.ch, 6);
  assert.ok(bundle.sourceMap.has('COURSE_CH_6'));
  assert.ok(bundle.sourceMap.has('ORIGINAL_c6-single-1'));
  assert.ok(bundle.avoid.length > 0);
});

test('structural validation accepts valid set', () => {
  const req = normalizeRequest({ ch: 6 });
  const bundle = retrieveContext(knowledge, req);
  const result = validateGeneratedItems(validPayload, req, bundle);
  assert.deepEqual(result.errors, []);
  assert.equal(result.items.length, 5);
});

test('validation rejects duplicate stems and bad multi answers', () => {
  const req = normalizeRequest({ ch: 6 });
  const bundle = retrieveContext(knowledge, req);
  const bad = structuredClone(validPayload);
  bad.items[1].q = bad.items[0].q;
  bad.items[2].ans = 'A';
  const result = validateGeneratedItems(bad, req, bundle);
  assert.ok(result.errors.some(x => x.includes('重复')));
  assert.ok(result.errors.some(x => x.includes('多选')));
});

test('validation rejects methodological overclaims and confidence confusion', () => {
  const bundle = retrieveContext(knowledge, normalizeRequest({ ch: 6 }));
  const absolute = structuredClone(validPayload.items);
  absolute[2] = { type: 'multi', q: '关于概率抽样方法的理解，以下哪些选项正确？', opts: ['样本按随机程序抽取', '每个单位入样概率已知', '非概率抽样可计算抽样误差', '概率抽样能保证样本代表性'], ans: 'ABD', exp: '概率抽样不等于每个样本必然代表总体。', sourceRefs: ['COURSE_CH_6'] };
  let result = validateGeneratedItems({ items: absolute }, { ch: 6, count: 5, kind: 'mixed' }, bundle);
  assert.ok(result.errors.some(x => x.includes('绝对化')));
  const confidence = structuredClone(validPayload.items);
  confidence[3] = { type: 'term', q: '置信度', ans: '置信度是估计可靠程度。样本规模越大，置信度通常越高，因此只要扩大样本就必然提高置信度。', exp: '应区分置信度与置信区间宽度。', sourceRefs: ['COURSE_CH_6'] };
  result = validateGeneratedItems({ items: confidence }, { ch: 6, count: 5, kind: 'mixed' }, bundle);
  assert.ok(result.errors.some(x => x.includes('置信度自动提高')));
});

test('validation rejects periodicity and cluster-sampling reversals', () => {
  const bundle = retrieveContext(knowledge, normalizeRequest({ ch: 6 }));
  const periodic = structuredClone(validPayload.items);
  periodic[0] = { type: 'single', q: '系统抽样时若名单周期与抽样间距重合，应怎样消除偏差？', opts: ['扩大样本', '只需随机确定起点', '改用随机数抽选', '增加访员'], ans: 'B', exp: '随机起点可以打破周期性。', sourceRefs: ['COURSE_CH_6'] };
  let result = validateGeneratedItems({ items: periodic }, { ch: 6, count: 5, kind: 'mixed' }, bundle);
  assert.ok(result.errors.some(x => x.includes('周期')));
  const cluster = structuredClone(validPayload.items);
  cluster[0] = { type: 'single', q: '整群抽样中群内收入差异很大、群间平均收入差异较小，误差通常怎样？', opts: ['更小', '更大，因为难以代表总体', '相同', '为零'], ans: 'B', exp: '需要辨析群内与群间差异。', sourceRefs: ['COURSE_CH_6'] };
  result = validateGeneratedItems({ items: cluster }, { ch: 6, count: 5, kind: 'mixed' }, bundle);
  assert.ok(result.errors.some(x => x.includes('整群抽样')));
});


test('response-body timeout is reported as an AI service error', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; } });
  await assert.rejects(
    generateSet(knowledge, { ch: 6, count: 5 }, { apiKey: 'test-only', fetchImpl }),
    error => error.code === 'UPSTREAM_TIMEOUT' && error.status === 502
  );
});

test('generation performs independent second-pass verification', async () => {
  let calls = 0;
  const fetchImpl = async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.equal(body.response_format.type, 'json_object');
    const payload = calls === 1 ? validPayload : (() => { const x = structuredClone(validPayload); x.items[0].exp = '复核后：随机数直接抽取属于简单随机抽样。'; return x; })();
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const set = await generateSet(knowledge, { ch: 6, count: 5 }, { apiKey: 'test-only', fetchImpl });
  assert.equal(calls, 2);
  assert.equal(set.items.length, 5);
  assert.equal(set.verification, 'second-pass');
  assert.ok(set.items.every(x => x.verified && x.ai && x.id.startsWith(set.setId)));
  assert.match(set.items[0].exp, /复核后/);
  assert.ok(set.items.every(x => x.source[0].label.includes('主依据')));
});
