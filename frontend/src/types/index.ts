export type UserRole = 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';
export type QuizMode = 'PRACTICE' | 'PROCTORED_EXAM';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type AttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED'
  | 'FLAGGED'
  | 'FLAGGED_FOR_INSTRUCTOR'
  | 'ESCALATED_TO_ADMIN'
  | 'RELEASED'
  | 'INVALIDATED';
export type AuditActionType =
  | 'LOGIN'
  | 'QUIZ_STARTED'
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'
  | 'PROLONGED_ABSENCE_5S'
  | 'PROLONGED_ABSENCE_10S'
  | 'QUIZ_SUBMITTED'
  | 'ATTEMPT_FLAGGED'
  | 'INSTRUCTOR_APPROVED'
  | 'ESCALATED_TO_ADMIN'
  | 'ADMIN_APPROVED'
  | 'ADMIN_INVALIDATED'
  | 'ROLE_UPDATED'
  | 'PASSWORD_UPDATED';

export type AvatarColor = 'indigo' | 'emerald' | 'violet' | 'amber' | 'rose';
export type AccentTheme = 'forest' | 'ocean' | 'teal' | 'ember';
export type WeekStartsOn = 'sunday' | 'monday';

export interface UserPreferences {
  // General Workspace & Notifications
  timeZone?: string;
  accent?: AccentTheme;
  weekStartsOn?: WeekStartsOn;
  notifyNewQuizzes?: boolean;
  notifyGradedResults?: boolean;
  notifyProctoringAlerts?: boolean;
  notifyWeeklyDigest?: boolean;
  // Student preferences
  enableQuizShortcuts?: boolean;
  warnOnUnansweredSubmit?: boolean;
  enableOneMinuteAlert?: boolean;
  defaultExplorerMode?: 'ALL' | QuizMode;
  // Instructor preferences
  defaultQuizMode?: QuizMode;
  defaultDurationMinutes?: number;
  defaultPassingScore?: number;
  showAiDriftBadges?: boolean;
  showProctoringAlerts?: boolean;
  // Admin preferences
  maxCoursesPerInstructor?: number;
  proctoringAutoFlagThreshold?: number;
  adminPolicyUpdatedAt?: number;
}

export interface AssignedCategorySummary {
  category_id: string;
  name: string;
  description?: string;
  icon?: string;
}

export interface User {
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department?: string | null;
  bio?: string | null;
  avatar_color?: AvatarColor | string;
  preferences?: UserPreferences;
  created_at: string;
  assignedCategories?: AssignedCategorySummary[];
}

export interface Category {
  category_id: string;
  name: string;
  description: string;
  icon: string;
  created_by: string;
  quiz_count?: number;
  question_count?: number;
}

export interface QuestionOption {
  option_id: string;
  question_id: string;
  option_text: string;
  is_correct?: boolean;
}

export interface Question {
  question_id: string;
  category_id: string;
  instructor_id?: string;
  question_text: string;
  image_url: string | null;
  declared_difficulty: Difficulty;
  ai_predicted_difficulty?: Difficulty | null;
  ai_confidence?: number | null;
  marks: number;
  explanation?: string;
  category?: Category;
  options: QuestionOption[];
}

export interface Quiz {
  quiz_id: string;
  category_id: string;
  instructor_id: string;
  title: string;
  description: string;
  mode: QuizMode;
  duration_minutes: number;
  total_questions: number;
  passing_score: number;
  is_published: boolean;
  deadline_at?: string | null;
  created_at: string;
  category?: Category;
  instructor?: { user_id: string; full_name: string };
  available_questions?: number;
  attemptCount?: number;
  uniqueStudentCount?: number;
}

export interface QuizPreviewResponse {
  quiz: Quiz;
  available_questions: number;
  questions: Question[];
}

export interface QuizAttemptListItem {
  attempt_id: string;
  student: {
    user_id: string;
    full_name: string;
    email: string;
  };
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  status: AttemptStatus;
  is_result_released?: boolean;
  review_note?: string | null;
  violation_count: number;
  started_at: string;
  submitted_at: string | null;
}

export interface ReviewQueueAttempt {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  category?: Category | null;
  mode: QuizMode;
  instructor_name?: string;
  student: {
    user_id: string;
    full_name: string;
    email: string;
  };
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  status: AttemptStatus;
  is_result_released: boolean;
  violation_count: number;
  started_at: string;
  submitted_at: string | null;
  review_note: string | null;
  reviewed_by?: string | null;
  proctoring_logs: Array<{
    log_id: string;
    action_type: AuditActionType;
    metadata: Record<string, unknown> | null;
    created_at: string;
  }>;
}

export interface QuizSubmissionsResponse {
  quiz: {
    quiz_id: string;
    title: string;
    description: string;
    mode: QuizMode;
    duration_minutes: number;
    total_questions: number;
    passing_score: number;
    is_published: boolean;
    deadline_at?: string | null;
    category?: Category;
  };
  summary: {
    totalAttempts: number;
    uniqueStudentsCount: number;
    averageScore: number;
    averagePercentage: number;
    passRate: number;
    flaggedCount: number;
  };
  attempts: QuizAttemptListItem[];
}

