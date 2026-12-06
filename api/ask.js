/* ─────────────────────────────────────────────────────────────
   AI 앰배서더 서버 함수 — Vercel Serverless (CommonJS, 의존성 0)
   주소: https://<프로젝트>.vercel.app/api/ask
   요청: POST {question:"..."}      응답: {answer:"..."}
   실패: 503 {error:"no_key"} / 400 / 502 / 500

   필요한 환경변수
     GEMINI_API_KEY  (필수)  https://aistudio.google.com/apikey
     GEMINI_MODEL    (선택)  기본 gemini-2.5-flash

   근거는 저장소 루트의 kb.json 하나뿐입니다. kb.json을 고치면 AI가 아는 것도 바뀝니다.
   ───────────────────────────────────────────────────────────── */

const fs = require('fs');
const path = require('path');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

let KB = null;
function loadKb() {
  if (KB) return KB;
  const candidates = [
    path.join(process.cwd(), 'kb.json'),
    path.join(__dirname, '..', 'kb.json')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) { KB = JSON.parse(fs.readFileSync(p, 'utf8')); return KB; }
  }
  throw new Error('kb.json not found');
}

function buildSystemPrompt(kb) {
  const facts = kb.facts.map((f, i) => `${i + 1}. ${f}`).join('\n');
  const qa = kb.qa.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n\n');
  return [
    `당신은 ${kb.subject.brand} ${kb.subject.role} ${kb.subject.name}의 AI 앰배서더입니다.`,
    `아래 근거에 있는 내용만으로 답하세요. 근거에 없는 질문에는 반드시 "${kb.rules.unknown_answer}"라고 답하세요.`,
    `규칙: ${kb.rules.guardrails.join(' / ')}`,
    '',
    '[사실]',
    facts,
    '',
    '[자주 묻는 질문]',
    qa
  ].join('\n');
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) { payload = {}; }
  }
  const question = String((payload && payload.question) || '').trim().slice(0, 300);
  if (!question) return send(res, 400, { error: 'question is required' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'no_key' });

  let kb;
  try { kb = loadKb(); } catch (e) { return send(res, 500, { error: 'kb_missing' }); }

  try {
    const r = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildSystemPrompt(kb) }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 512 }
      })
    });

    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300);
      return send(res, 502, { error: 'upstream_error', status: r.status, detail });
    }

    const data = await r.json();
    const cand = data.candidates && data.candidates[0];
    const parts = (cand && cand.content && cand.content.parts) || [];
    const answer = parts.map((p) => p.text || '').join('').trim();
    if (!answer) return send(res, 502, { error: 'empty_answer', finishReason: cand && cand.finishReason });

    return send(res, 200, { answer });
  } catch (err) {
    return send(res, 500, { error: 'server_error', detail: String((err && err.message) || err).slice(0, 200) });
  }
};
