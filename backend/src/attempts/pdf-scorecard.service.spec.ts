import {
  AttemptStatus,
  AuditActionType,
  Difficulty,
  QuizMode,
  UserRole,
} from '../common/enums';
import { QuizAttempt } from '../entities/quiz-attempt.entity';
import { PdfScorecardService } from './pdf-scorecard.service';

function makeMockAttempt(questionCount = 8): QuizAttempt {
  const answers = Array.from({ length: questionCount }, (_, idx) => {
    const qId = `q-${idx + 1}`;
    const optCorrectId = `${qId}-opt-1`;
    const optWrongId = `${qId}-opt-2`;
    const isSkipped = idx === questionCount - 1 && questionCount > 2;
    const isCorrect = idx % 2 === 0;
    const selectedId = isSkipped ? null : isCorrect ? optCorrectId : optWrongId;

    return {
      answer_id: `ans-${String(idx + 1).padStart(3, '0')}`,
      attempt_id: '11111111-2222-3333-4444-555555555555',
      question_id: qId,
      selected_option_id: selectedId,
      time_spent_seconds: 14 + idx * 3,
      is_correct: isCorrect && !isSkipped,
      selected_option:
        selectedId === optCorrectId
          ? {
              option_id: optCorrectId,
              question_id: qId,
              option_text: 'Correct conceptual choice for this assessment item',
              is_correct: true,
            }
          : selectedId === optWrongId
            ? {
                option_id: optWrongId,
                question_id: qId,
                option_text: 'Distractor option chosen by the student',
                is_correct: false,
              }
            : null,
      question: {
        question_id: qId,
        category_id: 'cat-1',
        instructor_id: 'inst-1',
        question_text:
          idx === 0
            ? 'Consider a long distributed consensus question involving Raft leader election terms ≥ 2 and safety guarantees → verify how split votes resolve cleanly without overflow across margins.'
            : `Question ${idx + 1}: Explain the algorithmic invariant and complexity guarantees in practical system workloads.`,
        image_url: null,
        declared_difficulty:
          idx % 3 === 0
            ? Difficulty.EASY
            : idx % 3 === 1
              ? Difficulty.MEDIUM
              : Difficulty.HARD,
        ai_predicted_difficulty: null,
        ai_confidence: 0.91,
        marks: 2,
        explanation:
          idx % 2 === 0
            ? 'Raft guarantees Leader Completeness so every committed log entry survives election.'
            : 'Check time complexity bounds across all input cases.',
        options: [
          {
            option_id: optCorrectId,
            question_id: qId,
            option_text:
              'Correct conceptual choice with detailed clause explaining why it satisfies the safety property.',
            is_correct: true,
          },
          {
            option_id: optWrongId,
            question_id: qId,
            option_text: 'Distractor option chosen by the student during review.',
            is_correct: false,
          },
          {
            option_id: `${qId}-opt-3`,
            question_id: qId,
            option_text: 'Alternative incorrect distractor statement.',
            is_correct: false,
          },
        ],
      },
    };
  });

  return {
    attempt_id: '11111111-2222-3333-4444-555555555555',
    quiz_id: 'quiz-1',
    student_id: 'stu-1',
    started_at: new Date('2026-12-01T08:00:00Z'),
    submitted_at: new Date('2026-12-01T08:12:40Z'),
    score: 10,
    total_marks: questionCount * 2,
    percentage: 62.5,
    passed: true,
    status: AttemptStatus.SUBMITTED,
    violation_count: 1,
    student: {
      user_id: 'stu-1',
      full_name: 'Muhammad Fasih-ur-Rehman Siddiqui',
      email: 'muhammad.fasih.longaddress@quizora.edu.pk',
      department: 'BS Computer Science — Fall 2026',
      avatar_color: 'emerald',
      role: UserRole.STUDENT,
      created_at: new Date(),
    } as never,
    quiz: {
      quiz_id: 'quiz-1',
      category_id: 'cat-1',
      instructor_id: 'inst-1',
      title:
        'Distributed Systems & Fault-Tolerant Architecture Midterm Evaluation (Section A)',
      description: 'Proctored midterm assessment',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 30,
      total_questions: questionCount,
      passing_score: 60,
      is_published: true,
      created_at: new Date(),
      category: {
        category_id: 'cat-1',
        name: 'Distributed Systems',
      } as never,
      instructor: {
        user_id: 'inst-1',
        full_name: 'Sir Abdullah',
      } as never,
    } as never,
    answers: answers as never,
    audit_logs: [
      {
        log_id: 'log-1',
        user_id: 'stu-1',
        attempt_id: '11111111-2222-3333-4444-555555555555',
        action_type: AuditActionType.TAB_SWITCH,
        metadata: null,
        created_at: new Date('2026-12-01T08:04:12Z'),
      },
    ] as never,
  } as unknown as QuizAttempt;
}

describe('PdfScorecardService Interactive & Theme-Aware Generation', () => {
  const service = new PdfScorecardService();

  it('generates a valid multi-page interactive PDF with Forest Light theme, outlines, destinations & GoTo links', async () => {
    const attempt = makeMockAttempt(10);
    const buf = await service.generateScorecardPdf(attempt, {
      accent: 'forest',
      theme: 'light',
    });

    const raw = buf.toString('latin1');
    expect(raw.startsWith('%PDF-')).toBe(true);
    expect(buf.length).toBeGreaterThan(3000);
    // Outlines, named destinations, and interactive GoTo annotations present
    expect(raw).toContain('/Outlines');
    expect(raw).toContain('/Dests');
    expect(raw).toContain('/S /GoTo');
    expect(raw).toContain('Detailed Question-by-Question Review');
  });

  it('supports Ocean, Teal, Ember accents and Dark Mode surface palette without errors', async () => {
    const attempt = makeMockAttempt(3);
    for (const accent of ['ocean', 'teal', 'ember'] as const) {
      const buf = await service.generateScorecardPdf(attempt, {
        accent,
        theme: 'dark',
      });
      expect(buf.toString('latin1').startsWith('%PDF-')).toBe(true);
    }
  });

  it('handles empty answers cleanly without crashing or drawing orphan rows', async () => {
    const attempt = makeMockAttempt(0);
    attempt.violation_count = 0;
    attempt.audit_logs = [];
    const buf = await service.generateScorecardPdf(attempt);
    expect(buf.toString('latin1').startsWith('%PDF-')).toBe(true);
  });
});
