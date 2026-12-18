import { findAll, findBySlug, experiences, tours } from '../services/experience.service.js';
import { string } from '../validate.js';

function collection(items, label) {
  return {
    list(req, res) {
      res.json(findAll(items, req.query));
    },
    detail(req, res) {
      const data = findBySlug(items, string(req.params.slug, 160));
      if (!data) return res.status(404).json({ message: 'Không tìm thấy ' + label + '.' });
      res.json({ data });
    },
  };
}

export const experienceController = collection(experiences, 'trải nghiệm');
export const tourController = collection(tours, 'tour');
