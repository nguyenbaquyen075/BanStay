import areas from '../../../backend/src/data/areas.json' with { type: 'json' };

// Nhà chưa có ảnh riêng thì dùng ảnh khu vực; areaPhoto để giao diện ghi rõ đó không phải ảnh của nhà.
export function withPhoto(home) {
  if (home.image) return home;
  const area = areas.find(a => a.id === home.areaId || a.name === home.area);
  return { ...home, image: area?.image ?? '/images/guide-landscape.svg', areaPhoto: Boolean(area) };
}
