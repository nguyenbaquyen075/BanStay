import { isStatic } from './store.js';

const enabled = isStatic || import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === '1';
const fixture = isStatic ? await import('./demoFixture.js') : null;

export const demoAccounts = enabled ? [
  { label: 'Khách hàng', icon: 'user', id: 'khach1', email: 'guest1@example.test' },
  { label: 'Chủ homestay', icon: 'home', id: 'chu1', email: 'owner1@example.test' },
  { label: 'Quản trị viên', icon: 'shield', id: 'admin', email: 'admin@example.test' },
].map(({ label, icon, id, email }) => ({
  label, icon,
  email: fixture ? fixture.accounts.find(account => account.id === id).email : email,
  password: fixture ? fixture.demoPassword : 'Demo1234',
})) : [];
