import * as dotenv from 'dotenv';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { UserRole } from '../common/enums';
import { buildTypeOrmOptions } from '../database/data-source';
import { Category, Question, Quiz, User } from '../entities';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function syncOwnership() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing in backend/.env');
  }

  const dataSource = new DataSource(
    buildTypeOrmOptions(process.env.DATABASE_URL, process.env.DB_SSL, true),
  );
  await dataSource.initialize();
  console.log('Connected to PostgreSQL.');

  try {
    const categoryRepo = dataSource.getRepository(Category);
    const quizRepo = dataSource.getRepository(Quiz);
    const questionRepo = dataSource.getRepository(Question);
    const userRepo = dataSource.getRepository(User);

    const [categories, instructors, quizzes, questions] = await Promise.all([
      categoryRepo.find({ order: { name: 'ASC' } }),
      userRepo.find({
        where: { role: UserRole.INSTRUCTOR },
        relations: ['assignedCategories'],
        order: { created_at: 'ASC' },
      }),
      quizRepo.find(),
      questionRepo.find(),
    ]);

    const authorizedByCategoryId = new Map<string, User[]>();
    for (const cat of categories) {
      authorizedByCategoryId.set(cat.category_id, []);
    }
    for (const inst of instructors) {
      for (const cat of inst.assignedCategories ?? []) {
        const list = authorizedByCategoryId.get(cat.category_id) ?? [];
        list.push(inst);
        authorizedByCategoryId.set(cat.category_id, list);
      }
    }

    const catMap = new Map(categories.map((c) => [c.category_id, c]));

    let quizzesReassigned = 0;
    let questionsReassigned = 0;
    const unassignedCategories = new Set<string>();

    for (const quiz of quizzes) {
      const authorized = authorizedByCategoryId.get(quiz.category_id) ?? [];
      if (authorized.length === 0) {
        unassignedCategories.add(catMap.get(quiz.category_id)?.name ?? quiz.category_id);
        continue;
      }
      const isAuthorizedOwner = authorized.some(
        (u) => u.user_id === quiz.instructor_id,
      );
      if (!isAuthorizedOwner) {
        const targetInstructor = authorized[0];
        await quizRepo.update(
          { quiz_id: quiz.quiz_id },
          { instructor_id: targetInstructor.user_id },
        );
        quizzesReassigned += 1;
        console.log(
          `[Quiz] "${quiz.title}" (${catMap.get(quiz.category_id)?.name}) -> ${targetInstructor.full_name} (${targetInstructor.email})`,
        );
      }
    }

    for (const question of questions) {
      const authorized =
        authorizedByCategoryId.get(question.category_id) ?? [];
      if (authorized.length === 0) {
        unassignedCategories.add(
          catMap.get(question.category_id)?.name ?? question.category_id,
        );
        continue;
      }
      const isAuthorizedOwner = authorized.some(
        (u) => u.user_id === question.instructor_id,
      );
      if (!isAuthorizedOwner) {
        const targetInstructor = authorized[0];
        await questionRepo.update(
          { question_id: question.question_id },
          { instructor_id: targetInstructor.user_id },
        );
        questionsReassigned += 1;
      }
    }

    console.log('\n============================================================');
    console.log('            QUIZORA OWNERSHIP SYNC SUMMARY');
    console.log('============================================================');
    for (const cat of categories) {
      const auth = authorizedByCategoryId.get(cat.category_id) ?? [];
      console.log(
        `  - ${cat.name.padEnd(24)} | Authorized: ${
          auth.length > 0
            ? auth.map((u) => `${u.full_name} (${u.email})`).join(', ')
            : 'NONE (no instructor allotted yet)'
        }`,
      );
    }
    console.log(`Quizzes Checked   : ${quizzes.length} | Reassigned: ${quizzesReassigned}`);
    console.log(`Questions Checked : ${questions.length} | Reassigned: ${questionsReassigned}`);
    if (unassignedCategories.size > 0) {
      console.log(
        `Skipped unassigned courses: ${[...unassignedCategories].join(', ')}`,
      );
    }
    console.log('============================================================\n');
  } finally {
    await dataSource.destroy();
    console.log('Database connection closed.');
  }
}

syncOwnership().catch((err) => {
  console.error('Ownership sync failed:', err);
  process.exit(1);
});
