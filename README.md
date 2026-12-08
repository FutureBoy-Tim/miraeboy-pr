# 이형진 · 미래소년 AI 마케팅 연구소 — 자기 PR 페이지

광고·프로모션 기획 28년, 지금은 AI로 다시 시작한 마케터 이형진의 소개 페이지입니다.

첫 화면은 **카지노 무드의 러키 슬롯 스테이지**(100vh, 다른 내용·스크롤 없음)이고, 세 칸이 대표 얼굴로 맞는 잭팟 뒤
「미래소년의 미의 여정 시작하기」를 누르면 **미(美)의 여정**이 열립니다. 여정은 **네 단계(출발점·전환점·증명·초대)** 로 나뉘고,
방문자가 단계를 고를 때 해당 단계의 내용만 열립니다. 페이지 안의 **AI 앰배서더**에게는 언제든 바로 질문할 수 있습니다.
빌드 도구 없는 순수 HTML/CSS/JS라서 GitHub Pages에 그대로 올라가고, Vercel에 올리면 서버 AI까지 함께 동작합니다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 페이지 본문 (러키 슬롯 스테이지 · 미의 여정 4단계 · AI 앰배서더) |
| `styles.css` | 페이지 스타일 (스테이지: 에스프레소·샴페인 골드 / 본문: 포슬린 `#FAF7F2` · 샴페인 로즈 `#B87A68`) |
| `slot.js` | 인트로 슬롯 — 릴 3개, 잭팟 연출, 컨페티, 본문 열기/다시 돌리기 |
| `journey.js` | 미(美)의 여정 — 4단계 카드 · 이전/다음 · 해시 이동 |
| `assets/ceo-face.jpg` | 인트로 릴·프롤로그에 쓰는 대표 프로필 (정사각 크롭) |
| `kb.json` | **지식베이스 정본.** 확인된 사실만 담은 Q&A 30쌍 + 사실 15줄 |
| `kb.js` | `kb.json`을 브라우저에서 바로 쓰도록 만든 사본 (`./build-kb.sh`로 생성, 직접 수정 금지) |
| `widget.js` | AI 앰배서더 위젯 (서버 AI → 내 키 → 준비된 답변 순서) |
| `widget.css` | 위젯 스타일 (페이지와 독립) |
| `api/ask.js` | Vercel 서버 함수 — Gemini 호출, kb를 시스템 프롬프트로 사용 (의존성 0) |
| `build-kb.sh` | `kb.json` → `kb.js` 생성 |

## 실제로 켜는 3단계

1. **GitHub에 푸시** — 이미 이 저장소에 올라가 있습니다. (`main`)
2. **Vercel에서 이 저장소 Import** — <https://vercel.com/new> → `miraeboy-pr` 선택 → Framework Preset은 **Other**, 빌드 설정은 비워 둔 채 Deploy.
   - 그러면 정적 페이지와 `api/ask.js`가 함께 배포되고, 주소 `https://<프로젝트>.vercel.app`이 생깁니다.
3. **Settings → Environment Variables** 에 `GEMINI_API_KEY` 추가 → **Redeploy**.
   - 키는 <https://aistudio.google.com/apikey> 에서 무료로 발급합니다.
   - (선택) `GEMINI_MODEL` — 기본값 `gemini-2.5-flash`.

배포 후 `https://<프로젝트>.vercel.app` 으로 열면 위젯이 **같은 오리진의 `/api/ask`를 자동으로 잡아** 실제 AI로 답합니다. 따로 주소를 넣을 필요가 없습니다.

> **GitHub Pages는 정적 호스팅이라 서버 함수(`api/ask.js`)가 돌지 않습니다.**
> Pages 주소(`futureboy-tim.github.io/miraeboy-pr`)로 열면 위젯은 자동으로 「내 키 / 준비된 답변」 모드로 동작합니다.
> 실서비스는 **Vercel 도메인**을 쓰세요. Pages 주소는 정적 소개용으로도 그대로 쓸 수 있습니다.

## 앰배서더가 답하는 세 가지 길 (우선순위 순)

1. **서버 AI** — `POST /api/ask {question}` → `{answer}`. `GEMINI_API_KEY`가 없으면 서버는 `503 {error:"no_key"}`를 주고 위젯은 다음 길로 넘어갑니다.
2. **내 키(BYOK)** — 방문자가 위젯 ⚙ 에서 자기 Gemini 키를 넣으면 브라우저에서 `generativelanguage.googleapis.com`을 직접 호출합니다.
   - 키는 그 브라우저의 `localStorage`(`miraeboy_amb_gemini_key`)에만 저장되고, 화면에 다시 표시되지 않으며, 이 페이지 서버로 보내지 않습니다.
   - 잘못된 키면 안내를 띄우고 준비된 답변으로 폴백합니다.
3. **준비된 답변** — 서버도 키도 없을 때. `kb.js`의 키워드 매칭으로 답하고 배지는 「준비된 답변」입니다.

세 길 모두 **같은 kb**를 근거로 씁니다. kb에 없는 질문에는 「그건 제가 확인하지 못했습니다. mktcheatkey.com으로 문의해 주세요」로 답합니다.

## 지식베이스 고치기

1. `kb.json`만 수정합니다. (`facts` = 짧은 사실, `qa` = `{id, question, keywords, answer}` 평평한 배열)
2. `./build-kb.sh`를 실행하면 `kb.js`가 다시 생성됩니다.
3. 서버(`api/ask.js`)는 `kb.json`을 직접 읽으므로, Vercel은 Redeploy하면 반영됩니다.
4. 없는 사실은 넣지 않습니다. 모르는 질문은 `rules.unknown_answer`로 답합니다.

