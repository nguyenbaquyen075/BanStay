import * as service from '../services/destination.service.js';
import { string } from '../validate.js';

export function getDestinations(req, res) {
  res.json(service.findAll(req.query));
}

export function getDestinationBySlug(req, res) {
  const place = service.findBySlug(string(req.params.slug, 160));
  if (!place) return res.status(404).json({ message: 'Không tìm thấy điểm đến.' });
  res.json({ data: place });
}
