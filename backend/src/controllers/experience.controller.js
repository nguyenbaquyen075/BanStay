import { findAll, findBySlug, experiences, tours } from '../services/experience.service.js';

function collection(items, label) {
  return {
    list(req, res) {
      res.json(findAll(items, req.query));
    },
    detail(req, res) {
      const data = findBySlug(items, req.params.slug);
      if (!data) return res.status(404).json({ message: 'Không tìm thấy ' + label + '.' });
      res.json({ data });
    },
  };
}

export const experienceController = collection(experiences, 'trải nghiệm');
export const tourController = collection(tours, 'tour');
