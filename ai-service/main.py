from __future__ import annotations

from typing import Dict, List, Literal, Optional
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split

LABELS: List[Literal["EASY", "MEDIUM", "HARD"]] = ["EASY", "MEDIUM", "HARD"]
FEATURE_NAMES = [
    "error_rate",
    "normalized_time",
    "skip_rate",
    "discrimination_index",
]


def _build_calibrated_dataset(
    samples_per_class: int = 160, seed: int = 42
) -> tuple[np.ndarray, np.ndarray]:
    """
    Generate calibrated psychometric item response telemetry across EASY, MEDIUM,
    and HARD difficulty classes using 4 features:
    [error_rate, normalized_time, skip_rate, discrimination_index].
    """
    rng = np.random.default_rng(seed)
    features: List[np.ndarray] = []
    targets: List[str] = []

    # EASY: low error rate, fast response, very low skip rate, modest ceiling discrimination
    easy_x = np.column_stack(
        [
            np.clip(rng.normal(0.18, 0.08, samples_per_class), 0.01, 0.42),
            np.clip(rng.normal(0.24, 0.09, samples_per_class), 0.05, 0.52),
            np.clip(rng.normal(0.03, 0.025, samples_per_class), 0.0, 0.14),
            np.clip(rng.normal(0.26, 0.10, samples_per_class), -0.05, 0.55),
        ]
    )
    features.append(easy_x)
    targets.extend(["EASY"] * samples_per_class)

    # MEDIUM: balanced error rate, moderate time, moderate skips, strongest discrimination
    medium_x = np.column_stack(
        [
            np.clip(rng.normal(0.43, 0.09, samples_per_class), 0.22, 0.66),
            np.clip(rng.normal(0.49, 0.11, samples_per_class), 0.24, 0.78),
            np.clip(rng.normal(0.09, 0.04, samples_per_class), 0.0, 0.24),
            np.clip(rng.normal(0.50, 0.12, samples_per_class), 0.15, 0.85),
        ]
    )
    features.append(medium_x)
    targets.extend(["MEDIUM"] * samples_per_class)

    # HARD: high error rate, longer solve times, noticeable skips, varied discrimination
    hard_x = np.column_stack(
        [
            np.clip(rng.normal(0.73, 0.10, samples_per_class), 0.50, 0.98),
            np.clip(rng.normal(0.76, 0.11, samples_per_class), 0.48, 1.00),
            np.clip(rng.normal(0.24, 0.08, samples_per_class), 0.06, 0.55),
            np.clip(rng.normal(0.38, 0.16, samples_per_class), -0.15, 0.78),
        ]
    )
    features.append(hard_x)
    targets.extend(["HARD"] * samples_per_class)

    X = np.vstack(features)
    y = np.array(targets)
    return X, y


class DifficultyEngine:
    def __init__(self) -> None:
        X, y = _build_calibrated_dataset()

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, stratify=y, random_state=42
        )

        self.eval_model = RandomForestClassifier(
            n_estimators=100, random_state=42
        )
        self.eval_model.fit(X_train, y_train)
        y_pred = self.eval_model.predict(X_test)

        cm = confusion_matrix(y_test, y_pred, labels=LABELS)
        self.metrics_payload = {
            "model_name": "RandomForestClassifier (n=100)",
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(
                float(
                    precision_score(
                        y_test, y_pred, labels=LABELS, average="macro", zero_division=0
                    )
                ),
                4,
            ),
            "recall": round(
                float(
                    recall_score(
                        y_test, y_pred, labels=LABELS, average="macro", zero_division=0
                    )
                ),
                4,
            ),
            "f1_score": round(
                float(
                    f1_score(
                        y_test, y_pred, labels=LABELS, average="macro", zero_division=0
                    )
                ),
                4,
            ),
            "confusion_matrix": [[int(cell) for cell in row] for row in cm],
            "labels": list(LABELS),
            "dataset_size": int(len(y)),
            "train_size": int(len(y_train)),
            "test_size": int(len(y_test)),
        }

        self.model = RandomForestClassifier(n_estimators=100, random_state=42)
        self.model.fit(X, y)
        self.class_order = list(self.model.classes_)
        self.feature_importances = {
            name: round(float(val), 4)
            for name, val in zip(FEATURE_NAMES, self.model.feature_importances_)
        }
        self.metrics_payload["feature_importances"] = self.feature_importances

    def predict(
        self, items: List["QuestionTelemetryInput"]
    ) -> tuple[List[dict], Dict[str, float]]:
        if not items:
            return [], self.feature_importances

        matrix = np.array(
            [
                [
                    float(np.clip(item.error_rate, 0.0, 1.0)),
                    float(np.clip(item.normalized_time, 0.0, 1.0)),
                    float(np.clip(item.skip_rate, 0.0, 1.0)),
                    float(np.clip(item.discrimination_index, -1.0, 1.0)),
                ]
                for item in items
            ],
            dtype=float,
        )

        probas = self.model.predict_proba(matrix)
        predictions: List[dict] = []

        for item, probs in zip(items, probas):
            best_idx = int(np.argmax(probs))
            predicted = str(self.class_order[best_idx])
            confidence = round(float(probs[best_idx]), 4)
            predictions.append(
                {
                    "question_id": item.question_id,
                    "ai_predicted_difficulty": predicted,
                    "ai_confidence": confidence,
                    "is_drift": predicted != item.declared_difficulty,
                }
            )

        return predictions, self.feature_importances