## 확인

```bash
# 서버 함수 (키 없음 → 503 no_key)
curl -s -X POST https://<프로젝트>.vercel.app/api/ask \
  -H 'Content-Type: application/json' -d '{"question":"경력이 어떻게 되나요?"}'

# 키가 있으면 → {"answer":"..."}
```

---

# 🪞 마법 거울 — 두 번째 메인 (`mirror.html`)

같은 저장소의 두 번째 메인 페이지입니다. 첫 화면(100svh)에는 **골드·샴페인 로즈 프레임의 마법 거울 무대만** 서고,
거울 진단을 마치기 전에는 소개서 본문이 열리지 않습니다. 진단이 끝나면 「거울의 진단」과
`이 디테일과 안목을 지닌 지원자의 미의 여정 보기` 버튼이 나타나고, 그 버튼으로 **미(美)의 여정**(4단계 · 결과물 갤러리 · AI 앰배서더)이 이어집니다.

- 라이브: <https://futureboy-tim.github.io/miraeboy-pr/mirror.html>
- 기존 `index.html`(럭키 슬롯 인트로)은 그대로이고, 여정 본문 마크업은 `index.html`과 같은 것을 그대로 씁니다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `mirror.html` | 마법 거울 메인 (거울 무대 · 거울의 진단 · 미의 여정) |
| `mirror.css` | 거울 무대·진단서 스타일 (에스프레소 `#0C0908` · 골드 `#C9A277` · 샴페인 로즈) |
| `mirror.js` | 카메라·업로드·샘플 · 스캔 연출 · 진단 생성(서버 AI → 내 키 → 거울 엔진) · 여정 열기 |
| `api/mirror.js` | Vercel 서버 함수 — Gemini Vision으로 사진을 읽어 진단서 JSON을 돌려줍니다 (의존성 0) |

## 얼굴을 넣는 세 가지 길

1. **거울에 비춰 진단하기** — `getUserMedia` 전면 카메라. 거울 안에서 실시간으로 비추고(좌우 반전) `찰칵 · 이 얼굴로 진단`으로 캡처합니다.
   권한 거부·카메라 없음·사용 중이면 그 이유를 거울 안에 안내하고 사진 업로드로 넘어가게 합니다.
2. **사진 올리기** — 파일 선택 또는 거울 위로 드래그앤드롭, 스크린샷 붙여넣기(Ctrl+V).
3. **샘플 얼굴로 바로 체험** — 카메라가 없는 자리에서 바로 시연할 때 쓰는 작은 버튼 하나. `assets/ceo-face.jpg`를 씁니다.

## 판정을 만드는 세 길 (우선순위 순)

1. **서버 AI** — `POST /api/mirror {image:"data:image/jpeg;base64,…", prompt:"…"}` → `{reading:{…}}`.
   Vercel에 이 저장소를 올리고 `GEMINI_API_KEY`를 넣으면 잡힙니다. 키가 없으면 `503 {error:"no_key"}`.
   ※ GitHub Pages(`*.github.io`)는 정적 호스팅이라 서버 함수가 없으므로, 이 경우 페이지는 `/api/mirror`를 부딪혀 보지 않고 곧장 다음 길로 내려갑니다(콘솔 404를 남기지 않기 위해서입니다). 다른 서버를 쓰려면 `window.MIRROR_SERVER = "https://…/api/mirror"` 한 줄을 `mirror.js` 앞에 넣으면 됩니다.
2. **내 키(BYOK)** — 거울 아래 `🔑 내 Gemini 키 연결` 토글에 방문자가 자기 Gemini 키(Google AI Studio 무료 티어)를 넣으면
   브라우저에서 `generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`로 사진을 직접 보내 문장을 받아옵니다.
   키는 그 브라우저의 `localStorage`(`miraeboy_mirror_gemini_key`)에만 저장되고 페이지 서버로 보내지 않습니다.
   키를 연결하면 사진이 Google Gemini로 전송된다는 점을 패널 안에 적어 두었습니다.
3. **거울 엔진** — 서버도 키도 없을 때. 업로드된 사진을 캔버스로 읽어 **밝기·색온도·결의 고른 정도·명암 폭·대칭·눈가/입가 대비·생기**를 실제로 재고,
   그 수치에서 사진마다 다른 점수·문구를 만듭니다. 정적 호스팅에서도 그대로 동작합니다.

세 길 모두 **「혹시 ○○세 아니세요?」 인상 연령**(추정 나이에서 10~13세 낮춘 값, 최소 21세)과 **여섯 항목의 근거**를 냅니다.
화면에는 나이를 깎았다는 표시 없이 그 한 나이만 나가고, 문장에 비교·감산 표현이 섞이면 클라이언트가 그 칸을 거울 엔진 문장으로 바꿔 끼웁니다.
서버·내 키 응답이 비었거나 형식이 어긋나면 조용히 거울 엔진 결과로 채웁니다.

## 확인

```bash
# 서버 함수 (키 없음 → 503 no_key)
curl -s -X POST https://<프로젝트>.vercel.app/api/mirror \
  -H 'Content-Type: application/json' -d '{"image":"data:image/jpeg;base64,/9j/4AAQ..."}'
```
