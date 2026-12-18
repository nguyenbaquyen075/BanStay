const commons = 'https://commons.wikimedia.org/wiki/File:';
export const slides = [
  { name: 'Dốc Thẩm Mã', image: '/images/places/doc-tham-ma.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg' },
  { name: 'Đèo Mã Pí Lèng', image: '/images/places/deo-ma-pi-leng.webp', credit: 'Hoach Le Dinh · CC0 · Wikimedia Commons', creditUrl: commons + 'M%C3%A3_P%C3%AD_L%C3%A8ng,_Vietnam.jpg' },
  { name: 'Sông Nho Quế', image: '/images/places/song-nho-que-va-hem-tu-san.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'S%C3%B4ng_Nho_Qu%E1%BA%BF_2022_-_NKS.jpg' },
  { name: 'Ruộng bậc thang mùa nước đổ', image: '/images/places/ruong-nuoc-do-ha-giang.webp', credit: 'Quangpraha · CC0 · Wikimedia Commons', creditUrl: commons + 'Terraced_paddy_fields,_Ha_Giang,_Vietnam.jpg' },
  { name: 'Ruộng bậc thang Hoàng Su Phì', image: '/images/places/ruong-bac-thang-hoang-su-phi.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'Ru%E1%BB%99ng_b%E1%BA%ADc_thang_B%E1%BA%A3n_Ph%C3%B9ng_1_-_NKS.jpg' },
  { name: 'Cao nguyên đá Đồng Văn', image: '/images/places/cao-nguyen-da-dong-van.webp', credit: 'NKSTTSSHNVN · CC BY-SA 4.0 · Wikimedia Commons', creditUrl: commons + 'Cao_nguy%C3%AAn_%C4%91%C3%A1_%C4%90%E1%BB%93ng_V%C4%83n_-_NKS.jpg' },
].map(slide => ({
  ...slide,
  srcSet: `${slide.image} 1200w, ${slide.image.replace('.webp', '-2560.webp')} 2560w`,
}));