engine = DifficultyEngine()

app = FastAPI(
    title="Quizora AI Microservice",
    description="Random Forest item difficulty calibration and adaptive learning recommendation engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class QuestionTelemetryInput(BaseModel):
    question_id: str
    declared_difficulty: Literal["EASY", "MEDIUM", "HARD"]
    error_rate: float = Field(ge=0.0, le=1.0)
    normalized_time: float = Field(ge=0.0, le=1.0)
    skip_rate: float = Field(ge=0.0, le=1.0)
    discrimination_index: float = Field(default=0.2, ge=-1.0, le=1.0)
    attempt_count: int = Field(default=0, ge=0)


class PredictDifficultyRequest(BaseModel):
    questions: List[QuestionTelemetryInput]


class CategoryStatInput(BaseModel):
    category_id: str
    category_name: str
    accuracy: Optional[float] = None
    avg_time: float = 0.0
    attempts_count: int = 0
    weak_question_ids: List[str] = Field(default_factory=list)


class AvailableQuizInput(BaseModel):
    quiz_id: str
    title: str
    description: str = ""
    category_id: str
    category_name: str = "General"
    mode: Literal["PRACTICE", "PROCTORED_EXAM"] = "PRACTICE"
    duration_minutes: int = 15
    total_questions: int = 5
    passing_score: float = 60.0
    deadline_at: Optional[str] = None
    attempted: bool = False


class RecommendRequest(BaseModel):
    student_id: str
    category_stats: List[CategoryStatInput] = Field(default_factory=list)
    available_quizzes: List[AvailableQuizInput] = Field(default_factory=list)


@app.get("/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "model_name": engine.metrics_payload["model_name"],
        "accuracy": engine.metrics_payload["accuracy"],
    }


@app.get("/ai/model-metrics")
def get_model_metrics() -> dict:
    return engine.metrics_payload


@app.post("/ai/predict-difficulty")
def predict_difficulty(payload: PredictDifficultyRequest) -> dict:
    predictions, feature_importances = engine.predict(payload.questions)
    return {
        "predictions": predictions,
        "feature_importances": feature_importances,
    }


@app.post("/ai/recommend")
def recommend(payload: RecommendRequest) -> dict:
    insights = []
    priority_by_category: Dict[str, dict] = {}

    for stat in payload.category_stats:
        has_attempts = stat.attempts_count > 0 and stat.accuracy is not None
        acc = float(stat.accuracy) if has_attempts and stat.accuracy is not None else None
        time_penalty = min(15.0, max(0.0, (stat.avg_time / 90.0) * 12.0))

        if acc is not None and acc < 55.0:
            status = "CRITICAL"
            priority = round((75.0 - acc) * 1.2 + time_penalty + 15.0, 1)
            reason = (
                f"Critical Focus: {acc:.1f}% accuracy ({stat.attempts_count} graded items, "
                f"{stat.avg_time:.0f}s avg) — target foundational drills immediately."
            )
        elif acc is not None and acc < 75.0:
            status = "NEEDS_PRACTICE"
            priority = round((75.0 - acc) * 1.1 + time_penalty + 8.0, 1)
            reason = (
                f"Needs Practice: {acc:.1f}% mastery (below 75% benchmark) — "
                f"focused practice will close the gap."
            )
        elif acc is not None:
            status = "MASTERED"
            priority = round(max(2.0, 20.0 - (acc - 75.0) * 0.5), 1)
            reason = (
                f"Mastered: Strong {acc:.1f}% accuracy exceeding the 75% mastery threshold."
            )
        else:
            status = "NEEDS_PRACTICE"
            priority = 32.0
            reason = (
                f"Needs Practice: No graded baseline in {stat.category_name} yet — "
                f"take a starter sprint to calibrate mastery."
            )

        insight = {
            "category_id": stat.category_id,
            "category_name": stat.category_name,
            "accuracy": round(acc, 2) if acc is not None else None,
            "avg_time": round(float(stat.avg_time), 1),
            "attempts_count": stat.attempts_count,
            "status": status,
            "priority_score": priority,
            "recommendation_reason": reason,
            "weak_question_ids": stat.weak_question_ids,
        }
        insights.append(insight)
        priority_by_category[stat.category_id] = insight

    insights.sort(
        key=lambda x: (
            0 if x["status"] == "CRITICAL" else 1 if x["status"] == "NEEDS_PRACTICE" else 2,
            -x["priority_score"],
        )
    )

    ranked_quizzes = []
    for quiz in payload.available_quizzes:
        cat_info = priority_by_category.get(quiz.category_id)
        if not cat_info:
            continue
        is_weak = cat_info["status"] in ("CRITICAL", "NEEDS_PRACTICE") and (
            cat_info["accuracy"] is not None and cat_info["accuracy"] < 75.0
        )
        if not is_weak and any(
            i["accuracy"] is not None and i["accuracy"] < 75.0 for i in insights
        ):
            continue

        mode_bonus = 15.0 if quiz.mode == "PRACTICE" else 0.0
        unattempted_bonus = 10.0 if not quiz.attempted else 0.0
        quiz_priority = round(
            cat_info["priority_score"] + mode_bonus + unattempted_bonus, 1
        )
        ranked_quizzes.append(
            {
                "quiz_id": quiz.quiz_id,
                "title": quiz.title,
                "description": quiz.description,
                "category_id": quiz.category_id,
                "category_name": quiz.category_name,
                "mode": quiz.mode,
                "duration_minutes": quiz.duration_minutes,
                "total_questions": quiz.total_questions,
                "passing_score": quiz.passing_score,
                "deadline_at": quiz.deadline_at,
                "category_accuracy": cat_info["accuracy"],
                "priority_score": quiz_priority,
                "recommendation_reason": cat_info["recommendation_reason"],
            }
        )

    ranked_quizzes.sort(key=lambda q: -q["priority_score"])

    # Round-robin draw of prioritized weak question IDs weighted by highest urgency topics
    recommended_question_ids: List[str] = []
    seen_qids = set()
    ordered_buckets = [
        list(i["weak_question_ids"])
        for i in insights
        if i["weak_question_ids"] and i["status"] != "MASTERED"
    ]
    if not ordered_buckets:
        ordered_buckets = [list(i["weak_question_ids"]) for i in insights if i["weak_question_ids"]]

    cursor = 0
    while len(recommended_question_ids) < 15 and any(cursor < len(b) for b in ordered_buckets):
        for bucket in ordered_buckets:
            if cursor < len(bucket):
                qid = bucket[cursor]
                if qid not in seen_qids:
                    seen_qids.add(qid)
                    recommended_question_ids.append(qid)
        cursor += 1

    return {
        "student_id": payload.student_id,
        "weak_topic_insights": insights,
        "ranked_quizzes": ranked_quizzes[:6],
        "recommended_question_ids": recommended_question_ids,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
