// Created: 2026-12-13 08:27:00 Asia/Seoul
import { GYEONGGI_CITIES } from './gyeonggi-cities.js';

const cityLinks = document.querySelector('#city-links');
Object.entries(GYEONGGI_CITIES).forEach(([city, code]) => {
  const link = document.createElement('a');
  link.href = `./resto_${code}.html`;
  link.textContent = city;
  cityLinks.append(link);
});
