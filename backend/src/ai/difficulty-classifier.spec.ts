import { Difficulty } from '../common/enums';
import {
  TrainingSample,
  evaluateClassifier,
  normalizeAvgTime,
  predictDifficulty,
  trainSoftmaxClassifier,
} from './difficulty-classifier';

describe('DifficultyClassifier (Multinomial Logistic Regression)', () => {
  it('classifies low error, fast response, zero skip as EASY', () => {
    const pred = predictDifficulty([0.1, normalizeAvgTime(16), 0.0]);
    expect(pred.predicted_difficulty).toBe(Difficulty.EASY);
    expect(pred.confidence).toBeGreaterThan(0.6);
  });

  it('classifies moderate error and response latency as MEDIUM', () => {
    const pred = predictDifficulty([0.45, normalizeAvgTime(42), 0.05]);
    expect(pred.predicted_difficulty).toBe(Difficulty.MEDIUM);
    expect(pred.confidence).toBeGreaterThan(0.45);
  });

  it('classifies high error, slow response, and skips as HARD', () => {
    const pred = predictDifficulty([0.82, normalizeAvgTime(72), 0.2]);
    expect(pred.predicted_difficulty).toBe(Difficulty.HARD);
    expect(pred.confidence).toBeGreaterThan(0.6);
  });

  it('trains on 80/20 split and evaluates Precision, Recall, F1, and Confusion Matrix', () => {
    const dataset: TrainingSample[] = [];
    for (let i = 0; i < 15; i++) {
      dataset.push({
        features: [0.08 + (i % 4) * 0.03, 0.18 + (i % 3) * 0.04, 0.01],
        label: Difficulty.EASY,
      });
      dataset.push({
        features: [0.42 + (i % 4) * 0.03, 0.45 + (i % 3) * 0.04, 0.05],
        label: Difficulty.MEDIUM,
      });
      dataset.push({
        features: [0.76 + (i % 4) * 0.04, 0.72 + (i % 3) * 0.05, 0.18],
        label: Difficulty.HARD,
      });
    }

    const train = dataset.slice(0, 36);
    const test = dataset.slice(36);
    const weights = trainSoftmaxClassifier(train, { epochs: 1200 });
    const metrics = evaluateClassifier(weights, test);

    expect(metrics.accuracy).toBeGreaterThanOrEqual(0.85);
    expect(metrics.macroF1).toBeGreaterThanOrEqual(0.85);
    expect(metrics.confusionMatrix.length).toBe(3);
  });
});
