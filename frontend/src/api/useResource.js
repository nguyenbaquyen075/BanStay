import { useEffect, useState } from 'react';

export default function useResource(load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ load, attempt, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult((old) =>
          ({ ...(old?.load === load && 'data' in old && { data: old.data }), load, attempt, error }));
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  // Cùng loader thì giữ dữ liệu cũ khi tải lại; lỗi chưa có dữ liệu thì quay về trạng thái đang tải.
  const stale = result?.attempt !== attempt;
  const current = result?.load === load && (!stale || 'data' in result) ? result : null;
  return {
    ...current,
    previousData: result?.data,
    loading: !!load && !current,
    refreshing: !!current && stale,
    retry: () => setAttempt((value) => value + 1),
  };
}
