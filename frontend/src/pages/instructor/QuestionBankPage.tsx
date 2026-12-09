import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit2,
  FolderKanban,
  ImagePlus,
  Link2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { CategoryManagerPanel } from '../../components/CategoryManagerPanel';
import { QuestionImage } from '../../components/QuestionImage';
import { DifficultyBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Category,
  Difficulty,
  PaginatedResponse,
  Question,
} from '../../types';

interface OptionDraft {
  option_text: string;
  is_correct: boolean;
}

export const QuestionBankPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'questions' | 'categories'>(
    'questions',
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [difficulty, setDifficulty] = useState<'' | Difficulty>('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [qCategoryId, setQCategoryId] = useState('');
  const [qText, setQText] = useState('');
  const [qDifficulty, setQDifficulty] = useState<Difficulty>('MEDIUM');
  const [qMarks, setQMarks] = useState<number>(1);
  const [qExplanation, setQExplanation] = useState('');
  const [qImageUrl, setQImageUrl] = useState<string | null>(null);
  const [qOptions, setQOptions] = useState<OptionDraft[]>([
    { option_text: '', is_correct: true },
    { option_text: '', is_correct: false },
    { option_text: '', is_correct: false },
    { option_text: '', is_correct: false },
  ]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const { data } = await api.get<Category[]>('/categories');
      setCategories(data);
    } catch {
      // ignore
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit: 8,
        sortBy,
      };
      if (search.trim()) params.search = search.trim();
      if (categoryId) params.categoryId = categoryId;
      if (difficulty) params.difficulty = difficulty;
      if (onlyMine) params.onlyMine = 'true';

      const { data } = await api.get<PaginatedResponse<Question>>(
        '/questions',
        { params },
      );
      setQuestions(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast('error', 'Failed to load questions', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, search, categoryId, difficulty, onlyMine, showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadQuestions();
    }, 200);
    return () => clearTimeout(t);
  }, [loadQuestions]);

  const openCreateModal = () => {
    setEditing(null);
    setQCategoryId(categoryId || (categories[0]?.category_id ?? ''));
    setQText('');
    setQDifficulty('MEDIUM');
    setQMarks(1);
    setQExplanation('');
    setQImageUrl(null);
    setQOptions([
      { option_text: '', is_correct: true },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
    ]);
    setModalOpen(true);
  };

  const openEditModal = (q: Question) => {
    setEditing(q);
    setQCategoryId(q.category_id);
    setQText(q.question_text);
    setQDifficulty(q.declared_difficulty);
    setQMarks(q.marks);
    setQExplanation(q.explanation ?? '');
    setQImageUrl(q.image_url);
    setQOptions(
      (q.options ?? []).map((o) => ({
        option_text: o.option_text,
        is_correct: Boolean(o.is_correct),
      })),
    );
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setUploadingImage(true);
    try {
      const { data } = await api.post<{ image_url: string }>(
        '/questions/upload',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      );
      setQImageUrl(data.image_url);
      showToast('success', 'Diagram Uploaded', 'Image attached to question.');
    } catch (err) {
      showToast('error', 'Upload Failed', extractErrorMessage(err));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOptions = qOptions.filter(
      (o) => o.option_text.trim().length > 0,
    );
    if (cleanedOptions.length < 2) {
      showToast('warning', 'Validation', 'Provide at least 2 answer options.');
      return;
    }
    if (!cleanedOptions.some((o) => o.is_correct)) {
      showToast(
        'warning',
        'Validation',
        'Mark at least one option as correct.',
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category_id: qCategoryId,
        question_text: qText,
        declared_difficulty: qDifficulty,
        marks: Number(qMarks),
        explanation: qExplanation,
        image_url: qImageUrl?.trim() ? qImageUrl.trim() : null,
        options: cleanedOptions,
      };

      if (editing) {
        await api.patch(`/questions/${editing.question_id}`, payload);
        showToast('success', 'Question Updated', 'Changes saved to bank.');
      } else {
        await api.post('/questions', payload);
        showToast('success', 'Question Created', 'Added to question bank.');
      }
      setModalOpen(false);
      await loadQuestions();
    } catch (err) {
      showToast('error', 'Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await api.delete(`/questions/${id}`);
      showToast('success', 'Question Deleted');
      await loadQuestions();
    } catch (err) {
      showToast('error', 'Delete Failed', extractErrorMessage(err));
    }
  };

  const hasNoCourses =
    user?.role === 'INSTRUCTOR' && categories.length === 0;

  return (
    <div className="space-y-6">
      {hasNoCourses && activeTab === 'questions' && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">No courses allotted yet</p>
            <p className="text-xs text-amber-800 mt-0.5">
              No courses allotted yet. Contact an Administrator to assign your
              courses (up to 2).
            </p>
          </div>
        </div>
      )}

      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Category &amp; Question Bank Manager
          </h1>
          <p className="text-sm text-slate-500">
            Author diagram-supported MCQs, manage subjects, and track AI predictions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user?.role === 'ADMIN' && (
            <div className="flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
              <button
                onClick={() => setActiveTab('questions')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors ${
                  activeTab === 'questions'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Questions ({total})
              </button>
              <button
                onClick={() => setActiveTab('categories')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-colors ${
                  activeTab === 'categories'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <FolderKanban className="h-3.5 w-3.5" />
                Categories ({categories.length})
              </button>
            </div>
          )}

          {activeTab === 'questions' && (
            <button
              onClick={openCreateModal}
              disabled={hasNoCourses}
              className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Question</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'categories' && user?.role === 'ADMIN' ? (
        <CategoryManagerPanel onCategoriesChanged={() => void loadCategories()} />
      ) : (
        <>
          {/* Interactive Course Switcher Pills */}
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryId('');
                    setPage(1);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    categoryId === ''
                      ? 'q-accent-pill text-white shadow-xs'
                      : 'bg-white text-neutral-700 border border-black/[0.06] hover:bg-[#F3F4F3]'
                  }`}
                >
                  All My Courses
                </button>
                {categories.map((cat) => {
                  const active = categoryId === cat.category_id;
                  return (
                    <button
                      key={cat.category_id}
                      type="button"
                      onClick={() => {
                        setCategoryId(cat.category_id);
                        setPage(1);
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                        active
                          ? 'q-accent-pill text-white shadow-xs'
                          : 'bg-white text-neutral-700 border border-black/[0.06] hover:bg-[#F3F4F3]'
                      }`}
                    >
                      <CategoryIcon icon={cat.icon} className="h-3.5 w-3.5" />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              {user?.role === 'INSTRUCTOR' && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlyMine((prev) => !prev);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    onlyMine
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-emerald-300'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Only My Questions</span>
                </button>
              )}
            </div>
          )}

          {/* Filter Bar */}
          <div className="rounded-2xl bg-white border border-neutral-200/80 p-4 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search questions or categories..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">All Courses</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value as '' | Difficulty);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">All Difficulties</option>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="newest">Alphabetical</option>
                <option value="difficulty">Difficulty</option>
                <option value="marks">Marks</option>
                <option value="ai_confidence">AI Confidence</option>
              </select>
            </div>
          </div>

          {/* Question List */}
          <div className="space-y-3">
            {loading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-36 rounded-2xl bg-slate-200/70"
                  />
                ))}
              </div>
            ) : questions.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
                No questions found matching your filters.
              </div>
            ) : (
              questions.map((q) => {
                const drift =
                  q.ai_predicted_difficulty &&
                  q.ai_predicted_difficulty !== q.declared_difficulty;

                return (
                  <div
                    key={q.question_id}
                    className="rounded-2xl bg-white border border-neutral-200/90 p-5 shadow-xs hover:border-neutral-400 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-neutral-100 text-neutral-800">
                            {q.category?.name ?? 'Category'}
                          </span>
                          <DifficultyBadge difficulty={q.declared_difficulty} />
                          {q.ai_predicted_difficulty && (
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                                drift
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-800'
                              }`}
                            >
                              AI: {q.ai_predicted_difficulty} (
                              {((q.ai_confidence ?? 0) * 100).toFixed(0)}%)
                            </span>
                          )}
                          <span className="text-xs text-slate-500">
                            {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                          </span>
                        </div>

                        <p className="text-sm font-bold text-slate-900">
                          {q.question_text}
                        </p>

                        {q.image_url && (
                          <QuestionImage
                            src={q.image_url}
                            alt="Diagram"
                            className="h-28 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1"
                          />
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {(q.options ?? []).map((opt) => (
                            <div
                              key={opt.option_id}
                              className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                                opt.is_correct
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-600'
                              }`}
                            >
                              {opt.is_correct && (
                                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                              <span className="truncate">{opt.option_text}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        const canManageQuestion =
                          user?.role === 'ADMIN' ||
                          q.instructor_id === user?.user_id;
                        if (!canManageQuestion) {
                          return (
                            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 shrink-0">
                              Course Pool
                            </span>
                          );
                        }
                        return (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => openEditModal(q)}
                              className="p-2 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                              title="Edit question"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => void handleDeleteQuestion(q.question_id)}
                              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                              title="Delete question"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">
                Page {page} of {totalPages} ({total} questions)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create/Edit Question Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit MCQ Question' : 'Create MCQ Question'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    required
                    value={qCategoryId}
                    onChange={(e) => setQCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Declared Difficulty
                  </label>
                  <select
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Marks
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={100}
                    step={0.5}
                    value={qMarks}
                    onChange={(e) => setQMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Question Prompt
                </label>
                <textarea
                  required
                  rows={3}
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Enter the clear technical question..."
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                />
              </div>

              {/* Diagram Image Upload or URL */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  Diagram / Reference Image (Optional)
                </label>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Link2 className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={qImageUrl ?? ''}
                      onChange={(e) => setQImageUrl(e.target.value)}
                      placeholder="Paste image URL (https://...) or upload a file"
                      className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                    />
                  </div>

                  <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-800 cursor-pointer shrink-0">
                    <ImagePlus className="h-4 w-4 text-neutral-900" />
                    <span>
                      {uploadingImage ? 'Uploading...' : 'Upload File'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {qImageUrl?.trim() && (
                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                    <QuestionImage
                      src={qImageUrl.trim()}
                      alt="Question diagram preview"
                      className="h-16 rounded-lg border border-slate-200 bg-white object-contain"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">
                        {qImageUrl.trim()}
                      </p>
                      <button
                        type="button"
                        onClick={() => setQImageUrl(null)}
                        className="text-xs font-semibold text-rose-600 hover:underline mt-0.5"
                      >
                        Remove image
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* MCQ Options Editor */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Answer Options (select correct answer)
                  </label>
                  {qOptions.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQOptions((prev) => [
                          ...prev,
                          { option_text: '', is_correct: false },
                        ])
                      }
                      className="text-xs font-semibold text-neutral-900 hover:underline"
                    >
                      + Add Option
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {qOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQOptions((prev) =>
                            prev.map((item, i) => ({
                              ...item,
                              is_correct: i === idx,
                            })),
                          )
                        }
                        className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          opt.is_correct
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-slate-400 hover:border-emerald-400'
                        }`}
                        title="Mark as correct option"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <input
                        type="text"
                        required
                        value={opt.option_text}
                        onChange={(e) =>
                          setQOptions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, option_text: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                      {qOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQOptions((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="p-2 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Solution Explanation
                </label>
                <textarea
                  rows={2}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Shown to students after grading on the review screen..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : editing ? 'Update Question' : 'Create Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
