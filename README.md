# 강원도 맛집지도

양양군 맛집 172곳, 속초시 맛집 481곳, 강릉시 맛집 691곳을 지도에서 검색하고 카테고리별로 살펴볼 수 있습니다.

## 실행

Node.js와 npm을 설치한 뒤 `npm install`, `npm run dev`를 실행하세요. `.env.example`을 참고해 `.env`에 Kakao Maps JavaScript 키를 설정하고 Kakao Developers에 실행할 사이트 도메인을 등록해야 합니다. 배포용 파일은 `npm run build`로 생성합니다.

## 데이터 갱신

양양 CSV를 수정한 후 다음 명령으로 JSON을 다시 생성합니다.

```bash
python scripts/convert_favorite_restaurants.py 맛집정보/favorite_restaurants_YYG.csv src/data/favorite_restaurants_YYG.json
```

홈 화면의 맛집 수는 `index.html`에서도 갱신하세요. 속초와 강릉 데이터는 같은 변환 명령에서 입력과 출력 파일명을 각각 `favorite_restaurants_SKC`, `favorite_restaurants_GNG`로 바꿔 갱신합니다.
