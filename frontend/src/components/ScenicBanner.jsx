import { useCallback } from 'react';
import { destinationApi } from '../api/client';
import useResource from '../api/useResource';
import PhotoCredit from './PhotoCredit';

export default function ScenicBanner({ slug, children }) {
  const load = useCallback(signal => destinationApi.detail(slug, signal), [slug]);
  const { data: photo } = useResource(load);
  return <div className="scenic-banner" style={{ '--scenery': `url("${photo?.image || '/images/panorama.webp'}")` }}>
    {children}
    {photo?.image && <PhotoCredit photo={photo} />}
  </div>;
}
