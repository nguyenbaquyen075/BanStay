import { useEffect } from 'react';

const BRAND = 'HaGiang Stay';

// Đặt tiêu đề tab; trang chi tiết gọi lại khi dữ liệu về.
export default function usePageTitle(title) {
  useEffect(() => {
    if (title) document.title = `${title} · ${BRAND}`;
  }, [title]);
}
