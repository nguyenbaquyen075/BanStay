// Cả danh mục và tài khoản phải dùng cùng nguồn dữ liệu.
export const isStatic = import.meta.env?.VITE_STATIC_API === '1';
const store = isStatic ? await import('./demoStore.js') : await import('./apiStore.js');

export const {
  management, siteSettings, markRead, login, register, logout, currentUser, catalog, search, getHomestay, listRooms, roomsForDates,
  updateProfile, updateAvatar, loginHistory, changePassword, forgotPassword, resetPassword, editRequest,
  createReview, editReview, homeReviews, ownerReviews, replyReview, adminReviews, moderateReview,
  recentViews, recordView, clearViews, favorites, setFavorite, mergeFavorites, notifications, readNotification, readAllNotifications, reports, report,
  createRequest, updateRequestStatus, listMyRequests, cancelRequest, canCancel, statuses,
  listConversations, openConversation, listMessages, sendMessage,
} = store;
