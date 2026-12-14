import { Link } from 'react-router-dom';
import { formatPrice } from '../api/client.js';
import Icon, { amenityIcons } from './Icon.jsx';

export function HomestayImage({ homestay, eager = false }) {
  return (
    <div className="home-image">
      <img src={homestay.image} alt={`Ảnh minh họa cho ${homestay.name}`} loading={eager ? 'eager' : 'lazy'}
        onError={(event) => { event.currentTarget.hidden = true; }} />
    </div>
  );
}

export function Amenities({ items }) {
  return (
    <ul className="amenities">
      {items.map((item) => <li key={item}><Icon name={amenityIcons[item] || 'check'} />{item}</li>)}
    </ul>
  );
}

export default function HomestayCard({ homestay, returnTo }) {
  const { slug, name, description, roomsLeft, maxGuests, amenities, price } = homestay;
  return (
    <article className="home-row">
      <HomestayImage homestay={homestay} />
      <div className="home-row__description">
        <h3>{name}</h3>
        <p>{description}</p>
      </div>
      <div className="home-row__amenities">
        <span className="availability">{roomsLeft}</span>
        <ul className="amenities">
          <li><Icon name="users" />Tối đa {maxGuests} khách</li>
          {amenities.map((item) => <li key={item}><Icon name={amenityIcons[item] || 'check'} />{item}</li>)}
        </ul>
      </div>
      <div className="home-row__offer">
        <strong className="rate">{formatPrice(price)} <small>/ đêm</small></strong>
        <Link to={`/homestays/${slug}`} state={{ returnTo }} className="button button--navy" aria-label={`Xem nhà ${name}`}>
          Xem nhà <Icon name="arrow" />
        </Link>
      </div>
    </article>
  );
}
