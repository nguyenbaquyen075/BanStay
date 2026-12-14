import { Link } from 'react-router-dom';

export default function Placeholder({ title, children }) {
  return (
    <section className="simple-page">
      <h1>{title}</h1>
      <p>{children}</p>
      <Link className="back-link" to="/">← Về trang tìm chỗ ở</Link>
    </section>
  );
}
