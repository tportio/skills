# progress-artifact

여러 Claude 세션이나 트랙으로 나눠 진행하는 작업의 현황판을 claude.ai Artifact 한 장으로 만들고 갱신하는 스킬입니다. 산출물 진행 막대, 구조도, 트랙별 카드(상태·세션·핸드오프), 읽는 사람이 할 일, 트랙별 타임라인을 보여 줍니다.

## 설치

```
/plugin marketplace add git@github.com:tportio/skills.git   # 최초 1회
/plugin install progress-artifact@tport-skills
```

> Private 레포라 SSH URL 로 추가합니다. tportio org 접근 권한과 GitHub 에 등록된 SSH 키가 필요합니다. 전체 플러그인 목록은 [루트 README](../../README.md) 참고.

## 왜 만들었나

한 프로젝트를 세션 여러 개가 나눠 맡으면, 지금 어디까지 왔는지를 세션마다 다른 모양의 문서로 적게 됩니다. 이 스킬은 페이지의 모양을 고정합니다. 백본(`index.html`·`style.css`·`render.js`)이 옆에 게시된 JSON 데이터를 읽어 페이지를 그리고, 세션은 자기 트랙의 데이터 파일만 고칩니다. 그래서 페이지마다 모양이 같고, 한 세션이 다른 트랙의 내용을 덮어쓰지 않습니다.

## 사용법

```
/progress-artifact <현황판 URL 또는 프로젝트 이름> [할 일]
```

자연어로 호출해도 됩니다.

| 요청 | 하는 일 |
|---|---|
| "이 프로젝트 현황판 만들어줘" | 백본과 예시 데이터를 복사해 새 페이지를 게시 |
| "현황판 업데이트해줘" | 자기 트랙 파일(`track-<letter>.json`)만 고쳐 다시 게시 |
| "현황판에 메모 넣어줘" | 자리가 없는 내용을 자유 섹션으로 추가 |
| "현황판 한국어로" | 영어 데이터 파일의 한국어 사본(`*.ko.json`)을 작성 |
| "현황판 업그레이드" | 페이지의 백본을 스킬의 최신 백본으로 교체 |

## 구성

| 파일 | 내용 |
|---|---|
| `SKILL.md` | 흐름과 작성 규칙 |
| `schema.md` | 데이터 필드 설명 |
| `index.html` · `style.css` · `render.js` · `backbone.json` | 백본. 페이지마다 고치지 않는다 |
| `tool.mjs` | 게시 전 검사(`check`), 한국어 사본 표시(`stamp`), 로컬 미리보기(`preview`) |
| `example/` | 모든 필드를 채운 예시 데이터 |
| `legacy-html.md` · `legacy-template.html` | 백본 이전에 HTML 한 장으로 만든 페이지를 갱신할 때만 사용 |

## 필요한 것

- claude.ai Artifact 를 파일 여러 개로 게시할 수 있는 Claude Code. 절차는 내장 `Artifact` 도구 기준으로 적혀 있습니다.
- Node.js. `tool.mjs` 는 내장 모듈만 사용하므로 `npm install` 은 필요 없습니다.
- 시각은 `YYYY-MM-DD HH:MM KST` 형식만 받습니다.
- 한국어 사본을 쓸 때 `korean-wording`·`fluent-korean` 스킬이 설치되어 있으면 함께 따릅니다. 없어도 동작합니다.

## 버전

플러그인 버전은 백본 버전(`backbone.json` 의 `version`)과 같은 값에서 시작합니다. 이미 게시된 페이지는 "현황판 업그레이드"를 요청할 때만 새 백본으로 바뀝니다.
