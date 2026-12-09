import { Difficulty, UserRole } from '../common/enums';
import { QuestionsService } from './questions.service';

describe('QuestionsService Security Sanitization', () => {
  it('strips is_correct and explanation when userRole is STUDENT', async () => {
    const mockQuestion = {
      question_id: 'q-1',
      category_id: 'cat-1',
      instructor_id: 'inst-1',
      question_text: 'What is O(1)?',
      image_url: null,
      declared_difficulty: Difficulty.EASY,
      ai_predicted_difficulty: Difficulty.EASY,
      ai_confidence: 0.91,
      marks: 1,
      explanation: 'Secret explanation',
      category: { category_id: 'cat-1', name: 'Data Structures' },
      options: [
        { option_id: 'o-1', question_id: 'q-1', option_text: 'Constant time', is_correct: true },
        { option_id: 'o-2', question_id: 'q-1', option_text: 'Linear time', is_correct: false },
      ],
    };

    const mockRepo = {
      findOne: jest.fn().mockResolvedValue(mockQuestion),
    };

    const service = new QuestionsService(
      mockRepo as never,
      {} as never,
      {} as never,
    );

    const studentView = (await service.findOne('q-1', UserRole.STUDENT)) as Record<
      string,
      unknown
    >;
    expect(studentView.explanation).toBeUndefined();
    const studentOptions = studentView.options as Array<Record<string, unknown>>;
    expect(studentOptions).toHaveLength(2);
    expect(studentOptions[0].is_correct).toBeUndefined();
    expect(studentOptions[1].is_correct).toBeUndefined();

    const instructorView = (await service.findOne(
      'q-1',
      UserRole.INSTRUCTOR,
    )) as Record<string, unknown>;
    expect(instructorView.explanation).toBe('Secret explanation');
    const instOptions = instructorView.options as Array<Record<string, unknown>>;
    expect(instOptions[0].is_correct).toBe(true);
  });

  it('prevents instructor from accessing or creating questions outside allotted courses', async () => {
    const mockQuestion = {
      question_id: 'q-1',
      category_id: 'cat-unassigned',
      instructor_id: 'inst-1',
      question_text: 'Sample',
      declared_difficulty: Difficulty.EASY,
      marks: 1,
      explanation: 'Exp',
      options: [],
    };
    const service = new QuestionsService(
      { findOne: jest.fn().mockResolvedValue(mockQuestion) } as never,
      {} as never,
      {} as never,
    );

    const instructorUser = {
      user_id: 'inst-1',
      role: UserRole.INSTRUCTOR,
      assignedCategories: [{ category_id: 'cat-assigned', name: 'Algorithms' }],
    } as never;

    await expect(service.findOne('q-1', instructorUser)).rejects.toThrow(
      'You can only manage questions in courses allotted to you.',
    );

    await expect(
      service.create(
        {
          category_id: 'cat-unassigned',
          question_text: 'Blocked?',
          declared_difficulty: Difficulty.EASY,
          marks: 1,
          explanation: 'Exp',
          options: [
            { option_text: 'A', is_correct: true },
            { option_text: 'B', is_correct: false },
          ],
        },
        instructorUser,
      ),
    ).rejects.toThrow(
      'You can only manage questions in courses allotted to you.',
    );
  });
});
