# 저장소 기여 지침

## 프로젝트 구조와 모듈

이 프로젝트는 Vite 기반 강원도 맛집지도입니다. `index.html`은 지역 선택 화면이며 `resto_YYG.html`은 양양 지도입니다. 두 페이지는 `vite.config.js`에 빌드 진입점으로 등록되어 있습니다. `src/main.js`는 지도 초기화와 검색·필터·목록을 담당하며, `src/map.js`, `markers.js`, `places.js`, `roadview.js`, `geolocation.js`는 관련 기능을 나누어 구현합니다. 스타일은 `src/style.css`와 `src/gangwon.css`에 있습니다. 원본 CSV는 `맛집정보/`, 변환된 JSON은 `src/data/`, 변환 스크립트는 `scripts/`에 있습니다. `resto_GJU.html` 등 경기도 파일은 참고용이며 현재 빌드 대상이 아닙니다.

## 개발 및 빌드 명령

- `npm install`: `package.json`에 정의된 의존성을 설치합니다.
- `npm run dev`: 로컬 Vite 개발 서버를 실행합니다.
- `npm run build`: 활성 페이지를 `dist/`에 빌드합니다.
- `npm run preview`: 빌드 결과를 로컬에서 확인합니다.
- `python scripts/convert_favorite_restaurants.py 맛집정보/favorite_restaurants_YYG.csv src/data/favorite_restaurants_YYG.json`: 양양 CSV를 JSON으로 변환합니다. 맛집 수가 바뀌면 홈 화면의 숫자도 수정합니다.

## 코드 스타일과 이름 규칙

UTF-8을 사용하고 한글 텍스트가 깨지지 않도록 합니다. 기존 코드에 맞춰 JavaScript·HTML·CSS는 두 칸, Python은 네 칸으로 들여씁니다. JavaScript는 ES 모듈과 camelCase, Python은 snake_case를 사용합니다. 지역 데이터는 `favorite_restaurants_<코드>.csv`와 같은 이름의 JSON으로 관리하고, 지도 페이지는 `resto_<코드>.html` 형식으로 작성합니다. 별도로 설정된 포매터나 린터는 없습니다.

## 검증 지침

현재 자동화 테스트와 커버리지 기준은 없습니다. 변경 후 `npm run build`를 실행하고 영향을 받는 화면을 브라우저에서 확인합니다. 지도 기능을 변경했다면 검색, 카테고리 필터, 마커, 모바일 화면과 로드뷰 중 해당 기능을 확인합니다. 데이터를 변경했다면 CSV와 JSON의 건수, 좌표와 링크를 확인합니다.

## 커밋과 풀 리퀘스트

현재 확인 가능한 Git 기록에는 `first commit`만 있어 정해진 메시지 관례는 없습니다. 변경 내용을 간결하게 설명하는 커밋 제목을 사용합니다. 풀 리퀘스트에는 변경 목적과 검증 결과를 적고 관련 이슈를 연결하며, 화면 변경 시 스크린샷을 첨부합니다. 누락된 데이터나 검증하지 못한 지도 기능도 명시합니다.

## 환경 설정

`.env.example`을 참고해 로컬 `.env`에 `VITE_KAKAO_MAP_API_KEY`를 설정하고, Kakao Developers에 개발 또는 배포 도메인을 등록합니다. API 키와 기타 비밀 정보는 커밋하지 않습니다.
