export const RADIUS_KM = 5;
const earthKm = 6371;
const rad = Math.PI / 180;

export const located = p => Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
  Number.isFinite(p.lng) && Math.abs(p.lng) <= 180;

export function distanceKm(place, stay) {
  const a = Math.sin((stay.lat - place.lat) * rad / 2) ** 2 +
    Math.cos(place.lat * rad) * Math.cos(stay.lat * rad) * Math.sin((stay.lng - place.lng) * rad / 2) ** 2;
  return 2 * earthKm * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function nearestHomes(place, homes) {
  if (!located(place)) return [];
  return homes.filter(located).map(home => ({ home, km: distanceKm(place, home) }))
    .sort((a, b) => a.km - b.km);
}

export function homesAround(place, homes) {
  const ranked = nearestHomes(place, homes);
  const matches = ranked.filter(({ km }) => km <= RADIUS_KM);
  return { matches, suggestions: matches.length ? [] : ranked.slice(0, 3) };
}

// Vòng tròn trên mặt cầu, dùng thứ tự [kinh độ, vĩ độ] của GeoJSON.
export function radiusRing(place) {
  const lat = place.lat * rad;
  const angle = RADIUS_KM / earthKm;
  const ring = Array.from({ length: 64 }, (_, i) => {
    const bearing = -i * Math.PI / 32;
    const y = Math.asin(Math.sin(lat) * Math.cos(angle) + Math.cos(lat) * Math.sin(angle) * Math.cos(bearing));
    const dx = Math.atan2(Math.sin(bearing) * Math.sin(angle) * Math.cos(lat),
      Math.cos(angle) - Math.sin(lat) * Math.sin(y));
    return [place.lng + dx / rad, y / rad];
  });
  return [...ring, ring[0]];
}
