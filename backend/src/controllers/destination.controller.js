import * as service from '../services/destination.service.js';

export function getDestinations(req, res) {
  res.json(service.findAll(req.query));
}

export function getDestinationBySlug(req, res) {
  const place = service.findBySlug(req.params.slug);
  if (!place) return res.status(404).json({ message: 'Không tìm thấy điểm đến.' });
  res.json({ data: place });
}
