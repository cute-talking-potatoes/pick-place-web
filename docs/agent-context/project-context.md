# 프로젝트 컨텍스트

> 오케스트레이터와 모든 에이전트가 작업 시작 전에 읽는 문서다. 사실만 짧게 유지하고, 바뀌면 바로 고친다.

## 개요

- 서비스 목적: 출사 장소 추천 서비스(Pick Place)의 웹 프론트엔드. 백엔드는 별도 저장소 `pick-place-api`(Spring Boot)
- 주요 사용자:
- 현재 상태: 화면은 `src/app/data/`의 목업 데이터로 동작하며, 백엔드 API 연동은 아직 없다. 화면 흐름은 `USER_FLOW.md` 참고

## 기술 스택

- 백엔드: 이 저장소에는 없음 (`pick-place-api`)
- 프론트엔드: React 19 (JavaScript/JSX, TypeScript 아님), Vite 6, React Router 7 (`createBrowserRouter`), Tailwind CSS 4, MUI 7 + Radix UI, 패키지 매니저: npm
- DB: 이 저장소에는 없음
- 실행 환경: Docker 설정 없음

## 디렉토리 구조

- 백엔드: 없음
- 프론트엔드: `src/routes.js`(라우트), `src/app/pages/`(페이지), `src/app/components/`(공통 컴포넌트, `ui/`는 UI 프리미티브), `src/app/context/`, `src/app/utils/`, `src/app/data/`(목업 데이터), `src/styles/`
- DB 마이그레이션: 없음

## 명령

에이전트는 아래 명령을 그대로 실행한다.

- 백엔드 단위 테스트: 해당 없음
- 백엔드 통합 테스트: 해당 없음
- 백엔드 린트: 해당 없음
- 백엔드 빌드: 해당 없음
- API 계약 테스트: 없음
- 의존성 스캔: `npm audit --omit=dev`
- SAST: 없음
- 프론트엔드 테스트: 없음 (테스트 러너 미도입)
- 프론트엔드 린트: `npm run lint`
- 프론트엔드 빌드: `npm run build`

## 위험 경로

위험도 HIGH로 다룰 경로를 적는다.

- 인증·인가: `src/app/pages/LoginPage.jsx` (API 연동 시)
- 결제·정산: 없음
- 마이그레이션: 없음
- 기타:
