# 미래소년 자기 PR 샘플 페이지

이형진 · 미래소년 AI 마케팅 연구소의 **자기 PR 웹 + AI 앰배서더** 라이브 샘플.
2026-12-07 EDUCOS(청년취업사관학교 새싹 동대문캠퍼스) 수업 시연용으로 만들었습니다.
빌드 도구 없이 GitHub Pages에 그대로 올라가는 순수 HTML/CSS/JS입니다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 페이지 본문 (히어로 · 숫자 · 경로 · 작업물 · 3층 · 만든 방식 · 푸터) |
| `styles.css` | 페이지 스타일 (다크 네이비 `#0B1120` · 시안 `#38BDF8` · 앰버 `#F59E0B`) |
| `kb.json` | **지식베이스 정본.** 이형진/미래소년에 대해 확인된 사실만 담은 Q&A 27쌍 + 사실 14줄 |
| `kb.js` | `kb.json`을 브라우저에서 바로 쓰도록 만든 사본 (`./build-kb.sh`로 생성, 직접 수정 금지) |
| `widget.js` | AI 앰배서더 위젯 (런처 · 대화 · 칩 4개 · 서버 교체 지원) |
| `widget.css` | 위젯 스타일 (페이지와 독립) |
| `build-kb.sh` | `kb.json` → `kb.js` 생성 |

## 앰배서더를 진짜 AI로 바꾸는 방법

`widget.js` 맨 위 한 줄만 고치면 됩니다.

```js
var ASK_ENDPOINT = "https://내-서버주소/api/ask";   // null이면 내장 규칙 기반(시연 모드)
```

- 요청: `POST {question: "..."}` (JSON)
- 응답: `{answer: "..."}` (JSON) — `reply`, `text` 필드도 허용
- 주소가 없거나 호출이 12초 안에 실패하면 **내장 규칙 기반 답변으로 자동 폴백**하고 배지는 「시연 모드」로 돌아갑니다.
- 서버 응답을 받으면 배지가 「AI 응답」으로 바뀝니다.
- `window.CONFIG.askEndpoint`, `window.AMBASSADOR_ENDPOINT`, `<script data-endpoint="...">`로도 설정할 수 있습니다.

서버 함수는 `kb.json`을 그대로 읽어 프롬프트 근거로 쓰면 됩니다. `facts`는 짧은 사실 목록, `qa`는 `{id, question, keywords, answer}`의 평평한 배열입니다.

## 지식베이스 고치기

1. `kb.json`만 수정합니다.
2. `./build-kb.sh`를 실행하면 `kb.js`가 다시 생성됩니다.
3. 없는 사실은 절대 넣지 않습니다. 모르는 질문은 `rules.unknown_answer`(「그건 제가 지어내지 않습니다…」)로 답합니다.

## 배포

GitHub Pages(`main` 브랜치 `/root`)에 올라가 있습니다. 파일을 고쳐 push하면 1분 안에 반영됩니다.
