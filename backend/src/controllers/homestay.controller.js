import * as service from '../services/homestay.service.js';

export function getHomestays(req, res) {
  res.json(service.findAll(req.query));
}

export function getHomestayBySlug(req, res) {
  const homestay = service.findBySlug(req.params.slug);
  if (!homestay) {
    return res.status(404).json({ message: 'Không tìm thấy nhà.' });
  }
  res.json({ data: homestay });
}

export function getAreas(req, res) {
  res.json({ data: service.findAreas() });
}
