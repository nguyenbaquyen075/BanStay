import { findAll, findAreas, listings } from '../services/homestay.service.js';
import { found, string } from '../validate.js';

export function getHomestays(req, res) {
  res.json(findAll(req.db, req.user, req.query));
}
export function getHomestayBySlug(req, res) {
  const slug = string(req.params.slug, 160);
  res.json({ data: found(listings(req.db, req.user, { slug })[0]) });
}
export function getAreas(req, res) {
  res.json({ data: findAreas(req.db) });
}
