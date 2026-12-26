function escapeHtml(value = '') {
  const node = document.createElement('div');
  node.textContent = value;
  return node.innerHTML;
}

const CATEGORY_MARKERS = {
  한식: { symbol: '🍚', color: '#c96677ff' },
  중식: { symbol: '🥢', color: '#fa0404ff' },
  일식: { symbol: '🍣', color: '#56aed7ff' },
  양식: { symbol: '🍝', color: '#6047d1ff' },
  간식: { symbol: '🍰', color: '#74ec69ff' },
  분식: { symbol: '🍢', color: '#b3ec69ff' },
  아시아음식: { symbol: '🥘', color: '#3feb78ff' },
  치킨: { symbol: '🍗', color: '#c58d21' },
  패스트푸드: { symbol: '🍔', color: '#c84f36' },
  술집: { symbol: '🍺', color: '#ce9f40ff' },
  카페: { symbol: '☕', color: '#805c48' },
  샐러드: { symbol: '🥗', color: '#4d9a69' },
  퓨전요리: { symbol: '🍽️', color: '#507cc4' },
};

export function createMarkerImage(category, cache) {
  const style = CATEGORY_MARKERS[category] || { symbol: '🍽️', color: '#4d7f91' };
  const cacheKey = `${style.symbol}-${style.color}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="50" viewBox="0 0 42 50"><path fill="${style.color}" d="M21 1C10 1 2 9.3 2 19.6c0 14.1 19 29.4 19 29.4s19-15.3 19-29.4C40 9.3 32 1 21 1Z"/><circle cx="21" cy="19.5" r="14" fill="#fff"/><text x="21" y="25" text-anchor="middle" font-size="17">${style.symbol}</text></svg>`;
  const image = new kakao.maps.MarkerImage(
    `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    new kakao.maps.Size(27, 35),
    { offset: new kakao.maps.Point(21, 50) },
  );
  cache.set(cacheKey, image);
  return image;
}

export function createMarkerLabels(position, place, showRatings = true) {
  const reviewCount = place.reviewCount != null && place.reviewCount !== '' && Number.isFinite(Number(place.reviewCount))
    ? `리뷰 ${Number(place.reviewCount).toLocaleString('ko-KR')}건` : '리뷰 수 정보 없음';
  const ratingOverlay = showRatings && Number.isFinite(place.rating) && place.rating > 0
    ? new kakao.maps.CustomOverlay({
      position,
      content: `<span class="marker-rating" aria-label="평점 ${place.rating.toFixed(1)}점, ${reviewCount}">★ ${place.rating.toFixed(1)} · ${reviewCount}</span>`,
      yAnchor: 2.8,
      zIndex: 3,
    })
    : null;
  const nameOverlay = new kakao.maps.CustomOverlay({
    position,
    content: `<span class="marker-name">${escapeHtml(place.name)}</span>`,
    yAnchor: 0.75,
    zIndex: 3,
  });
  return { ratingOverlay, nameOverlay };
}

export function updateMarkerLabels(labels, map, level) {
  labels.ratingOverlay?.setMap(level <= 3 ? map : null);
  labels.nameOverlay.setMap(level <= 2 ? map : null);
}

export function createMarkerManager(map, onSelect, { showRatings = false } = {}) {
  const markers = new Map();
  const markerImages = new Map();
  const infoWindow = new kakao.maps.InfoWindow({ zIndex: 10 });
  const clusterer = new kakao.maps.MarkerClusterer({
    map,
    averageCenter: true,
    minLevel: 4,
    gridSize: 60,
  });

  function updateLabels() {
    const level = map.getLevel();
    markers.forEach((entry) => updateMarkerLabels(entry, map, level));
  }

  kakao.maps.event.addListener(map, 'zoom_changed', updateLabels);

  function clear() {
    clusterer.clear();
    markers.forEach(({ marker, ratingOverlay, nameOverlay }) => {
      marker.setMap(null);
      ratingOverlay?.setMap(null);
      nameOverlay.setMap(null);
    });
    markers.clear();
    infoWindow.close();
  }

  function open(place) {
    const entry = markers.get(place.id);
    if (!entry) return;
    const reviewCount = place.reviewCount != null && place.reviewCount !== '' && Number.isFinite(Number(place.reviewCount))
      ? `리뷰 ${Number(place.reviewCount).toLocaleString('ko-KR')}건` : '리뷰 수 정보 없음';
    const rating = place.rating ? `<span class="info-rating">★ ${place.rating.toFixed(2)} · ${reviewCount}</span>` : '';
    const category = escapeHtml(place.category || '카테고리 미분류');
    const content = `<div class="map-info"><strong>${escapeHtml(place.name)}</strong>${rating}<div class="map-info-meta"><span>${category}</span></div><p>${escapeHtml(place.address)}</p></div>`;
    infoWindow.setContent(content);
    infoWindow.open(map, entry.marker);
    const position = entry.marker.getPosition();
    map.setLevel(3, { anchor: position });
    map.panTo(position);
  }

  function render(places) {
    clear();
    places.forEach((place) => {
      const marker = new kakao.maps.Marker({
        position: new kakao.maps.LatLng(place.lat, place.lng),
        image: createMarkerImage(place.category, markerImages),
        title: place.name,
      });
      kakao.maps.event.addListener(marker, 'click', () => {
        open(place);
        onSelect?.(place);
      });
      const labels = createMarkerLabels(marker.getPosition(), place, showRatings);
      markers.set(place.id, { marker, place, ...labels });
    });
    clusterer.addMarkers([...markers.values()].map(({ marker }) => marker));
    updateLabels();
  }

  return { render, clear, open };
}
