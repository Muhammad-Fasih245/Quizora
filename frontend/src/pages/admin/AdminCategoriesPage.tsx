import React from 'react';
import { CategoryManagerPanel } from '../../components/CategoryManagerPanel';

export const AdminCategoriesPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Platform Category Governance
        </h1>
        <p className="text-sm text-slate-500">
          Create, edit, or clean up subject categories across the assessment catalog.
        </p>
      </div>
      <CategoryManagerPanel />
    </div>
  );
};
