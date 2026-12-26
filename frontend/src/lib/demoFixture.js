import catalog from '../../../backend/src/data/homestays.json' with { type: 'json' };

// Bản demo – dữ liệu giả lập. Chỉ dùng tài khoản thử, không dùng mật khẩu thật.
export const demoPassword = 'BanStay-Thu2026';
export const accounts = [
  ['admin', 'Quản trị mẫu', 'admin'],
  ...['Mai', 'Lâm', 'Hoa', 'Hải', 'Lan'].map((name, i) => ['chu' + (i + 1), 'Chủ ' + name, 'owner']),
  ['khach1', 'Minh Anh', 'guest'], ['khach2', 'Thu Hà', 'guest'], ['khach3', 'Quang Huy', 'guest'],
].map(([id, name, role]) => ({ id, name, role, email: id + '@banstay.example' }));

// Cùng danh mục với CSDL, không sao chép số điện thoại cơ sở.
export const properties = catalog.map(({ slug, name, price, maxGuests, image }, i) => ({
  slug, name, ownerId: 'chu' + (i % 5 + 1), price, capacity: maxGuests, image,
}));

// Hạng phòng lấy theo nguồn; nhà nguồn không tả hạng phòng thì tạo hai loại như db/seed.js.
export function seedRooms() {
  return catalog.flatMap(({ slug, price, priceTo, maxGuests, amenities, rooms }) => (rooms ?? [
    { key: 'double', name: 'Phòng đôi', capacity: 2, price, quantity: 3 },
    { key: 'family', name: 'Phòng gia đình', capacity: maxGuests, price: priceTo || price + 350000, quantity: 2 },
  ]).map((room, i) => ({
    id: slug + '-' + (room.key ?? i + 1), slug, name: room.name, maxGuests: room.capacity, price: room.price,
    quantity: room.quantity ?? 3, amenities,
  })));
}
