import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  KeyRound,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { PasswordInput } from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Category, PaginatedResponse, User, UserRole } from '../../types';
import { getUserInitials, getUserTableAvatarClass } from '../../utils/avatar';

const ROLE_STYLES: Record<UserRole, string> = {
  ADMIN:
    'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300',
  INSTRUCTOR:
    'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300',
  STUDENT: 'border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-300',
};

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | UserRole>('');
  const [page, setPage] = useState(1);

  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [allotTarget, setAllotTarget] = useState<User | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [savingCourses, setSavingCourses] = useState(false);

  const configuredMax = Number(
    currentUser?.preferences?.maxCoursesPerInstructor,
  );
  const maxCoursesPerInstructor =
    Number.isFinite(configuredMax) && configuredMax >= 1 && configuredMax <= 3
      ? Math.round(configuredMax)
      : 2;

  useEffect(() => {
    api
      .get<Category[]>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;

      const { data } = await api.get<PaginatedResponse<User>>('/admin/users', {
        params,
      });
      setUsers(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast('error', 'Failed to load users', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(() => void loadUsers(), 200);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleRoleChange = async (targetUser: User, newRole: UserRole) => {
    if (targetUser.role === newRole) return;
    try {
      await api.patch(`/admin/users/${targetUser.user_id}/role`, {
        role: newRole,
      });
      showToast(
        'success',
        'Role Updated',
        `${targetUser.full_name} is now ${newRole}.`,
      );
      await loadUsers();
    } catch (err) {
      showToast('error', 'Role Update Failed', extractErrorMessage(err));
    }
  };

  const openPasswordModal = (targetUser: User) => {
    setPasswordTarget(targetUser);
    setNewPassword('');
    setConfirmPassword('');
  };

  const openAllotModal = (targetUser: User) => {
    setAllotTarget(targetUser);
    setSelectedCourseIds(
      (targetUser.assignedCategories ?? []).map((c) => c.category_id),
    );
  };

  const toggleCourseSelection = (categoryId: string) => {
    setSelectedCourseIds((prev) => {
      if (prev.includes(categoryId)) {
        return prev.filter((id) => id !== categoryId);
      }
      if (prev.length >= maxCoursesPerInstructor) {
        showToast(
          'warning',
          'Course Limit Reached',
          `Maximum ${maxCoursesPerInstructor} course(s) per instructor.`,
        );
        return prev;
      }
      return [...prev, categoryId];
    });
  };

  const handleSaveAllotment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allotTarget) return;

    setSavingCourses(true);
    try {
      await api.patch(`/admin/users/${allotTarget.user_id}/courses`, {
        categoryIds: selectedCourseIds,
      });
      showToast(
        'success',
        'Courses Allotted',
        `Updated assigned courses (${selectedCourseIds.length}/${maxCoursesPerInstructor}) for ${allotTarget.full_name}.`,
      );
      setAllotTarget(null);
      await loadUsers();
    } catch (err) {
      showToast('error', 'Course Allotment Failed', extractErrorMessage(err));
    } finally {
      setSavingCourses(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;

    if (newPassword.length < 6) {
      showToast(
        'warning',
        'Password Too Short',
        'New password must be at least 6 characters long.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(
        'warning',
        'Passwords Do Not Match',
        'Please make sure both password fields match.',
      );
      return;
    }

    setSavingPassword(true);
    try {
      await api.patch(`/admin/users/${passwordTarget.user_id}/password`, {
        new_password: newPassword,
      });
      showToast(
        'success',
        'Password Updated',
        `Password changed for ${passwordTarget.full_name} (${passwordTarget.email}).`,
      );
      setPasswordTarget(null);
    } catch (err) {
      showToast('error', 'Password Update Failed', extractErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          User &amp; Role Management
        </h1>
        <p className="text-sm text-slate-500">
          Inspect registered accounts ({total}), manage RBAC role assignments, and reset user passwords.
        </p>
      </div>

      <div className="q-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search users by name or email..."
            className="q-input w-full pl-10 pr-8 py-2.5 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: '', label: 'All' },
              { value: 'INSTRUCTOR', label: 'Instructors' },
              { value: 'STUDENT', label: 'Students' },
              { value: 'ADMIN', label: 'Admins' },
            ] as const
          ).map((tab) => {
            const active = roleFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setRoleFilter(tab.value);
                  setPage(1);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? 'q-accent-pill text-white shadow-xs'
                    : 'bg-[#F3F4F3] text-neutral-600 hover:bg-[#EAECEB] hover:text-neutral-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="q-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Account</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Allotted Courses</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Joined</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-slate-200 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-28 rounded bg-slate-200" />
                          <div className="h-3 w-36 rounded bg-slate-100" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-7 w-28 rounded-full bg-slate-200" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-40 rounded-lg bg-slate-200" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-3.5 w-20 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="h-8 w-44 ml-auto rounded-xl bg-slate-200" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      No accounts match your search or role filter
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setRoleFilter('');
                        setPage(1);
                      }}
                      className="mt-2 text-xs font-semibold text-neutral-950 hover:underline"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.user_id === currentUser?.user_id;
                  const assignedCourses = u.assignedCategories ?? [];
                  return (
                    <tr
                      key={u.user_id}
                      className="group transition-colors duration-150 hover:bg-neutral-50"
                    >
                      {/* Account: Avatar + Name + Email */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div
                            className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-white shadow-xs shrink-0 ${getUserTableAvatarClass(
                              u.user_id,
                              u.role,
                              u.avatar_color,
                            )}`}
                          >
                            {getUserInitials(u.full_name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-neutral-950 truncate">
                                {u.full_name}
                              </span>
                              {isSelf && (
                                <span
                                  className="text-[10px] font-bold uppercase text-white px-2 py-0.5 rounded-full"
                                  style={{ backgroundColor: 'var(--q-accent)' }}
                                >
                                  You
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-500 truncate">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Interactive Role Selector Badge */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <select
                          aria-label={`Role for ${u.full_name}`}
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value as UserRole)
                          }
                          className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-neutral-900/30 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer ${ROLE_STYLES[u.role]}`}
                        >
                          <option value="STUDENT">STUDENT</option>
                          <option value="INSTRUCTOR">INSTRUCTOR</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>

                      {/* Allotted Courses */}
                      <td className="px-4 py-3.5">
                        {u.role === 'INSTRUCTOR' ? (
                          <div className="flex flex-wrap items-center gap-1.5 min-w-[180px]">
                            {assignedCourses.length > 0 ? (
                              assignedCourses.map((cat) => (
                                <button
                                  key={cat.category_id}
                                  type="button"
                                  onClick={() => openAllotModal(u)}
                                  title="Click to edit allotted courses"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/80 hover:border-blue-400 hover:bg-blue-100/70 whitespace-nowrap transition-colors shrink-0"
                                >
                                  <CategoryIcon
                                    icon={cat.icon}
                                    className="h-3.5 w-3.5 shrink-0"
                                  />
                                  <span>{cat.name}</span>
                                </button>
                              ))
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAllotModal(u)}
                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:border-amber-400 whitespace-nowrap transition-colors"
                              >
                                Unassigned (0/2)
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-400 select-none">
                            —
                          </span>
                        )}
                      </td>

                      {/* Joined Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                          {new Date(u.created_at).toLocaleDateString(
                            undefined,
                            {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            },
                          )}
                        </span>
                      </td>

                      {/* Clean Single-Line Actions */}
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {u.role === 'INSTRUCTOR' && (
                            <button
                              type="button"
                              onClick={() => openAllotModal(u)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-neutral-200 bg-white hover:bg-[#F3F4F3] text-neutral-900 text-xs font-semibold whitespace-nowrap transition-all"
                            >
                              <BookOpen className="h-3.5 w-3.5 shrink-0" />
                              <span>Allot Courses</span>
                            </button>
                          )}
                          {isSelf ? (
                            <Link
                              to="/admin/settings"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-neutral-200 bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-900 text-xs font-semibold whitespace-nowrap transition-all"
                            >
                              <Settings className="h-3.5 w-3.5 shrink-0" />
                              <span>Settings</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openPasswordModal(u)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-neutral-200 bg-white hover:bg-[#F3F4F3] text-neutral-900 text-xs font-semibold whitespace-nowrap transition-all"
                            >
                              <KeyRound className="h-3.5 w-3.5 shrink-0" />
                              <span>Change Password</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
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

      {/* Allot Courses Modal */}
      {allotTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Allot Courses to Instructor
                  </h3>
                  <p className="text-xs text-slate-500">
                    {allotTarget.full_name} ({allotTarget.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAllotTarget(null)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 mb-4">
              <span className="font-medium">
                Maximum {maxCoursesPerInstructor}{' '}
                {maxCoursesPerInstructor === 1 ? 'course' : 'courses'} per instructor
              </span>
              <span className="font-bold">
                {selectedCourseIds.length} / {maxCoursesPerInstructor} selected
              </span>
            </div>

            <form
              onSubmit={handleSaveAllotment}
              className="flex flex-col flex-1 min-h-0"
            >
              <div className="space-y-2 overflow-y-auto pr-1 flex-1 max-h-72">
                {categories.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">
                    No categories available yet. Create courses first.
                  </p>
                ) : (
                  categories.map((cat) => {
                    const isChecked = selectedCourseIds.includes(
                      cat.category_id,
                    );
                    const isDisabled =
                      !isChecked &&
                      selectedCourseIds.length >= maxCoursesPerInstructor;
                    return (
                      <label
                        key={cat.category_id}
                        className={`flex items-start gap-3 p-3.5 rounded-2xl transition-all ${
                          isChecked
                            ? 'q-accent-choice-active cursor-pointer'
                            : isDisabled
                              ? 'bg-neutral-50 border-2 border-transparent opacity-50 cursor-not-allowed'
                              : 'bg-[#F3F4F3] border-2 border-transparent hover:bg-[#EAECEB] cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isDisabled}
                          onChange={() =>
                            toggleCourseSelection(cat.category_id)
                          }
                          className="mt-1 h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <CategoryIcon
                              icon={cat.icon}
                              className="h-4 w-4 text-neutral-900 shrink-0"
                            />
                            <span className="text-sm font-semibold text-slate-900">
                              {cat.name}
                            </span>
                          </div>
                          {cat.description && (
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                              {cat.description}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-5 border-t border-black/[0.06] mt-4">
                <button
                  type="button"
                  disabled={savingCourses}
                  onClick={() => setAllotTarget(null)}
                  className="px-5 py-2 rounded-full border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCourses}
                  className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold shadow-sm"
                >
                  {savingCourses ? 'Saving...' : 'Save Course Allotment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Reset User Password
                  </h3>
                  <p className="text-xs text-slate-500">
                    {passwordTarget.full_name} ({passwordTarget.email})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPasswordTarget(null)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  New Password
                </label>
                <PasswordInput
                  required
                  minLength={6}
                  maxLength={72}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  Confirm New Password
                </label>
                <PasswordInput
                  required
                  minLength={6}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingPassword}
                  onClick={() => setPasswordTarget(null)}
                  className="px-5 py-2 rounded-full border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {savingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
