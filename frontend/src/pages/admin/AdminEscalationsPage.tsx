import React from 'react';
import { IntegrityReviewQueue } from '../../components/IntegrityReviewQueue';

export const AdminEscalationsPage: React.FC = () => {
  return (
    <IntegrityReviewQueue
      mode="admin"
      title="Integrity Escalations"
      subtitle="Final adjudication desk for proctoring cases escalated by instructors. Approve & release verified marks or invalidate compromised attempts."
      emptyTitle="No escalated integrity cases"
      emptyDescription="Cases escalated by instructors requiring final administrative review will appear here."
    />
  );
};
