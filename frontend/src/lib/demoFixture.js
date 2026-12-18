// Bản demo – dữ liệu giả lập. Chỉ dùng tài khoản thử, không dùng mật khẩu thật.
export const demoPassword = 'BanStay-Thu2026';
export const accounts = [
  ['admin', 'Quản trị mẫu', 'admin'],
  ...['Mai', 'Lâm', 'Hoa', 'Hải', 'Lan'].map((name, i) => ['chu' + (i + 1), 'Chủ ' + name, 'owner']),
  ['khach1', 'Minh Anh', 'guest'], ['khach2', 'Thu Hà', 'guest'], ['khach3', 'Quang Huy', 'guest'],
].map(([id, name, role]) => ({ id, name, role, email: id + '@banstay.example' }));

// Liên kết bằng slug với danh mục đọc từ API. Không sao chép số điện thoại cơ sở.
export const properties = [
  // slug, tên hiển thị, chủ, giá phòng đôi/đêm, sức chứa phòng lớn nhất
  ["nha-co-chu-than","Nhà cổ Homestay Chú Thân",1,100000,4],
  ["bui-homestay-dong-van","Bụi Homestay Đồng Văn",2,200000,8],
  ["cuc-bac-homestay","Cực Bắc Homestay",3,200000,10],
  ["long-co-tran","Long Cổ Trấn Homestay & Tea",4,800000,6],
  ["lo-lo-homestay-cafe","Lô Lô Homestay & Cafe",5,200000,8],
  ["auberge-de-meo-vac","Auberge de Mèo Vạc",1,760000,10],
  ["vivi-homestay-meo-vac","Vivi Homestay Mèo Vạc",2,300000,4],
  ["bong-bang-homestay","Bống Bang Homestay",3,300000,8],
  ["du-gia-waterfall-hostel","Du Già Waterfall Hostel",4,70000,10],
  ["du-gia-stream-lodge","Du Già Stream Lodge",5,300000,6],
  ["lang-tay-homestay","Làng Tày Homestay",1,250000,4],
  ["mr-hung-homestay","Mr Hùng Homestay",2,100000,10],
  ["kikis-house","Kiki’s House",3,300000,6],
].map(([slug, name, owner, price, capacity]) => ({
  slug, name, ownerId: 'chu' + owner, price, capacity, image: '/images/homes/' + slug + '-1.webp',
}));

export function seedRooms() {
  return properties.flatMap(({ slug, price, capacity }) => {
    const types = [
      ['double', 'Phòng đôi', 2, price, 3, 'Nước nóng'],
      ['family', 'Phòng gia đình', 4, price + 180000, 2, 'Phòng tắm riêng'],
    ];
    if (capacity > 4) types.push(['group', 'Phòng tập thể', capacity, price + capacity * 65000, 1, 'Nhìn ra núi']);
    return types.map(([key, name, maxGuests, price, quantity, feature]) => ({
      id: slug + '-' + key, slug, name, maxGuests, price, quantity, amenities: ['Wifi miễn phí', feature],
    }));
  });
}
