import React from 'react';
import { IntegrityReviewQueue } from '../../components/IntegrityReviewQueue';

export const FlaggedReviewsPage: React.FC = () => {
  return (
    <IntegrityReviewQueue
      mode="instructor"
      title="Flagged Reviews"
      subtitle="Review student attempts on your quizzes that reached 3 or more proctoring violations. Release verified marks or escalate to Admin."
      emptyTitle="All caught up — no flagged reviews"
      emptyDescription="Any student submission on your quizzes with 3 or more proctoring violations will appear here with withheld results awaiting your inspection."
    />
  );
};
