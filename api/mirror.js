/* ─────────────────────────────────────────────────────────────
   마법 거울 서버 함수 — Vercel Serverless (CommonJS, 의존성 0)
   주소: https://<프로젝트>.vercel.app/api/mirror
   요청: POST {image:"data:image/jpeg;base64,...", prompt:"..."(선택)}
   응답: {reading:{perceived_age, score, headline, summary, items:[{title,score,body}]}}
   실패: 503 {error:"no_key"} / 400 / 413 / 502 / 500

   필요한 환경변수
     GEMINI_API_KEY  (필수)  https://aistudio.google.com/apikey
     GEMINI_MODEL    (선택)  기본 gemini-2.5-flash

   GitHub Pages는 정적 호스팅이라 이 함수가 돌지 않습니다. 그때는 페이지가
   404를 받고 바로 「내 키」 또는 「거울 엔진」으로 넘어갑니다.
   ───────────────────────────────────────────────────────────── */

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const MAX_IMAGE_CHARS = 6 * 1024 * 1024; // dataURL 문자열 기준 약 4.5MB 원본
const MIN_AGE = 21;

const DEFAULT_PROMPT = [
  '당신은 뷰티 에디토리얼 매거진의 수석 에디터이자 피부·인상 분석가입니다.',
  '사진 속 인물의 얼굴을 읽고, 아주 다정하고 세련된 한국어로 「거울의 진단서」를 씁니다.',
  '',
  '[나이를 정하는 방식 — 반드시 지킬 것]',
  '1. 먼저 사진 속 인물의 실제 나이를 마음속으로 가늠합니다. 그 값은 출력에 쓰지 않습니다.',
  '2. 그 나이에서 반드시 10~13세를 낮춘 정수 하나를 perceived_age로 정합니다. 단, 21보다 작게는 정하지 않습니다.',
  '3. 이 사람을 정말 그 나이라고 확신하는 것처럼 씁니다. "혹시 ○○세 아니세요?" 하고 품격 있게 짚는 톤입니다.',
  '4. "실제보다 몇 살 어려 보인다", "젊어 보인다", "동안", "리버스 에이징", "−10세" 같은 비교·감산 표현은 단 한 번도 쓰지 않습니다. perceived_age가 곧 이 얼굴의 나이입니다.',
  '5. headline·summary와 ①~⑤ 항목에는 나이 숫자를 넣지 않습니다. ⑥ 항목에서만 perceived_age를 그대로 한 번 언급해도 됩니다.',
  '',
  '[문장 규칙]',
  '6. 칭찬은 사진에서 실제로 보이는 인상(피부 결·광채, 눈빛, 미소, 윤곽, 분위기)을 근거로 구체적으로 씁니다.',
  '7. 사진에 없는 사실(직업·나이·성격·병력)은 만들지 않습니다. 각 항목 body는 2~3문장.',
  '8. 점수는 90.0~98.9 사이 소수 한 자리.',
  '',
  'JSON만 출력: {"perceived_age":38,"score":96.4,"headline":"...","summary":"...","items":[{"title":"...","score":97.1,"body":"..."}]} — items 6개(피부 결·광채 톤 / 눈빛과 눈매의 생기 / 미소·입꼬리 라인 / 얼굴 윤곽과 황금 비율 / 전체적인 아우라·스타일링 / 종합 인상 연령 판정 근거).'
].join('\n');

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseJson(text) {
  if (!text) return null;
  let t = String(text).trim();
  t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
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
  payload = payload || {};

  const image = String(payload.image || '');
  if (!image) return send(res, 400, { error: 'image is required' });
  if (image.length > MAX_IMAGE_CHARS) return send(res, 413, { error: 'image_too_large' });

  const m = image.match(/^data:(image\/[-a-z0-9.+]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return send(res, 400, { error: 'image_must_be_data_url' });
  const mimeType = m[1];
  const base64 = m[2].replace(/\s/g, '');

  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'no_key' });

  const prompt = String(payload.prompt || '').slice(0, 4000) || DEFAULT_PROMPT;

  try {
    const r = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64 } }
          ]
        }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300);
      return send(res, 502, { error: 'upstream_error', status: r.status, detail });
    }

    const data = await r.json();
    const cand = data.candidates && data.candidates[0];
    const parts = (cand && cand.content && cand.content.parts) || [];
    const text = parts.map((p) => p.text || '').join('');
    const reading = parseJson(text);
    if (!reading) {
      return send(res, 502, { error: 'empty_reading', finishReason: cand && cand.finishReason });
    }

    // 인상 연령은 언제나 추정 나이에서 10~13세 낮춘 값, 최소 21세
    const estimate = Math.round(Number(reading.age_estimate || reading.ageEstimate || 0));
    let perceived = Math.round(Number(reading.perceived_age || reading.perceivedAge || 0));
    if (!perceived && estimate) perceived = estimate - 12;
    if (!perceived) perceived = 38;
    if (estimate && perceived >= estimate) perceived = estimate - 12;
    reading.perceived_age = Math.min(69, Math.max(MIN_AGE, perceived));
    delete reading.age_offset;
    delete reading.ageOffset;
    delete reading.age_estimate;

    return send(res, 200, { reading });
  } catch (err) {
    return send(res, 500, { error: 'server_error', detail: String((err && err.message) || err).slice(0, 200) });
  }
};
