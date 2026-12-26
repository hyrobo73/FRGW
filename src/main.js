import './style.css';
import yangyangCoordinates from './data/favorite_restaurants_YYG.json';
import sokchoCoordinates from './data/favorite_restaurants_SKC.json';
import gangneungCoordinates from './data/favorite_restaurants_GNG.json';
import { createConfiguredMap, fitMapToPlaces, loadKakaoMaps } from './map.js';
import { findPlaceDetails } from './places.js';
import { createMarkerManager } from './markers.js';
import { setupRoadview } from './roadview.js';
import { getCurrentPosition, showCurrentPosition } from './geolocation.js';

const cityConfigs = {
  yangyang: { cityName: '양양군', coordinates: yangyangCoordinates, map: { center: { lat: 38.075, lng: 128.619 }, level: 9 } },
  sokcho: { cityName: '속초시', coordinates: sokchoCoordinates, map: { center: { lat: 38.207, lng: 128.591 }, level: 8 } },
  gangneung: { cityName: '강릉시', coordinates: gangneungCoordinates, map: { center: { lat: 37.7519, lng: 128.8761 }, level: 9 } },
};
const appConfig = cityConfigs[document.documentElement.dataset.city] || cityConfigs.yangyang;

const elements = {
  map: document.querySelector('#map'),
  list: document.querySelector('#restaurant-list'),
  status: document.querySelector('#status'),
  count: document.querySelector('#result-count'),
  resultLabel: document.querySelector('#result-label'),
  searchForm: document.querySelector('#search-form'),
  searchInput: document.querySelector('#search-input'),
  sortOrder: document.querySelector('#sort-order'),
  minReviews: document.querySelector('#min-reviews'),
  locationButton: document.querySelector('#location-button'),
  mobileListButton: document.querySelector('#mobile-list-button'),
  mobileListClose: document.querySelector('#mobile-list-close'),
  listDragHandle: document.querySelector('#list-drag-handle'),
  sidebar: document.querySelector('.sidebar'),
  mapShell: document.querySelector('.map-shell'),
  categoryTabs: [...document.querySelectorAll('#category-tabs button')],
  mapTypeButtons: [...document.querySelectorAll('#map-type-buttons button')],
  dialog: document.querySelector('#place-dialog'),
  dialogClose: document.querySelector('#dialog-close'),
  dialogListButton: document.querySelector('#dialog-list-button'),
  dialogCategory: document.querySelector('#dialog-category'),
  dialogName: document.querySelector('#dialog-name'),
  dialogRating: document.querySelector('#dialog-rating'),
  dialogAddress: document.querySelector('#dialog-address'),
  dialogPhone: document.querySelector('#dialog-phone'),
  dialogPhoneRow: document.querySelector('#dialog-phone-row'),
  dialogHelp: document.querySelector('#dialog-help'),
  dialogLink: document.querySelector('#dialog-kakao-link'),
  reviewFrame: document.querySelector('#review-frame'),
  reviewBack: document.querySelector('#review-back'),
  reviewExternal: document.querySelector('.review-external'),
  dialogDragHandle: document.querySelector('#dialog-drag-handle'),
};

const state = {
  allPlaces: [],
  filteredPlaces: [],
  visiblePlaces: [],
  category: '전체',
  query: '',
  sortOrder: 'rating',
  minReviews: 0,
  map: null,
  markerManager: null,
  roadview: null,
  locationMarker: null,
  selectedPlaceId: null,
  detailRequestId: 0,
};

let mapLocationButton;
let mapZoomSlider;
let mapControlStack;
let dialogDrag = null;
let listDrag = null;
let cancelPendingMapFit = null;

function isMobileLayout() {
  return window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1366px)').matches;
}

function closePlacePanel() {
  elements.dialog.hidden = true;
  elements.dialog.classList.remove('is-open', 'is-dragging', 'showing-reviews');
  elements.reviewFrame.removeAttribute('src');
  state.selectedPlaceId = null;
  state.detailRequestId += 1;
  dialogDrag = null;
  syncMapControlsWithPanels();
}

function syncMapControlsWithPanels() {
  const openPanel = elements.dialog.classList.contains('is-open')
    ? elements.dialog
    : elements.sidebar.classList.contains('is-open') ? elements.sidebar : null;
  if (!isMobileLayout() || !openPanel) {
    elements.mapShell.classList.remove('has-place-sheet');
    elements.mapShell.style.removeProperty('--sheet-offset');
    return;
  }
  elements.mapShell.classList.add('has-place-sheet');
  elements.mapShell.style.setProperty('--sheet-offset', `${openPanel.getBoundingClientRect().height}px`);
}

