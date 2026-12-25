// Created: 2026-12-12 21:11:05 Asia/Seoul
import { createMarkerImage, createMarkerLabels, updateMarkerLabels } from './markers.js';

export function setupRoadview(map, shell) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'roadview-toggle';
  button.setAttribute('aria-label', '로드뷰 위치 선택');
  button.setAttribute('aria-pressed', 'false');
  button.title = '로드뷰';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="3"/><path d="M8 21v-6H6l2-6h8l2 6h-2v6m-4-6v6"/></svg><span>로드뷰</span>';
  shell.querySelector('#map-type-buttons').append(button);

  const panel = document.createElement('section');
  panel.className = 'roadview-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '로드뷰');
  panel.innerHTML = '<div class="roadview-canvas"></div><div class="roadview-minimap"><div class="roadview-minimap-canvas" aria-label="로드뷰 위치 지도"></div><div class="roadview-map-zoom" role="group" aria-label="작은 지도 확대 및 축소"><button type="button" data-minimap-zoom="in" aria-label="작은 지도 확대">+</button><button type="button" data-minimap-zoom="out" aria-label="작은 지도 축소">−</button></div><button type="button" class="roadview-resize" aria-label="작은 지도 크기 조절" title="드래그하거나 방향키로 지도 크기 조절"></button></div><div class="roadview-map-status" role="status" hidden></div><button type="button" class="roadview-close" aria-label="로드뷰 닫기">×</button>';
  shell.append(panel);

  const hint = document.createElement('div');
  hint.className = 'roadview-hint';
  hint.setAttribute('role', 'status');
  hint.hidden = true;
  shell.append(hint);

  const overlay = new kakao.maps.RoadviewOverlay();
  const client = new kakao.maps.RoadviewClient();
  let roadview;
  let miniMap;
  let directionOverlay;
  let directionIcon;
  let active = false;
  let requestId = 0;
  let places = [];
  let restaurantMarkers = [];
  const markerImages = new Map();
  const minimapElement = panel.querySelector('.roadview-minimap');
  const resizeHandle = panel.querySelector('.roadview-resize');
  const mapStatus = panel.querySelector('.roadview-map-status');

  panel.querySelectorAll('[data-minimap-zoom]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!miniMap) return;
      const delta = button.dataset.minimapZoom === 'in' ? -1 : 1;
      miniMap.setLevel(Math.max(1, Math.min(14, miniMap.getLevel() + delta)));
    });
  });

  function renderRestaurants() {
    restaurantMarkers.forEach(({ marker, ratingOverlay, nameOverlay }) => {
      marker.setMap(null);
      ratingOverlay?.setMap(null);
      nameOverlay.setMap(null);
    });
    restaurantMarkers = [];
    if (!miniMap) return;
    restaurantMarkers = places.map((place) => {
      const position = new kakao.maps.LatLng(place.lat, place.lng);
      const marker = new kakao.maps.Marker({
        map: miniMap,
        position,
        image: createMarkerImage(place.category, markerImages),
        title: place.name,
        clickable: false,
      });
      return { marker, ...createMarkerLabels(position, place) };
    });
    updateRestaurantLabels();
  }

  function updateRestaurantLabels() {
    const level = miniMap.getLevel();
    restaurantMarkers.forEach((entry) => updateMarkerLabels(entry, miniMap, level));
  }

  function resizeMinimap(width, height) {
    const bounds = panel.getBoundingClientRect();
    minimapElement.style.width = `${Math.max(100, Math.min(width, bounds.width - 20))}px`;
    minimapElement.style.height = `${Math.max(80, Math.min(height, bounds.height - 20))}px`;
    if (miniMap) {
      const center = miniMap.getCenter();
      miniMap.relayout();
      miniMap.setCenter(center);
    }
  }

  resizeHandle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const bounds = minimapElement.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    resizeHandle.setPointerCapture(event.pointerId);
    const move = (moveEvent) => resizeMinimap(bounds.width + moveEvent.clientX - startX, bounds.height + startY - moveEvent.clientY);
    const finish = () => {
      resizeHandle.removeEventListener('pointermove', move);
      resizeHandle.removeEventListener('pointerup', finish);
      resizeHandle.removeEventListener('pointercancel', finish);
    };
    resizeHandle.addEventListener('pointermove', move);
    resizeHandle.addEventListener('pointerup', finish);
    resizeHandle.addEventListener('pointercancel', finish);
  });
  resizeHandle.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const bounds = minimapElement.getBoundingClientRect();
    resizeMinimap(bounds.width + (event.key === 'ArrowRight' ? 10 : event.key === 'ArrowLeft' ? -10 : 0), bounds.height + (event.key === 'ArrowUp' ? 10 : event.key === 'ArrowDown' ? -10 : 0));
  });

  function syncPosition() {
    const position = roadview.getPosition();
    if (!position) return;
    directionOverlay.setPosition(position);
    miniMap.setCenter(position);
  }

  function syncDirection() {
    directionIcon.style.transform = `rotate(${roadview.getViewpoint().pan}deg)`;
  }

  function initializeRoadview(position) {
    miniMap = new kakao.maps.Map(panel.querySelector('.roadview-minimap-canvas'), { center: position, level: 3, draggable: true, scrollwheel: true });
    kakao.maps.event.addListener(miniMap, 'zoom_changed', updateRestaurantLabels);
    new kakao.maps.RoadviewOverlay().setMap(miniMap);
    const marker = document.createElement('div');
    marker.className = 'roadview-direction';
    marker.innerHTML = '<span class="roadview-direction-arrow"></span><span class="roadview-direction-dot"></span>';
    directionIcon = marker.querySelector('.roadview-direction-arrow');
    directionOverlay = new kakao.maps.CustomOverlay({ map: miniMap, position, content: marker, xAnchor: 0.5, yAnchor: 0.5, zIndex: 10 });
    renderRestaurants();
    roadview = new kakao.maps.Roadview(panel.querySelector('.roadview-canvas'));
    kakao.maps.event.addListener(roadview, 'init', () => { syncPosition(); syncDirection(); });
    kakao.maps.event.addListener(roadview, 'position_changed', syncPosition);
    kakao.maps.event.addListener(roadview, 'viewpoint_changed', syncDirection);
    kakao.maps.event.addListener(miniMap, 'click', (event) => {
      const selectedPosition = event.latLng;
      const currentRequest = ++requestId;
      mapStatus.textContent = '로드뷰를 찾고 있어요.';
      mapStatus.hidden = false;
      client.getNearestPanoId(selectedPosition, 50, (panoId) => {
        if (!active || panel.hidden || currentRequest !== requestId) return;
        if (panoId == null) {
          mapStatus.textContent = '로드뷰가 없습니다. 파란 도로를 선택해 주세요.';
          return;
        }
        mapStatus.hidden = true;
        roadview.setPanoId(panoId, selectedPosition);
      });
    });
  }

  function close() {
    active = false;
    requestId += 1;
    overlay.setMap(null);
    panel.hidden = true;
    hint.hidden = true;
    button.classList.remove('is-active');
    button.setAttribute('aria-pressed', 'false');
  }

  button.addEventListener('click', () => {
    if (active) return close();
    active = true;
    button.classList.add('is-active');
    button.setAttribute('aria-pressed', 'true');
    overlay.setMap(map);
    hint.textContent = '파란 도로를 선택하면 로드뷰가 열립니다.';
    hint.hidden = false;
  });
  panel.querySelector('.roadview-close').addEventListener('click', () => {
    requestId += 1;
    panel.hidden = true;
    hint.textContent = '파란 도로를 선택하면 로드뷰가 열립니다.';
  });


  kakao.maps.event.addListener(map, 'click', (event) => {
    if (!active) return;
    const position = event.latLng;
    const currentRequest = ++requestId;
    hint.textContent = '로드뷰를 찾고 있어요.';
    client.getNearestPanoId(position, 50, (panoId) => {
      if (!active || currentRequest !== requestId) return;
      if (panoId == null) {
        hint.textContent = '이 위치에는 로드뷰가 없습니다. 파란 도로를 선택해 주세요.';
        return;
      }
      panel.hidden = false;
      mapStatus.hidden = true;
      hint.textContent = '지도에서 다른 위치를 선택할 수 있습니다.';
      if (!roadview) initializeRoadview(position);
      roadview.setPanoId(panoId, position);
      roadview.relayout();
      miniMap.relayout();
    });
  });

  return {
    setPlaces(nextPlaces) {
      places = nextPlaces;
      renderRestaurants();
    },
  };
}
