import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute, getHomePathForRole } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceSettingsProvider } from './context/WorkspaceSettingsContext';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { LoginPage } from './pages/LoginPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminEscalationsPage } from './pages/admin/AdminEscalationsPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { FlaggedReviewsPage } from './pages/instructor/FlaggedReviewsPage';
import { InstructorAnalyticsPage } from './pages/instructor/InstructorAnalyticsPage';
import { QuestionBankPage } from './pages/instructor/QuestionBankPage';
import { QuizBuilderPage } from './pages/instructor/QuizBuilderPage';
import { QuizSubmissionsPage } from './pages/instructor/QuizSubmissionsPage';
import { AttemptResultPage } from './pages/student/AttemptResultPage';
import { QuizExplorerPage } from './pages/student/QuizExplorerPage';
import { QuizRunnerPage } from './pages/student/QuizRunnerPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentHistoryPage } from './pages/student/StudentHistoryPage';

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
};

export function App() {
  return (
    <WorkspaceSettingsProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Student Portal */}
            <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
              {/* Distraction-free Quiz Session (no sidebar, header bar, or navigation chrome) */}
              <Route path="/student/quiz/adaptive" element={<QuizRunnerPage />} />
              <Route path="/student/quiz/:quizId" element={<QuizRunnerPage />} />

              <Route element={<AppLayout />}>
                <Route path="/student" element={<StudentDashboardPage />} />
                <Route path="/student/explore" element={<QuizExplorerPage />} />
                <Route path="/student/history" element={<StudentHistoryPage />} />
                <Route path="/student/settings" element={<AccountSettingsPage />} />
                <Route
                  path="/student/results/:attemptId"
                  element={<AttemptResultPage />}
                />
              </Route>
            </Route>

            {/* Instructor Portal */}
            <Route element={<ProtectedRoute allowedRoles={['INSTRUCTOR']} />}>
              <Route element={<AppLayout />}>
                <Route
                  path="/instructor"
                  element={<InstructorAnalyticsPage />}
                />
                <Route
                  path="/instructor/questions"
                  element={<QuestionBankPage />}
                />
                <Route
                  path="/instructor/quizzes"
                  element={<QuizBuilderPage />}
                />
                <Route
                  path="/instructor/flagged-reviews"
                  element={<FlaggedReviewsPage />}
                />
                <Route
                  path="/instructor/quizzes/:quizId/submissions"
                  element={<QuizSubmissionsPage />}
                />
                <Route
                  path="/instructor/settings"
                  element={<AccountSettingsPage />}
                />
              </Route>
            </Route>

            {/* Admin Portal */}
            <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
              <Route element={<AppLayout />}>
                <Route path="/admin" element={<AdminOverviewPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route
                  path="/admin/categories"
                  element={<AdminCategoriesPage />}
                />
                <Route
                  path="/admin/escalations"
                  element={<AdminEscalationsPage />}
                />
                <Route
                  path="/admin/audit-logs"
                  element={<AdminAuditLogsPage />}
                />
                <Route path="/admin/settings" element={<AccountSettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </WorkspaceSettingsProvider>
  );
}

export default App;