function escapeHtml(value = '') {
  const node = document.createElement('div');
  node.textContent = value;
  return node.innerHTML;
}

function setStatus(message = '', type = '') {
  elements.status.textContent = message;
  elements.status.className = `status${type ? ` status--${type}` : ''}`;
  elements.status.hidden = !message;
}

function setMobileListOpen(isOpen) {
  elements.sidebar.classList.toggle('is-open', isOpen);
  if (!isOpen) elements.sidebar.classList.remove('is-dragging');
  elements.mobileListButton.setAttribute('aria-expanded', String(isOpen));
  elements.mobileListClose.setAttribute('aria-expanded', String(isOpen));
  requestAnimationFrame(syncMapControlsWithPanels);
}

function selectListItem(place) {
  const item = elements.list.querySelector(`[data-id="${CSS.escape(place.id)}"]`);
  if (!item) return;
  elements.list.querySelector('.is-selected')?.classList.remove('is-selected');
  item.classList.add('is-selected');
  item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function createListItem(place, index) {
  const item = document.createElement('li');
  item.className = 'restaurant-card';
  item.dataset.id = place.id;
  const safeName = escapeHtml(place.name);
  const safeAddress = escapeHtml(place.address || '주소 정보 없음');
  const meta = escapeHtml([place.category, place.phone].filter(Boolean).join(' · '));
  const reviewCount = Number(place.reviewCount);
  const reviewLabel = place.reviewCount != null && place.reviewCount !== '' && Number.isFinite(reviewCount)
    ? `리뷰 ${reviewCount.toLocaleString('ko-KR')}건` : '리뷰 수 정보 없음';
  item.innerHTML = `
    <button type="button" aria-label="${safeName} ${isMobileLayout() ? '카카오맵 리뷰 보기' : '상세정보 보기'}">
      <span class="rank">${String(index + 1).padStart(2, '0')}</span>
      <span class="card-content">
        <span class="card-top"><strong>${safeName}</strong><span class="rating"><span aria-hidden="true">★</span> ${place.rating.toFixed(2)}<span class="review-count">${reviewLabel}</span></span></span>
        <span class="address">${safeAddress}</span>
        <span class="category">${meta}</span>
      </span>
      <span class="arrow" aria-hidden="true">→</span>
    </button>`;
  item.querySelector('button').addEventListener('click', () => {
    state.markerManager.open(place);
    if (isMobileLayout()) {
      openPlaceDialog(place);
      showReviewsForPlace(place);
      setMobileListOpen(false);
      return;
    }
    handlePlaceSelect(place);
  });
  return item;
}

function updatePlacesInView() {
  const bounds = state.map.getBounds();
  const center = state.map.getCenter();
  const distance = (place) => {
    const radians = Math.PI / 180;
    const latDelta = (place.lat - center.getLat()) * radians;
    const lngDelta = (place.lng - center.getLng()) * radians;
    return Math.sin(latDelta / 2) ** 2 + Math.cos(center.getLat() * radians)
      * Math.cos(place.lat * radians) * Math.sin(lngDelta / 2) ** 2;
  };
  state.visiblePlaces = state.filteredPlaces.filter((place) =>
    bounds.contain(new kakao.maps.LatLng(place.lat, place.lng)));
  state.visiblePlaces.sort((a, b) => {
    if (state.sortOrder === 'distance') return distance(a) - distance(b);
    if (state.sortOrder === 'reviews') return (Number(b.reviewCount) || 0) - (Number(a.reviewCount) || 0) || b.rating - a.rating;
    return b.rating - a.rating || (Number(b.reviewCount) || 0) - (Number(a.reviewCount) || 0);
  });
  elements.list.replaceChildren(...state.visiblePlaces.map(createListItem));
  elements.count.textContent = `${state.visiblePlaces.length}곳`;
  if (!state.visiblePlaces.length) setStatus('현재 지도 영역에 조건에 맞는 맛집이 없어요.', 'empty');
  else setStatus();
}

function renderPlaces(places, { fit = true } = {}) {
  cancelPendingMapFit?.();
  cancelPendingMapFit = null;
  state.filteredPlaces = places;
  state.markerManager.render(places);
  state.roadview?.setPlaces(places);
  if (fit) cancelPendingMapFit = fitMapToPlaces(state.map, places);
  updatePlacesInView();
}

function applyFilters({ fit = true } = {}) {
  const normalizeSearchText = (value = '') => value
    .normalize('NFKC')
    .toLocaleLowerCase('ko-KR')
    .replace(/[\s\p{P}\p{S}]/gu, '');
  const queryTokens = state.query.trim().split(/\s+/).filter(Boolean).map(normalizeSearchText);
  const places = state.allPlaces.filter((place) => {
    const categoryMatches = state.category === '전체' || place.category === state.category;
    const name = normalizeSearchText(place.name);
    const address = normalizeSearchText(place.address);
    const kakaoCategory = normalizeSearchText(place.kakaoCategory);
    const lotAddress = normalizeSearchText(place.lotAddress);
    const queryMatches = queryTokens.every((token) => !token
      || name.includes(token)
      || address.includes(token)
      || kakaoCategory.includes(token)
      || lotAddress.includes(token));
    const reviewsMatch = state.minReviews === 0 || (place.reviewCount != null && place.reviewCount !== ''
      && Number(place.reviewCount) >= state.minReviews);
    return categoryMatches && queryMatches && reviewsMatch;
  });
  elements.resultLabel.textContent = state.query ? `${state.category} · “${state.query}”` : `${state.category} 맛집`;
  renderPlaces(places, { fit });
}

function updateDialog(place, { preserveReviewView = false } = {}) {
  if (!preserveReviewView) {
    elements.dialog.classList.remove('showing-reviews');
    elements.reviewFrame.removeAttribute('src');
  }
  elements.dialog.dataset.category = place.category || '전체';
  elements.dialogCategory.textContent = place.category || '음식점';
  elements.dialogName.textContent = place.name;
  const reviewCount = place.reviewCount != null && place.reviewCount !== '' && Number.isFinite(Number(place.reviewCount))
    ? `리뷰 ${Number(place.reviewCount).toLocaleString('ko-KR')}건` : '리뷰 수 정보 없음';
  elements.dialogRating.textContent = `${place.rating?.toFixed(2) || '정보 없음'} · ${reviewCount}`;
  elements.dialogAddress.textContent = place.address || '주소 정보 없음';
  elements.dialogPhone.textContent = place.phone || '';
  elements.dialogPhoneRow.hidden = !place.phone;
  elements.dialogLink.href = place.url || `https://map.kakao.com/link/search/${encodeURIComponent(place.name)}`;
}

async function openPlaceDialog(place) {
  state.selectedPlaceId = place.id;
  const requestId = ++state.detailRequestId;
  const hadPlaceUrl = Boolean(getKakaoPlaceUrl(place));
  elements.dialogDragHandle.setAttribute('aria-label', isMobileLayout() ? '상세 패널 크기 조절' : '음식점 정보창 이동: 방향키 사용');
  updateDialog(place);
  elements.dialog.style.removeProperty('--sheet-height');
  elements.dialog.classList.remove('is-dragging');
  elements.dialogHelp.textContent = place.url
    ? '카카오 평점과 방문자 리뷰는 카카오맵 상세 페이지에서 확인할 수 있어요.'
    : '카카오맵 장소 정보를 확인하고 있어요…';
  elements.dialog.hidden = false;
  elements.dialog.classList.add('is-open');
  requestAnimationFrame(syncMapControlsWithPanels);
  if (place.url && place.phone) return;

  try {
    const details = await findPlaceDetails(place);
    if (requestId !== state.detailRequestId || state.selectedPlaceId !== place.id) return;
    Object.assign(place, details);
    updateDialog(place, { preserveReviewView: true });
    if (!hadPlaceUrl && getKakaoPlaceUrl(place) && elements.dialog.classList.contains('showing-reviews')) {
      showReviewsForPlace(place);
    }
    elements.dialogHelp.textContent = '카카오 평점과 방문자 리뷰는 카카오맵 상세 페이지에서 확인할 수 있어요.';
  } catch {
    if (requestId !== state.detailRequestId) return;
    elements.dialogHelp.textContent = '장소 상세정보를 불러오지 못했어요. 카카오맵 검색 결과에서 확인해 주세요.';
  }
}

function handlePlaceSelect(place) {
  selectListItem(place);
  openPlaceDialog(place);
  showReviewsForPlace(place);
}

function getKakaoPlaceUrl(place) {
  if (place.kakaoId) return `https://place.map.kakao.com/${encodeURIComponent(place.kakaoId)}`;
  if (place.url?.includes('place.map.kakao.com')) return place.url.replace(/^http:/, 'https:');
  return '';
}

function showReviewsForPlace(place) {
  const reviewUrl = getKakaoPlaceUrl(place) || elements.dialogLink.href;
  elements.reviewFrame.src = reviewUrl;
  elements.reviewExternal.href = reviewUrl;
  elements.reviewBack.textContent = isMobileLayout() ? '목록보기' : '맛집 정보로';
  elements.dialog.classList.add('showing-reviews');
  requestAnimationFrame(syncMapControlsWithPanels);
}

function showReviews(event) {
  event.preventDefault();
  const place = state.allPlaces.find((item) => item.id === state.selectedPlaceId);
  if (place) showReviewsForPlace(place);
}

async function loadRestaurants() {
  if (!appConfig.coordinates.restaurants?.length) {
    throw new Error(`${appConfig.cityName} 음식점 좌표 데이터가 없습니다.`);
  }
  state.allPlaces = appConfig.coordinates.restaurants;
  applyFilters();
}

function bindEvents() {
  elements.sortOrder.addEventListener('change', () => {
    state.sortOrder = elements.sortOrder.value;
    updatePlacesInView();
  });
  elements.minReviews.addEventListener('change', () => {
    state.minReviews = Math.max(0, Number(elements.minReviews.value) || 0);
    applyFilters({ fit: false });
  });
  const categoryTabs = document.querySelector('#category-tabs');
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((type) => {
    categoryTabs.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
  });
  elements.categoryTabs.forEach((tab) => tab.addEventListener('click', () => {
    state.category = tab.dataset.category;
    elements.mapShell.dataset.theme = state.category;
    document.documentElement.dataset.theme = state.category;
    elements.categoryTabs.forEach((candidate) => {
      const active = candidate === tab;
      candidate.classList.toggle('is-active', active);
      candidate.setAttribute('aria-pressed', String(active));
    });
    applyFilters({ fit: false });
  }));

  elements.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.query = elements.searchInput.value.trim();
    applyFilters();
  });
  elements.searchInput.addEventListener('search', () => {
    state.query = elements.searchInput.value.trim();
    applyFilters();
  });

  const locateCurrentPosition = async () => {
    elements.locationButton.disabled = true;
    if (mapLocationButton) mapLocationButton.disabled = true;
    setStatus('현재 위치를 확인하고 있어요…');
    try {
      const position = await getCurrentPosition();
      state.locationMarker = showCurrentPosition(state.map, position, state.locationMarker);
      const accuracyText = position.accuracy ? ` (정확도 약 ${Math.round(position.accuracy)}m)` : '';
      setStatus(`현재 위치로 이동했어요.${accuracyText}`, 'notice');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      elements.locationButton.disabled = false;
      if (mapLocationButton) mapLocationButton.disabled = false;
    }
  };
  elements.locationButton.addEventListener('click', locateCurrentPosition);
  mapLocationButton?.addEventListener('click', locateCurrentPosition);
  elements.mapShell.querySelector('[data-zoom-in]').addEventListener('click', () => state.map.setLevel(Math.max(1, state.map.getLevel() - 1)));
  elements.mapShell.querySelector('[data-zoom-out]').addEventListener('click', () => state.map.setLevel(Math.min(14, state.map.getLevel() + 1)));
  mapZoomSlider.addEventListener('input', () => state.map.setLevel(Number(mapZoomSlider.value)));
  kakao.maps.event.addListener(state.map, 'zoom_changed', () => {
    mapZoomSlider.value = String(state.map.getLevel());
  });
  kakao.maps.event.addListener(state.map, 'idle', updatePlacesInView);

  elements.mobileListButton.addEventListener('click', () => setMobileListOpen(true));
  elements.mobileListClose.addEventListener('click', () => setMobileListOpen(false));
  const finishListDrag = (event) => {
    if (!listDrag || event.pointerId !== listDrag.pointerId) return;
    const heightRatio = elements.sidebar.getBoundingClientRect().height / window.innerHeight;
    const snapRatio = heightRatio < 0.43 ? 0.34 : heightRatio < 0.59 ? 0.52 : 0.66;
    elements.sidebar.style.setProperty('--list-sheet-height', `${snapRatio * 100}dvh`);
    elements.sidebar.classList.remove('is-dragging');
    syncMapControlsWithPanels();
    if (elements.listDragHandle.hasPointerCapture(event.pointerId)) {
      elements.listDragHandle.releasePointerCapture(event.pointerId);
    }
    listDrag = null;
  };
  elements.listDragHandle.addEventListener('pointerdown', (event) => {
    if (!isMobileLayout() || !elements.sidebar.classList.contains('is-open') || event.button !== 0) return;
    event.preventDefault();
    listDrag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: elements.sidebar.getBoundingClientRect().height,
    };
    elements.sidebar.classList.add('is-dragging');
    elements.listDragHandle.setPointerCapture(event.pointerId);
  });
  elements.listDragHandle.addEventListener('pointermove', (event) => {
    if (!listDrag || event.pointerId !== listDrag.pointerId) return;
    event.preventDefault();
    const minHeight = window.innerHeight * 0.3;
    const maxHeight = window.innerHeight * 0.66;
    const height = Math.max(minHeight, Math.min(maxHeight, listDrag.startHeight + listDrag.startY - event.clientY));
    elements.sidebar.style.setProperty('--list-sheet-height', `${height}px`);
    syncMapControlsWithPanels();
  });
  elements.listDragHandle.addEventListener('pointerup', finishListDrag);
  elements.listDragHandle.addEventListener('pointercancel', finishListDrag);
  elements.listDragHandle.addEventListener('keydown', (event) => {
    if (!isMobileLayout() || !elements.sidebar.classList.contains('is-open') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const currentRatio = elements.sidebar.getBoundingClientRect().height / window.innerHeight;
    const nextRatio = event.key === 'ArrowUp'
      ? (currentRatio < 0.43 ? 0.52 : 0.66)
      : (currentRatio > 0.59 ? 0.52 : 0.34);
    elements.sidebar.style.setProperty('--list-sheet-height', `${nextRatio * 100}dvh`);
    syncMapControlsWithPanels();
  });
  elements.mapTypeButtons.forEach((button) => button.addEventListener('click', () => {
    const mapType = button.dataset.mapType === 'HYBRID' ? kakao.maps.MapTypeId.HYBRID : kakao.maps.MapTypeId.ROADMAP;
    state.map.setMapTypeId(mapType);
    elements.mapTypeButtons.forEach((candidate) => {
      const active = candidate === button;
      candidate.classList.toggle('is-active', active);
      candidate.setAttribute('aria-pressed', String(active));
    });
  }));
  elements.dialogClose.addEventListener('click', closePlacePanel);
  elements.dialogListButton.addEventListener('click', () => {
    closePlacePanel();
    setMobileListOpen(true);
  });
  elements.dialogLink.addEventListener('click', showReviews);
  elements.reviewBack.addEventListener('click', () => {
    if (isMobileLayout()) {
      closePlacePanel();
      setMobileListOpen(true);
      return;
    }
    elements.reviewFrame.removeAttribute('src');
    elements.dialog.classList.remove('showing-reviews');
    requestAnimationFrame(syncMapControlsWithPanels);
  });
  elements.dialog.addEventListener('click', (event) => {
    if (!isMobileLayout() && event.target === elements.dialog) closePlacePanel();
  });
  const moveDialog = (centerX, centerY) => {
    const rect = elements.dialog.getBoundingClientRect();
    const halfWidth = Math.min(rect.width / 2, window.innerWidth / 2);
    const halfHeight = Math.min(rect.height / 2, window.innerHeight / 2);
    elements.dialog.style.setProperty('--dialog-x', `${Math.max(halfWidth, Math.min(window.innerWidth - halfWidth, centerX))}px`);
    elements.dialog.style.setProperty('--dialog-y', `${Math.max(halfHeight, Math.min(window.innerHeight - halfHeight, centerY))}px`);
  };
  const finishDialogDrag = (event) => {
    if (!dialogDrag || event.pointerId !== dialogDrag.pointerId) return;
    if (dialogDrag.mobile) {
      const currentHeight = elements.dialog.getBoundingClientRect().height;
      const heightRatio = currentHeight / window.innerHeight;
      const snapRatio = heightRatio < 0.48 ? 0.34 : heightRatio < 0.8 ? 0.62 : 1;
      elements.dialog.style.setProperty('--sheet-height', `${snapRatio * 100}dvh`);
    }
    elements.dialog.classList.remove('is-dragging');
    syncMapControlsWithPanels();
    if (elements.dialogDragHandle.hasPointerCapture(event.pointerId)) {
      elements.dialogDragHandle.releasePointerCapture(event.pointerId);
    }
    dialogDrag = null;
  };
  elements.dialogDragHandle.addEventListener('pointerdown', (event) => {
    if (!elements.dialog.classList.contains('is-open') || event.button !== 0) return;
    event.preventDefault();
    const rect = elements.dialog.getBoundingClientRect();
    dialogDrag = {
      pointerId: event.pointerId,
      mobile: isMobileLayout(),
      startX: event.clientX,
      startY: event.clientY,
      startHeight: rect.height,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
    };
    elements.dialog.classList.add('is-dragging');
    elements.dialogDragHandle.setPointerCapture(event.pointerId);
  });
  elements.dialogDragHandle.addEventListener('pointermove', (event) => {
    if (!dialogDrag || event.pointerId !== dialogDrag.pointerId) return;
    event.preventDefault();
    if (!dialogDrag.mobile) {
      moveDialog(dialogDrag.centerX + event.clientX - dialogDrag.startX, dialogDrag.centerY + event.clientY - dialogDrag.startY);
      return;
    }
    const minHeight = window.innerHeight * 0.3;
    const maxHeight = window.innerHeight;
    const height = Math.max(minHeight, Math.min(maxHeight, dialogDrag.startHeight + dialogDrag.startY - event.clientY));
    elements.dialog.style.setProperty('--sheet-height', `${height}px`);
    syncMapControlsWithPanels();
  });
  elements.dialogDragHandle.addEventListener('pointerup', finishDialogDrag);
  elements.dialogDragHandle.addEventListener('pointercancel', finishDialogDrag);
  elements.dialogDragHandle.addEventListener('keydown', (event) => {
    if (!elements.dialog.classList.contains('is-open')) return;
    if (!isMobileLayout()) {
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const rect = elements.dialog.getBoundingClientRect();
      moveDialog(rect.left + rect.width / 2 + direction[0] * 20, rect.top + rect.height / 2 + direction[1] * 20);
      return;
    }
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const currentRatio = elements.dialog.getBoundingClientRect().height / window.innerHeight;
    const nextRatio = event.key === 'ArrowUp'
      ? (currentRatio < 0.48 ? 0.62 : 1)
      : (currentRatio > 0.8 ? 0.62 : 0.34);
    elements.dialog.style.setProperty('--sheet-height', `${nextRatio * 100}dvh`);
    syncMapControlsWithPanels();
  });
  window.addEventListener('resize', () => {
    if (isMobileLayout() || !elements.dialog.classList.contains('is-open') || !elements.dialog.style.getPropertyValue('--dialog-x')) return;
    const rect = elements.dialog.getBoundingClientRect();
    moveDialog(rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
}

async function initialize() {
  try {
    await loadKakaoMaps(import.meta.env.VITE_KAKAO_MAP_API_KEY);
    state.map = createConfiguredMap(elements.map, appConfig.map);
    state.roadview = setupRoadview(state.map, elements.mapShell);
    mapControlStack = document.createElement('div');
    mapControlStack.className = 'map-control-stack';
    mapControlStack.innerHTML = '<div class="map-zoom-control" role="group" aria-label="지도 축척 조절"><button type="button" data-zoom-in aria-label="지도 확대">+</button><input type="range" min="1" max="14" step="1" aria-label="지도 축척" /><button type="button" data-zoom-out aria-label="지도 축소">−</button></div>';
    mapLocationButton = document.createElement('button');
    mapLocationButton.type = 'button';
    mapLocationButton.className = 'map-location-control';
    mapLocationButton.title = '현재 위치로 이동';
    mapLocationButton.setAttribute('aria-label', '현재 위치로 이동');
    mapLocationButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5"></circle><circle cx="12" cy="12" r="2"></circle><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"></path></svg>';
    mapControlStack.append(mapLocationButton);
    elements.mapShell.append(mapControlStack);
    mapZoomSlider = mapControlStack.querySelector('input[type="range"]');
    mapZoomSlider.value = String(appConfig.map.level);
    state.markerManager = createMarkerManager(state.map, handlePlaceSelect, { showRatings: true });
    bindEvents();
    await loadRestaurants();
  } catch (error) {
    setStatus(error.message, 'error');
    elements.count.textContent = '설정 필요';
    elements.map.innerHTML = '<div class="map-error"><strong>지도를 표시할 수 없어요.</strong><p>.env 파일에 Kakao JavaScript 키를 설정해 주세요.</p></div>';
  }
}

initialize();
