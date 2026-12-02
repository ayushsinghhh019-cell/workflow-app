'use client';

import type { PageId } from '@/components/Sidebar';
import FocusSanctuary from '@/components/FocusSanctuary';

export default function StudyTimer({
  setCurrentPage,
}: {
  setCurrentPage?: (page: PageId) => void;
}) {
  return (
    <FocusSanctuary
      isFullscreenMode={false}
      setCurrentPage={setCurrentPage ?? (() => {})}
    />
  );
}
