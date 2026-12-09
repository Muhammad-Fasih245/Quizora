import 'dotenv/config';
import { AttemptStatus, Difficulty } from '../common/enums';
import { AppDataSource } from '../database/data-source';
import { AttemptAnswer, Question } from '../entities';
import {
  DIFFICULTY_CLASSES,
  TrainingSample,
  evaluateClassifier,
  normalizeAvgTime,
  trainSoftmaxClassifier,
} from './difficulty-classifier';

interface EvalAggRow {
  question_id: string;
  declared_difficulty: Difficulty;
  ai_predicted_difficulty: Difficulty | null;
  total_count: string;
  incorrect_count: string;
  skip_count: string;
  avg_time: string;
}

function deterministicShuffle<T>(arr: T[], seed = 1337): T[] {
  const copy = [...arr];
  let state = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (1664525 * state + 1013904223) >>> 0;
    const j = state % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function evaluateAi() {
  console.log('Initializing Quizora AI Difficulty Classifier Evaluation...');
  await AppDataSource.initialize();

  const answerRepo = AppDataSource.getRepository(AttemptAnswer);

  const rows = await answerRepo
    .createQueryBuilder('aa')
    .innerJoin('aa.attempt', 'attempt')
    .innerJoin('aa.question', 'q')
    .select('q.question_id', 'question_id')
    .addSelect('q.declared_difficulty', 'declared_difficulty')
    .addSelect('q.ai_predicted_difficulty', 'ai_predicted_difficulty')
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
    .where('attempt.status != :inProgress', {
      inProgress: AttemptStatus.IN_PROGRESS,
    })
    .groupBy('q.question_id')
    .addGroupBy('q.declared_difficulty')
    .addGroupBy('q.ai_predicted_difficulty')
    .getRawMany<EvalAggRow>();

  if (rows.length < 10) {
    console.error(
      `Insufficient question telemetry found (${rows.length} questions). Please run "npm run seed" first.`,
    );
    await AppDataSource.destroy();
    process.exit(1);
  }

  const samples: Array<TrainingSample & { question_id: string }> = rows.map(
    (r) => {
      const total = Number(r.total_count);
      const errorRate = total > 0 ? Number(r.incorrect_count) / total : 0;
      const skipRate = total > 0 ? Number(r.skip_count) / total : 0;
      const normTime = normalizeAvgTime(Number(r.avg_time));

      return {
        question_id: r.question_id,
        features: [errorRate, normTime, skipRate],
        label: r.declared_difficulty,
      };
    },
  );

  // Stratified 80/20 split across difficulty classes for balanced evaluation
  const trainSet: TrainingSample[] = [];
  const testSet: TrainingSample[] = [];

  for (const cls of DIFFICULTY_CLASSES) {
    const classSamples = deterministicShuffle(
      samples.filter((s) => s.label === cls),
      2026 + cls.length,
    );
    const splitIdx = Math.max(1, Math.floor(classSamples.length * 0.8));
    trainSet.push(...classSamples.slice(0, splitIdx));
    testSet.push(...classSamples.slice(splitIdx));
  }

  const trainedWeights = trainSoftmaxClassifier(trainSet, {
    epochs: 1500,
    learningRate: 0.7,
    l2Lambda: 0.004,
  });

  const metrics = evaluateClassifier(trainedWeights, testSet);

  const totalQuestions = await AppDataSource.getRepository(Question).count();
  const driftCount = rows.filter(
    (r) =>
      r.ai_predicted_difficulty &&
      r.ai_predicted_difficulty !== r.declared_difficulty,
  ).length;

  console.log('\n============================================================');
  console.log('   QUIZORA AI DIFFICULTY CLASSIFIER — 80/20 EVALUATION');
  console.log('============================================================');
  console.log(`Total Questions in Bank:  ${totalQuestions}`);
  console.log(`Questions w/ Telemetry:   ${samples.length}`);
  console.log(`Training Split (80%):     ${trainSet.length} samples`);
  console.log(`Test Split (20%):         ${testSet.length} samples`);
  console.log(`Difficulty Drift Items:   ${driftCount} (declared != empirical AI)`);
  console.log('------------------------------------------------------------');
  console.log(`Accuracy:         ${(metrics.accuracy * 100).toFixed(2)}%`);
  console.log(`Macro Precision:  ${(metrics.macroPrecision * 100).toFixed(2)}%`);
  console.log(`Macro Recall:     ${(metrics.macroRecall * 100).toFixed(2)}%`);
  console.log(`Macro F1-Score:   ${(metrics.macroF1 * 100).toFixed(2)}%`);
  console.log('------------------------------------------------------------');
  console.log('Per-Class Metrics:');
  console.log('Class      | Precision | Recall   | F1-Score | Support');
  console.log('-----------+-----------+----------+----------+--------');
  for (const label of metrics.labels) {
    const m = metrics.perClass[label];
    console.log(
      `${label.padEnd(10)} | ${(m.precision * 100).toFixed(1).padStart(7)}%  | ${(m.recall * 100).toFixed(1).padStart(6)}%  | ${(m.f1 * 100).toFixed(1).padStart(6)}%  | ${String(m.support).padStart(4)}`,
    );
  }
  console.log('------------------------------------------------------------');
  console.log('Confusion Matrix (Rows = Actual, Cols = Predicted):');
  console.log('Actual \\ Pred |  EASY  | MEDIUM |  HARD');
  console.log('--------------+--------+--------+-------');
  metrics.labels.forEach((label, idx) => {
    const row = metrics.confusionMatrix[idx];
    console.log(
      `${label.padEnd(13)} | ${String(row[0]).padStart(5)}  | ${String(row[1]).padStart(5)}  | ${String(row[2]).padStart(5)}`,
    );
  });
  console.log('============================================================\n');

  await AppDataSource.destroy();
}

evaluateAi().catch((err) => {
  console.error('AI Evaluation failed:', err);
  process.exit(1);
});