export interface InstructorAttemptReviewResponse {
  attempt_id: string;
  quiz_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  status: AttemptStatus;
  is_result_released?: boolean;
  review_note?: string | null;
  reviewed_by?: string | null;
  violation_count: number;
  started_at: string;
  submitted_at: string | null;
  quiz?: {
    quiz_id: string;
    title: string;
    mode: QuizMode;
    passing_score: number;
    category?: Category;
    instructor?: {
      user_id: string;
      full_name: string;
    };
  };
  student?: {
    user_id: string;
    full_name: string;
    email: string;
  };
  proctoring_logs: Array<{
    log_id: string;
    action_type: AuditActionType;
    metadata: Record<string, unknown> | null;
    created_at: string;
  }>;
  answers: Array<{
    answer_id: string;
    question_id: string;
    question_text: string;
    image_url: string | null;
    declared_difficulty: Difficulty;
    marks: number;
    explanation: string;
    selected_option: { option_id: string; option_text: string } | null;
    correct_option: { option_id: string; option_text: string } | null;
    all_options: QuestionOption[];
    is_correct: boolean;
    time_spent_seconds: number;
  }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface QuizAttempt {
  attempt_id: string;
  quiz_id: string;
  student_id: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  total_marks: number;
  percentage: number | null;
  passed: boolean | null;
  status: AttemptStatus;
  is_result_released?: boolean;
  review_note?: string | null;
  reviewed_by?: string | null;
  violation_count: number;
  remaining_seconds?: number;
  quiz?: Quiz;
  student?: { user_id: string; full_name: string; email: string };
  answers?: AttemptAnswer[];
  proctoring_logs?: AuditLog[];
}

export interface AttemptAnswer {
  answer_id: string;
  question_id: string;
  selected_option_id: string | null;
  time_spent_seconds: number;
  is_correct?: boolean;
  question: Question;
}

export interface AuditLog {
  log_id: string;
  user_id: string;
  attempt_id: string | null;
  action_type: AuditActionType;
  metadata: Record<string, unknown> | null;
  created_at: string;
  user?: {
    user_id: string;
    full_name: string;
    email: string;
    role: UserRole;
  };
  attempt?: {
    attempt_id: string;
    quiz_id?: string;
    status: AttemptStatus;
    violation_count: number;
    percentage?: number;
    quiz?: {
      quiz_id: string;
      title: string;
      mode?: QuizMode;
    };
  };
}

export interface NotificationItem {
  id: string;
  type: 'QUIZ_PUBLISHED' | 'RESULT_GRADED' | 'PROCTORING_FLAG';
  title: string;
  message: string;
  created_at: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
  link: string;
}

export interface CategoryMastery {
  category_id: string;
  category_name: string;
  icon: string;
  total_answered: number;
  correct_count: number;
  accuracy_percentage: number | null;
  is_weak: boolean;
}

export interface AiRecommendation {
  quiz_id: string;
  title: string;
  description: string;
  mode: QuizMode;
  duration_minutes: number;
  total_questions: number;
  passing_score: number;
  deadline_at?: string | null;
  category_id: string;
  category_name: string;
  category_accuracy: number | null;
  priority_score: number;
  reason: string;
}

export interface WeakTopicInsight {
  category_id: string;
  category_name: string;
  accuracy: number | null;
  avg_time: number;
  attempts_count: number;
  status: 'CRITICAL' | 'NEEDS_PRACTICE' | 'MASTERED';
  priority_score: number;
  recommendation_reason: string;
  weak_question_ids: string[];
}

export interface AiModelMetrics {
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  confusion_matrix: number[][];
  labels: Difficulty[];
  feature_importances: Record<string, number>;
  dataset_size?: number;
  train_size?: number;
  test_size?: number;
  source: 'python-ml' | 'fallback';
}

export interface StudentAnalytics {
  kpis: {
    total_attempts: number;
    passed_count: number;
    pass_rate: number;
    average_score: number;
    best_score: number;
    total_violations: number;
  };
  score_trend: Array<{
    index: number;
    date: string;
    quiz_title: string;
    percentage: number;
    passing_score: number;
    mode: QuizMode;
  }>;
  category_mastery: CategoryMastery[];
  weak_categories: CategoryMastery[];
  weak_topic_insights?: WeakTopicInsight[];
  recommendations: AiRecommendation[];
  recommended_question_ids?: string[];
  ai_source?: 'python-ml' | 'fallback';
  recent_attempts: QuizAttempt[];
}

export interface DifficultyDriftItem {
  question_id: string;
  question_text: string;
  category_id: string;
  category_name: string;
  declared_difficulty: Difficulty;
  ai_predicted_difficulty: Difficulty | null;
  ai_confidence: number | null;
  has_drift: boolean;
  sample_count: number;
  error_rate: number;
  skip_rate: number;
  avg_time_seconds: number;
  discrimination_index?: number | null;
}
