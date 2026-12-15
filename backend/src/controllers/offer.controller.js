import { getOffer, listOffers } from '../services/offer.service.js';

export function list(req, res) {
  res.json(listOffers(req.query));
}

export function detail(req, res) {
  const data = getOffer(req.params.slug);
  if (!data) return res.status(404).json({ message: 'Không tìm thấy ưu đãi.' });
  res.json({ data });
}
