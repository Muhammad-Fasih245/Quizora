import * as dotenv from 'dotenv';
import * as path from 'path';
import { DataSource, In } from 'typeorm';
import { UserRole } from '../common/enums';
import { buildTypeOrmOptions } from '../database/data-source';
import { Category, Question, Quiz, User } from '../entities';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function allotExistingInstructors() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing in backend/.env');
  }

  const dataSource = new DataSource(
    buildTypeOrmOptions(process.env.DATABASE_URL, process.env.DB_SSL, true),
  );
  await dataSource.initialize();
  console.log('Connected to PostgreSQL (instructor_categories synced).');

  try {
    const userRepo = dataSource.getRepository(User);
    const categoryRepo = dataSource.getRepository(Category);
    const quizRepo = dataSource.getRepository(Quiz);
    const questionRepo = dataSource.getRepository(Question);

    const instructors = await userRepo.find({
      where: { role: UserRole.INSTRUCTOR },
      relations: ['assignedCategories'],
      order: { created_at: 'ASC' },
    });
    const allCategories = await categoryRepo.find({
      order: { name: 'ASC' },
    });

    if (allCategories.length === 0) {
      console.log('No categories found to allot.');
      return;
    }

    const catById = new Map(allCategories.map((c) => [c.category_id, c]));

    for (let idx = 0; idx < instructors.length; idx++) {
      const instructor = instructors[idx];
      const currentAssigned = instructor.assignedCategories ?? [];
      if (currentAssigned.length > 0) {
        console.log(
          `Instructor ${instructor.full_name} (${instructor.email}) already has ${currentAssigned.length} allotted course(s): ${currentAssigned.map((c) => c.name).join(', ')}`,
        );
        continue;
      }

      // Prefer categories where this instructor already owns quizzes or questions (max 2)
      const [ownedQuizzes, ownedQuestions] = await Promise.all([
        quizRepo.find({
          where: { instructor_id: instructor.user_id },
          select: ['category_id'],
        }),
        questionRepo.find({
          where: { instructor_id: instructor.user_id },
          select: ['category_id'],
        }),
      ]);

      const preferredIds = [
        ...new Set([
          ...ownedQuizzes.map((q) => q.category_id),
          ...ownedQuestions.map((q) => q.category_id),
        ]),
      ];

      let chosenIds = preferredIds.slice(0, 2);

      // If instructor has no quizzes/questions yet, assign 2 categories deterministically
      if (chosenIds.length === 0) {
        const first = allCategories[(idx * 2) % allCategories.length];
        const second =
          allCategories.length > 1
            ? allCategories[(idx * 2 + 1) % allCategories.length]
            : null;
        chosenIds = [first.category_id];
        if (second && second.category_id !== first.category_id) {
          chosenIds.push(second.category_id);
        }
      }

      const assigned =
        chosenIds.length > 0
          ? await categoryRepo.find({ where: { category_id: In(chosenIds) } })
          : [];

      instructor.assignedCategories = assigned
        .map((c) => catById.get(c.category_id) ?? c)
        .slice(0, 2);
      await userRepo.save(instructor);

      console.log(
        `Allotted ${instructor.assignedCategories.length} course(s) to ${instructor.full_name} (${instructor.email}): ${instructor.assignedCategories.map((c) => c.name).join(', ')}`,
      );
    }
  } finally {
    await dataSource.destroy();
    console.log('Database connection closed.');
  }
}

allotExistingInstructors().catch((err) => {
  console.error('Instructor course allotment failed:', err);
  process.exit(1);
});
