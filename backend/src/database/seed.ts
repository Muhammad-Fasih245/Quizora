import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { normalizeAvgTime, predictDifficulty } from '../ai/difficulty-classifier';
import {
  AttemptStatus,
  AuditActionType,
  Difficulty,
  QuizMode,
  UserRole,
} from '../common/enums';
import {
  AttemptAnswer,
  AuditLog,
  Category,
  Question,
  QuestionOption,
  Quiz,
  QuizAttempt,
  User,
} from '../entities';
import { AppDataSource } from './data-source';
import { resolveQuestionImageUrl } from './question-image-urls';
import { SEED_QUESTIONS } from './seed-questions';

// Deterministic PRNG so seeded attempt telemetry & AI evaluation metrics are reproducible
function createRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function seed() {
  console.log('Connecting to PostgreSQL via DATABASE_URL...');
  await AppDataSource.initialize();
  await AppDataSource.synchronize();

  const rng = createRng(20261127);

  console.log('Clearing existing tables for clean deterministic seed...');
  await AppDataSource.query(
    'TRUNCATE TABLE audit_logs, attempt_answers, quiz_attempts, question_options, questions, quizzes, categories, users RESTART IDENTITY CASCADE',
  );

  const userRepo = AppDataSource.getRepository(User);
  const categoryRepo = AppDataSource.getRepository(Category);
  const quizRepo = AppDataSource.getRepository(Quiz);
  const questionRepo = AppDataSource.getRepository(Question);
  const optionRepo = AppDataSource.getRepository(QuestionOption);
  const attemptRepo = AppDataSource.getRepository(QuizAttempt);
  const answerRepo = AppDataSource.getRepository(AttemptAnswer);
  const auditRepo = AppDataSource.getRepository(AuditLog);

  // 1. Seed Users (1 Admin, 2 Instructors, 5 Students)
  const [adminHash, instructorHash, studentHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Instructor@123', 10),
    bcrypt.hash('Student@123', 10),
  ]);

  const admin = await userRepo.save(
    userRepo.create({
      full_name: 'Elena Vance',
      email: 'admin@quizora.edu',
      password_hash: adminHash,
      role: UserRole.ADMIN,
    }),
  );

  const instructorMain = await userRepo.save(
    userRepo.create({
      full_name: 'Prof. Marcus Sterling',
      email: 'instructor@quizora.edu',
      password_hash: instructorHash,
      role: UserRole.INSTRUCTOR,
    }),
  );

  const instructorTwo = await userRepo.save(
    userRepo.create({
      full_name: 'Dr. Maya Lin',
      email: 'maya.lin@quizora.edu',
      password_hash: instructorHash,
      role: UserRole.INSTRUCTOR,
    }),
  );

  const studentDefs = [
    { full_name: 'Alex Rivera', email: 'student@quizora.edu' },
    { full_name: 'Priya Nair', email: 'priya.nair@quizora.edu' },
    { full_name: 'Liam Chen', email: 'liam.chen@quizora.edu' },
    { full_name: 'Sofia Patel', email: 'sofia.patel@quizora.edu' },
    { full_name: 'Noah Kim', email: 'noah.kim@quizora.edu' },
  ];

  const students: User[] = [];
  for (const s of studentDefs) {
    students.push(
      await userRepo.save(
        userRepo.create({
          full_name: s.full_name,
          email: s.email,
          password_hash: studentHash,
          role: UserRole.STUDENT,
        }),
      ),
    );
  }
  const primaryStudent = students[0];

  // 2. Seed 5 CS Categories
  const categoryDefs = [
    {
      name: 'Data Structures',
      description:
        'Arrays, linked lists, trees, heaps, graphs, hashing, and asymptotic complexity.',
      icon: 'GitBranch',
      created_by: instructorMain.user_id,
    },
    {
      name: 'Database Systems',
      description:
        'Relational algebra, SQL, 3NF normalization, B+ Tree indexing, MVCC, and ACID transactions.',
      icon: 'Database',
      created_by: instructorMain.user_id,
    },
    {
      name: 'Operating Systems',
      description:
        'Processes, threads, CPU scheduling, deadlocks, synchronization, and virtual memory.',
      icon: 'Cpu',
      created_by: instructorMain.user_id,
    },
    {
      name: 'Computer Networks',
      description:
        'TCP/IP, subnetting, routing protocols, congestion control, DNS, and HTTP/3.',
      icon: 'Network',
      created_by: instructorTwo.user_id,
    },
    {
      name: 'Full-Stack Development',
      description:
        'REST APIs, React architecture, JWT & bcrypt security, validation, and transactional backends.',
      icon: 'Layers',
      created_by: instructorTwo.user_id,
    },
  ];

  const categoryMap = new Map<string, Category>();
  for (const c of categoryDefs) {
    const saved = await categoryRepo.save(categoryRepo.create(c));
    categoryMap.set(saved.name, saved);
  }

  // Allot up to 2 courses per instructor
  instructorMain.assignedCategories = [
    categoryMap.get('Data Structures')!,
    categoryMap.get('Database Systems')!,
  ];
  await userRepo.save(instructorMain);

  instructorTwo.assignedCategories = [
    categoryMap.get('Computer Networks')!,
    categoryMap.get('Full-Stack Development')!,
  ];
  await userRepo.save(instructorTwo);

  // 3. Seed 55 Realistic MCQs with Options & Explanations
  const questionsByCategory = new Map<
    string,
    Array<{ question: Question; options: QuestionOption[]; effectiveDifficulty: Difficulty }>
  >();

  for (const [idx, item] of SEED_QUESTIONS.entries()) {
    const category = categoryMap.get(item.categoryName)!;
    const owner =
      idx < 44 ? instructorMain.user_id : instructorTwo.user_id;

    const savedQuestion = await questionRepo.save(
      questionRepo.create({
        category_id: category.category_id,
        instructor_id: owner,
        question_text: item.question_text,
        image_url: resolveQuestionImageUrl(item.question_text),
        declared_difficulty: item.declared_difficulty,
        marks: item.marks,
        explanation: item.explanation,
      }),
    );

    const savedOptions = await optionRepo.save(
      item.options.map((opt) =>
        optionRepo.create({
          question_id: savedQuestion.question_id,
          option_text: opt.option_text,
          is_correct: opt.is_correct,
        }),
      ),
    );

    const list = questionsByCategory.get(category.category_id) ?? [];
    list.push({
      question: savedQuestion,
      options: savedOptions,
      effectiveDifficulty: item.driftTarget ?? item.declared_difficulty,
    });
    questionsByCategory.set(category.category_id, list);
  }

  // 4. Seed 8 Quizzes (PRACTICE & PROCTORED_EXAM)
  const quizDefs = [
    {
      categoryName: 'Data Structures',
      instructor_id: instructorMain.user_id,
      title: 'Data Structures Foundations',
      description: 'Core practice check on arrays, stacks, linked lists, and BST traversals.',
      mode: QuizMode.PRACTICE,
      duration_minutes: 15,
      total_questions: 6,
      passing_score: 60,
      is_published: true,
    },
    {
      categoryName: 'Data Structures',
      instructor_id: instructorMain.user_id,
      title: 'Trees, Graphs & Asymptotic Midterm',
      description: 'Timed proctored assessment covering heaps, DSU, Fenwick trees, and graph algorithms.',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 20,
      total_questions: 8,
      passing_score: 70,
      is_published: true,
    },
    {
      categoryName: 'Database Systems',
      instructor_id: instructorMain.user_id,
      title: 'Relational Algebra & SQL Mastery',
      description: 'Practice queries, grouping, constraints, and normalization fundamentals.',
      mode: QuizMode.PRACTICE,
      duration_minutes: 15,
      total_questions: 6,
      passing_score: 60,
      is_published: true,
    },
    {
      categoryName: 'Database Systems',
      instructor_id: instructorMain.user_id,
      title: 'ACID Transactions & Indexing Exam',
      description: 'Proctored exam on B+ Trees, MVCC, Strict 2PL, WAL, and isolation anomalies.',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 20,
      total_questions: 8,
      passing_score: 70,
      is_published: true,
    },
    {
      categoryName: 'Operating Systems',
      instructor_id: admin.user_id,
      title: 'Processes, Threads & Deadlocks',
      description: 'Practice concepts on PCBs, thread memory layout, SJF, and Coffman conditions.',
      mode: QuizMode.PRACTICE,
      duration_minutes: 15,
      total_questions: 6,
      passing_score: 60,
      is_published: true,
    },
    {
      categoryName: 'Operating Systems',
      instructor_id: admin.user_id,
      title: 'Virtual Memory & Scheduling Exam',
      description: 'Proctored evaluation on TLBs, page tables, copy-on-write, thrashing, and Banker algorithm.',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 20,
      total_questions: 8,
      passing_score: 70,
      is_published: true,
    },
    {
      categoryName: 'Computer Networks',
      instructor_id: instructorTwo.user_id,
      title: 'TCP/IP, Subnetting & Routing Practice',
      description: 'Practice drill covering CIDR subnetting, ARP, TCP handshakes, and BGP.',
      mode: QuizMode.PRACTICE,
      duration_minutes: 15,
      total_questions: 6,
      passing_score: 60,
      is_published: true,
    },
    {
      categoryName: 'Computer Networks',
      instructor_id: instructorTwo.user_id,
      title: 'Computer Networks & Transport Protocols Exam',
      description: 'Timed proctored assessment covering OSI layers, CIDR routing, TCP congestion control, and DNS resolution.',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 20,
      total_questions: 8,
      passing_score: 70,
      is_published: true,
    },
    {
      categoryName: 'Full-Stack Development',
      instructor_id: instructorTwo.user_id,
      title: 'Full-Stack Architecture & Security Exam',
      description: 'Proctored comprehensive exam on NestJS ValidationPipe, JWT, CSRF, React hooks, and ACID locks.',
      mode: QuizMode.PROCTORED_EXAM,
      duration_minutes: 25,
      total_questions: 8,
      passing_score: 65,
      is_published: true,
    },
  ];

  const quizzes: Quiz[] = [];
  for (const q of quizDefs) {
    const category = categoryMap.get(q.categoryName)!;
    quizzes.push(
      await quizRepo.save(
        quizRepo.create({
          category_id: category.category_id,
          instructor_id: q.instructor_id,
          title: q.title,
          description: q.description,
          mode: q.mode,
          duration_minutes: q.duration_minutes,
          total_questions: q.total_questions,
          passing_score: q.passing_score,
          is_published: q.is_published,
        }),
      ),
    );
  }

  // 5. Seed 40 Historical QuizAttempts + AttemptAnswers + AuditLogs
  // Ensure every question gets multiple answers so AI difficulty model & 80/20 evaluation have rich telemetry!
  const nowMs = Date.now();
  const auditLogsToSave: AuditLog[] = [];

  // Initial login logs for demo realism
  for (const u of [admin, instructorMain, primaryStudent, students[1], students[2]]) {
    auditLogsToSave.push(
      auditRepo.create({
        user_id: u.user_id,
        action_type: AuditActionType.LOGIN,
        metadata: { email: u.email, role: u.role, source: 'seed' },
        created_at: new Date(nowMs - 20 * 24 * 3600 * 1000),
      }),
    );
  }

  auditLogsToSave.push(
    auditRepo.create({
      user_id: admin.user_id,
      action_type: AuditActionType.ROLE_UPDATED,
      metadata: {
        target_user_id: instructorTwo.user_id,
        target_email: instructorTwo.email,
        previous_role: UserRole.STUDENT,
        new_role: UserRole.INSTRUCTOR,
      },
      created_at: new Date(nowMs - 18 * 24 * 3600 * 1000),
    }),
  );

  // Target mastery profile for primaryStudent (student@quizora.edu) so Weak-Topic AI Recommendations trigger cleanly
  const primaryStudentCategorySkill = new Map<string, number>([
    [categoryMap.get('Data Structures')!.category_id, 0.88],
    [categoryMap.get('Full-Stack Development')!.category_id, 0.85],
    [categoryMap.get('Operating Systems')!.category_id, 0.68], // below 75%
    [categoryMap.get('Computer Networks')!.category_id, 0.52], // below 75%
    [categoryMap.get('Database Systems')!.category_id, 0.44],  // weakest (<75%)
  ]);

  let attemptCounter = 0;

  // 40 historical attempts: 5 students x 8 quizzes = 40 attempts!
  for (let sIdx = 0; sIdx < students.length; sIdx++) {
    const student = students[sIdx];

    for (let qIdx = 0; qIdx < quizzes.length; qIdx++) {
      const quiz = quizzes[qIdx];
      attemptCounter += 1;

      const daysAgo = Math.max(1, 22 - Math.floor(attemptCounter * 0.5));
      const startedAt = new Date(
        nowMs - daysAgo * 24 * 3600 * 1000 - qIdx * 1800 * 1000,
      );
      const durationSec = Math.floor((8 + rng() * 9) * 60);
      const submittedAt = new Date(startedAt.getTime() + durationSec * 1000);

      const pool = questionsByCategory.get(quiz.category_id) ?? [];
      // Deterministic rotating slice of questions so ALL 11 questions in each category accumulate rich attempts
      const selectedQuestions: typeof pool = [];
      for (let k = 0; k < quiz.total_questions; k++) {
        selectedQuestions.push(pool[(sIdx * 2 + qIdx + k) % pool.length]);
      }

      // Proctoring violation simulation on specific proctored exams
      let violationCount = 0;
      let status = AttemptStatus.SUBMITTED;
      if (quiz.mode === QuizMode.PROCTORED_EXAM) {
        if (
          (sIdx === 1 && qIdx === 1) ||
          (sIdx === 2 && qIdx === 3) ||
          (sIdx === 3 && qIdx === 5) ||
          (sIdx === 4 && qIdx === 7)
        ) {
          violationCount = 3 + (sIdx % 2);
          status = AttemptStatus.FLAGGED;
        } else if (sIdx === 0 && qIdx === 3) {
          violationCount = 1;
          status = AttemptStatus.SUBMITTED;
        } else if (sIdx === 3 && qIdx === 1) {
          violationCount = 0;
          status = AttemptStatus.AUTO_SUBMITTED;
        }
      } else if (sIdx === 2 && qIdx === 4) {
        status = AttemptStatus.AUTO_SUBMITTED;
      }

      let score = 0;
      let totalMarks = 0;

      const preparedAnswers: Array<{
        question_id: string;
        selected_option_id: string | null;
        time_spent_seconds: number;
        is_correct: boolean;
      }> = [];

      for (const item of selectedQuestions) {
        totalMarks += item.question.marks;

        // Baseline correctness & timing governed by effectiveDifficulty so empirical metrics align cleanly
        let baseCorrectProb = 0.85;
        let minTime = 10;
        let maxTime = 28;
        let skipProb = 0.01;

        if (item.effectiveDifficulty === Difficulty.MEDIUM) {
          baseCorrectProb = 0.56;
          minTime = 28;
          maxTime = 52;
          skipProb = 0.04;
        } else if (item.effectiveDifficulty === Difficulty.HARD) {
          baseCorrectProb = 0.24;
          minTime = 50;
          maxTime = 84;
          skipProb = 0.16;
        }

        // Blend student personal skill for primaryStudent to showcase personalized weak categories
        if (student.user_id === primaryStudent.user_id) {
          const catSkill =
            primaryStudentCategorySkill.get(quiz.category_id) ?? 0.7;
          baseCorrectProb = baseCorrectProb * 0.45 + catSkill * 0.55;
        } else {
          // Slight individual variance across other students
          const offset = (sIdx - 2) * 0.05;
          baseCorrectProb = Math.min(0.95, Math.max(0.1, baseCorrectProb + offset));
        }

        const isSkipped = rng() < skipProb;
        const correctOpt = item.options.find((o) => o.is_correct)!;
        const wrongOpts = item.options.filter((o) => !o.is_correct);

        let selectedOptionId: string | null = null;
        let isCorrect = false;

        if (!isSkipped) {
          isCorrect = rng() < baseCorrectProb;
          if (isCorrect) {
            selectedOptionId = correctOpt.option_id;
          } else {
            selectedOptionId =
              wrongOpts[Math.floor(rng() * wrongOpts.length)].option_id;
          }
        }

        if (isCorrect) {
          score += item.question.marks;
        }

        const timeSpent = Math.round(minTime + rng() * (maxTime - minTime));
        preparedAnswers.push({
          question_id: item.question.question_id,
          selected_option_id: selectedOptionId,
          time_spent_seconds: timeSpent,
          is_correct: isCorrect,
        });
      }

      const percentage =
        totalMarks > 0
          ? Math.round((score / totalMarks) * 10000) / 100
          : 0;
      const passed = percentage >= quiz.passing_score;

      const savedAttempt = await attemptRepo.save(
        attemptRepo.create({
          quiz_id: quiz.quiz_id,
          student_id: student.user_id,
          started_at: startedAt,
          submitted_at: submittedAt,
          score,
          total_marks: totalMarks,
          percentage,
          passed,
          status,
          violation_count: violationCount,
        }),
      );

      await answerRepo.save(
        preparedAnswers.map((pa) =>
          answerRepo.create({
            attempt_id: savedAttempt.attempt_id,
            ...pa,
          }),
        ),
      );

      auditLogsToSave.push(
        auditRepo.create({
          user_id: student.user_id,
          attempt_id: savedAttempt.attempt_id,
          action_type: AuditActionType.QUIZ_STARTED,
          metadata: { quiz_id: quiz.quiz_id, quiz_title: quiz.title, mode: quiz.mode },
          created_at: startedAt,
        }),
      );

      const violationTypes = [
        AuditActionType.TAB_SWITCH,
        AuditActionType.WINDOW_BLUR,
        AuditActionType.FULLSCREEN_EXIT,
      ];
      for (let v = 0; v < violationCount; v++) {
        auditLogsToSave.push(
          auditRepo.create({
            user_id: student.user_id,
            attempt_id: savedAttempt.attempt_id,
            action_type: violationTypes[v % violationTypes.length],
            metadata: {
              violation_count: v + 1,
              auto_flagged: v + 1 >= 3,
              reason: 'Simulated browser focus/visibility violation',
            },
            created_at: new Date(startedAt.getTime() + (v + 1) * 90 * 1000),
          }),
        );
      }

      auditLogsToSave.push(
        auditRepo.create({
          user_id: student.user_id,
          attempt_id: savedAttempt.attempt_id,
          action_type: AuditActionType.QUIZ_SUBMITTED,
          metadata: {
            quiz_id: quiz.quiz_id,
            percentage,
            passed,
            status,
          },
          created_at: submittedAt,
        }),
      );
    }
  }

  await auditRepo.save(auditLogsToSave);

  // 6. Run AI Difficulty Recalibration across all seeded questions
  console.log('Running AI difficulty recalibration on seeded question metrics...');
  const stats = await answerRepo
    .createQueryBuilder('aa')
    .select('aa.question_id', 'question_id')
    .addSelect('COUNT(*)', 'total_count')
    .addSelect(
      'SUM(CASE WHEN aa.is_correct = false THEN 1 ELSE 0 END)',
      'incorrect_count',
    )
    .addSelect(
      'SUM(CASE WHEN aa.selected_option_id IS NULL THEN 1 ELSE 0 END)',
      'skip_count',
    )
    .addSelect('AVG(aa.time_spent_seconds)', 'avg_time')
    .groupBy('aa.question_id')
    .getRawMany<{
      question_id: string;
      total_count: string;
      incorrect_count: string;
      skip_count: string;
      avg_time: string;
    }>();

  let recalibratedCount = 0;
  for (const row of stats) {
    const total = Number(row.total_count);
    if (total === 0) continue;
    const errorRate = Number(row.incorrect_count) / total;
    const skipRate = Number(row.skip_count) / total;
    const normTime = normalizeAvgTime(Number(row.avg_time));
    const pred = predictDifficulty([errorRate, normTime, skipRate]);

    await questionRepo.update(
      { question_id: row.question_id },
      {
        ai_predicted_difficulty: pred.predicted_difficulty,
        ai_confidence: pred.confidence,
      },
    );
    recalibratedCount += 1;
  }

  console.log('--------------------------------------------------');
  console.log('Quizora Seed Completed Successfully!');
  console.log(`Users:       ${1 + 2 + students.length} (1 Admin, 2 Instructors, 5 Students)`);
  console.log(`Categories:  ${categoryDefs.length}`);
  console.log(`Questions:   ${SEED_QUESTIONS.length} (${recalibratedCount} AI-calibrated)`);
  console.log(`Quizzes:     ${quizzes.length}`);
  console.log(`Attempts:    ${attemptCounter}`);
  console.log(`Audit Logs:  ${auditLogsToSave.length}`);
  console.log('Demo Accounts:');
  console.log('  Admin:      admin@quizora.edu / Admin@123');
  console.log('  Instructor: instructor@quizora.edu / Instructor@123');
  console.log('  Student:    student@quizora.edu / Student@123');
  console.log('--------------------------------------------------');

  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
