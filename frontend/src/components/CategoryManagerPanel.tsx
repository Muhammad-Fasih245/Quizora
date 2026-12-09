import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Link2, Plus, Trash2, X } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { CategoryIcon, isIconUrl } from './CategoryIcon';
import { useToast } from '../context/ToastContext';
import { Category } from '../types';

const AVAILABLE_ICONS = [
  'GitBranch',
  'Database',
  'Cpu',
  'Network',
  'Layers',
  'Code2',
  'ShieldCheck',
  'BookOpen',
];

interface CategoryManagerPanelProps {
  onCategoriesChanged?: () => void;
}

export const CategoryManagerPanel: React.FC<CategoryManagerPanelProps> = ({
  onCategoriesChanged,
}) => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('BookOpen');
  const [iconMode, setIconMode] = useState<'preset' | 'url'>('preset');
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Category[]>('/categories');
      setCategories(data);
    } catch (err) {
      showToast('error', 'Failed to load categories', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setIcon('BookOpen');
    setIconMode('preset');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    const currentIcon = cat.icon || 'BookOpen';
    setIcon(currentIcon);
    setIconMode(isIconUrl(currentIcon) ? 'url' : 'preset');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/categories/${editing.category_id}`, {
          name,
          description,
          icon,
        });
        showToast('success', 'Category Updated', `"${name}" saved.`);
      } else {
        await api.post('/categories', { name, description, icon });
        showToast('success', 'Category Created', `"${name}" added.`);
      }
      setModalOpen(false);
      await loadCategories();
      onCategoriesChanged?.();
    } catch (err) {
      showToast('error', 'Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    try {
      await api.delete(`/categories/${cat.category_id}`);
      showToast('success', 'Category Deleted', `"${cat.name}" removed.`);
      await loadCategories();
      onCategoriesChanged?.();
    } catch (err) {
      showToast('error', 'Cannot Delete Category', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Subject Categories
          </h2>
          <p className="text-xs text-slate-500">
            Organize question pools and adaptive learning paths by subject.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Category</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-neutral-200/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.category_id}
              className="q-card p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-neutral-100 border border-neutral-200/80 text-neutral-900 flex items-center justify-center shrink-0">
                      <CategoryIcon icon={cat.icon} className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-neutral-950">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-neutral-500">
                        {cat.question_count ?? 0} questions •{' '}
                        {cat.quiz_count ?? 0} quizzes
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(cat)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100"
                      title="Edit category"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void handleDelete(cat)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete category"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-neutral-600 mt-3 line-clamp-2">
                  {cat.description || 'No description provided.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold tracking-tight text-neutral-950">
                {editing ? 'Edit Category' : 'Create Category'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Distributed Systems"
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Topics covered in this assessment track..."
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-neutral-700">
                    Category Icon
                  </label>
                  <div className="flex rounded-lg bg-neutral-100 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setIconMode('preset');
                        if (isIconUrl(icon)) setIcon('BookOpen');
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        iconMode === 'preset'
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-600'
                      }`}
                    >
                      Preset Icon
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIconMode('url');
                        if (!isIconUrl(icon)) setIcon('');
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        iconMode === 'url'
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-600'
                      }`}
                    >
                      Icon URL
                    </button>
                  </div>
                </div>

                {iconMode === 'preset' ? (
                  <div className="grid grid-cols-4 gap-2">
                    {AVAILABLE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setIcon(ic)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
                          icon === ic
                            ? 'q-accent-pill text-white'
                            : 'bg-[#F3F4F3] text-neutral-600 hover:bg-[#EAECEB]'
                        }`}
                      >
                        <CategoryIcon icon={ic} className="h-4 w-4" />
                        <span className="truncate w-full text-center">{ic}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Link2 className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={icon}
                        onChange={(e) => setIcon(e.target.value)}
                        placeholder="https://example.com/course-icon.png or /uploads/..."
                        className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                      />
                    </div>
                    {icon.trim() && (
                      <div className="flex items-center gap-2.5 rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2">
                        <div className="h-8 w-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center overflow-hidden shrink-0">
                          <CategoryIcon icon={icon.trim()} className="h-6 w-6" />
                        </div>
                        <span className="text-xs text-neutral-600 truncate">
                          Icon preview
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
