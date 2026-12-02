'use client';

import type { PageId } from '@/components/Sidebar';
import FocusSanctuary from '@/components/FocusSanctuary';

export default function FocusMode({
  setCurrentPage,
}: {
  setCurrentPage: (page: PageId) => void;
}) {
  return (
    <FocusSanctuary
      isFullscreenMode={true}
      setCurrentPage={setCurrentPage}
    />
  );
}
