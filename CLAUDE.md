# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

ONDA 팀 공용 Claude Code 스킬 플러그인 마켓플레이스 (`tportio/skills`). Claude Code 플러그인 시스템을 통해 팀 전체가 공유하는 커스텀 스킬을 관리한다.

## 구조

- `.claude-plugin/marketplace.json` — 마켓플레이스 매니페스트. 모든 플러그인을 `plugins` 배열에 등록
- `.claude-plugin/plugin.json` — 루트 플러그인 메타데이터
- `plugins/<name>/` — 개별 플러그인 디렉토리
  - `.claude-plugin/plugin.json` — 플러그인 메타데이터
  - `skills/<skill-name>/SKILL.md` — 스킬 정의 (프롬프트, 허용 도구, 인수 힌트)
  - `skills/<skill-name>/` — 스킬에서 사용하는 스크립트/리소스

## 플러그인 추가 방법

1. `plugins/<name>/` 디렉토리 생성
2. `plugins/<name>/.claude-plugin/plugin.json` 작성 (name, description, version)
3. `plugins/<name>/skills/<skill>/SKILL.md` 작성 (frontmatter + 스킬 프롬프트)
4. `.claude-plugin/marketplace.json`의 `plugins` 배열에 등록

## 플러그인 릴리즈 체크리스트 (version bump)

플러그인 코드를 변경하고 release 의도("vX.Y.Z" 커밋 메시지)로 push할 때 **반드시 같은 commit에 포함**:

1. `plugins/<name>/.claude-plugin/plugin.json` — `version` bump + 기능/modifier 추가 시 `description` 동기화
2. `.claude-plugin/marketplace.json` — `plugins[<name>].version` bump + `description` 동기화
3. 코드 변경분과 함께 한 commit으로 묶어 push

**왜:** Claude Code는 두 metadata의 `version`을 보고 사용자 로컬 캐시(`~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`) 갱신 여부 판단. version 그대로면 코드 변경분이 절대 적용 안 된다. SKILL.md/CLAUDE.md 등 doc 변경도 같은 commit에 묶어 force-push 한 번으로 끝낸다.

## SKILL.md frontmatter 필수 필드

```yaml
---
name: <스킬 이름>
description: <한 줄 설명>
disable-model-invocation: false
argument-hint: "<사용 예시>"
allowed-tools: Bash, Read, Write, Edit, ...
---
```

## 현재 플러그인

- **onda-slides**: ONDA 공통 템플릿 기반 슬라이드(HTML + PDF) 생성. Puppeteer 스크린샷 → pdf-lib로 PDF 조합. modifier로 `simple`/`wide`/`dark`/`en`/`confidential` 모드 선택, 조합 가능(예: `simple+wide`). 런타임 의존성: `puppeteer`, `pdf-lib` (npm).
- **product-docs**: ONDA 제품 문서 레포(`tportio/product-docs`)에 문서 생성/업데이트 및 PR 자동 생성. 아무 tport 서브 레포에서나 실행 가능. 런타임 의존성 없음 (git, `gh` CLI 필요).
- **llm-wiki**: ONDA `product-docs` 위키 라이프사이클 (4개 스킬). `/query` — LLM Wiki 검색(읽기 전용). `/ingest` — 원천 자료(회의록·외부 문서 등) → 위키 통합. `/filing` — 대화 결과(비교표·인사이트) → 위키 문서 보존. `/lint` — 깨진 링크·고아 문서·INDEX 불일치 점검. 경로 자동 해석 (`$PRODUCT_DOCS_PATH` → `$TPORT_HOME` → 후보 경로 4개). 쓰기 스킬은 자동 commit 안 함.
- **aws-cost-ledger-entry**: 신규 AWS 자원 생성·확장 시 비용 대장 `인프라 변경 이력` 탭에 Apps Script 웹훅으로 한 행 기재. `hooks/hooks.json` 의 PostToolUse·Stop hook 이 Claude 가 실행한 생성 명령을 감지해 기재를 강제하고, PreToolUse hook 이 `Repo` 태그가 비었거나 `unmanaged`·회피 값인 대장 POST 를 보내기 전에 막는다(설치만 하면 켜짐). 런타임 의존성: `python3`, `curl`.
- **gemini-image**: 마크다운 글의 `[IMAGE]` 블록에서 Gemini API(Nano Banana)로 이미지 생성. 프롬프트 자동 보강, 인포그래픽/에디토리얼 자동 감지. 런타임 의존성: `google-genai`, `python-dotenv` (pip). `GEMINI_API_KEY` 필요.
- **progress-artifact**: 여러 Claude 세션·트랙으로 나눠 진행하는 작업의 현황판(claude.ai Artifact)을 만들고 갱신. 백본(`index.html`·`style.css`·`render.js`·`backbone.json`)이 옆에 게시된 JSON 데이터로 페이지를 그리고, 세션은 자기 트랙의 데이터 파일만 고친다. 구조도 아래 구성은 페이지마다 `layout` 으로 고르고, `layout` 을 가진 `progress.ko.json` 이 한국어 요약판이 된다(1.6.0). 백본을 고치면 `backbone.json` 의 `version` 과 플러그인 `version` 을 같은 commit 에서 올린다. 런타임 의존성: `node` (`tool.mjs`, 내장 모듈만 사용).
- **korean-wording**: 사람이 읽는 한국어 글의 단어 선택을 `SKILL.md` 의 표(쓰지 않는다 → 쓴다 · 검사 정규식 · 이유)에 맞춘다. 새 표현은 그 표에 한 줄로 추가한다. 런타임 의존성 없음.
