import { describe, expect, it } from "vitest";
import {
  completeSession,
  createSession,
  getQuestionResult,
  isAnswer,
  needsSelfReview,
  parseIntegrityLog,
  recordIntegrityEvent,
  recordResult,
  recordSubmission,
  restoreSession,
  serializeSession,
  sessionScore,
  setAnswer,
  summarizeIntegrity,
  withLocalResults,
  INTEGRITY_EVENT_LIMIT,
  type GradeResult,
  type SessionState,
} from "../../src/engine";
import { IntegritySettingsSchema, QuizDocumentSchema, type QuizDocument } from "../../src/schema";

const quiz: QuizDocument = QuizDocumentSchema.parse({
  schemaVersion: "1.0",
  id: "seam-quiz",
  title: "Seam Quiz",
  settings: { passingScore: 50 },
  questions: [
    {
      id: "q1",
      type: "single-choice",
      prompt: "Pick one",
      points: 2,
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctOptionId: "a",
    },
    { id: "q2", type: "true-false", prompt: "True?", points: 2, correctAnswer: true },
  ],
});

function fresh(): SessionState {
  return createSession(quiz, { contentHash: "h", seed: "s" });
}

const remote: GradeResult = {
  questionId: "q1",
  type: "single-choice",
  status: "correct",
  points: 2,
  maxPoints: 2,
};

describe("stored grades", () => {
  it("records a grade from any grader and keeps the first one", () => {
    const state = recordResult(fresh(), remote);
    expect(state.checkedQuestionIds).toEqual(["q1"]);
    expect(getQuestionResult(state, "q1")).toEqual(remote);
    const again = recordResult(state, { ...remote, status: "incorrect", points: 0 });
    expect(getQuestionResult(again, "q1")).toEqual(remote);
  });

  it("scores from stored grades without the answer key", () => {
    const state = recordResult(fresh(), remote);
    const score = sessionScore(state, {
      questions: quiz.questions.map(({ id, type, points }) => ({ id, type, points })),
      settings: { passingScore: 50 },
    });
    expect(score).toMatchObject({ score: 2, maxScore: 4, percentage: 50, passed: true });
    expect(score.results[1]).toMatchObject({ questionId: "q2", status: "unanswered" });
  });

  it("finishes with a submitted score and stores every grade", () => {
    const submitted = {
      results: [remote, { ...remote, questionId: "q2", type: "true-false" as const }],
      score: 4,
      maxScore: 4,
      percentage: 100,
      passed: true,
    };
    const { state, summary } = recordSubmission(fresh(), submitted, { completedAt: "2026-12-13" });
    expect(state.status).toBe("completed");
    expect(summary).toMatchObject({ score: 4, percentage: 100, completedAt: "2026-12-13" });
    expect(getQuestionResult(state, "q2")?.status).toBe("correct");
    expect(state.bestScore).toEqual(summary);
  });

  it("fills in grades for snapshots saved before grades were stored", () => {
    let state = setAnswer(fresh(), "q1", { type: "single-choice", selectedOptionId: "a" });
    state = { ...state, checkedQuestionIds: ["q1"] };
    expect(getQuestionResult(state, "q1")).toBeUndefined();
    expect(getQuestionResult(withLocalResults(state, quiz), "q1")?.status).toBe("correct");

    const completed = completeSession(state, quiz).state;
    const { results: _dropped, ...old } = completed;
    expect(Object.keys(withLocalResults(old, quiz).results ?? {})).toEqual(["q1", "q2"]);
  });

  it("restores valid stored grades and drops forged ones", () => {
    const state = recordResult(fresh(), remote);
    const snapshot = JSON.parse(serializeSession(state)) as Record<string, unknown>;
    snapshot["results"] = {
      q1: remote,
      q2: { questionId: "q2", type: "single-choice", status: "correct", points: 2, maxPoints: 2 },
      q9: { ...remote, questionId: "q9" },
    };
    const restored = restoreSession(snapshot, quiz, "h");
    expect(restored?.results).toEqual({ q1: remote });
  });
});

describe("answer validation registry", () => {
  it("accepts well-formed answers and rejects unknown types", () => {
    expect(isAnswer({ type: "ordering", order: ["a"] })).toBe(true);
    expect(isAnswer({ type: "ordering", order: [1] })).toBe(false);
    expect(isAnswer({ type: "x-plugin:thing" })).toBe(false);
    expect(isAnswer({ type: "constructor" })).toBe(false);
    expect(isAnswer("single-choice")).toBe(false);
  });
});

describe("needsSelfReview", () => {
  const essay = {
    type: "long-answer",
    gradingMode: "self-assessment",
    minWords: 2,
  };
  it("uses only data a learner already sees", () => {
    expect(needsSelfReview(essay, { type: "long-answer", text: "two words" })).toBe(true);
    expect(needsSelfReview(essay, { type: "long-answer", text: "one" })).toBe(false);
    expect(needsSelfReview(essay, undefined)).toBe(false);
    expect(
      needsSelfReview(essay, {
        type: "long-answer",
        text: "two words",
        selfAssessment: { kind: "rating", rating: "met" },
      }),
    ).toBe(false);
    expect(needsSelfReview({ ...essay, gradingMode: "keyword" }, undefined)).toBe(false);
  });
});

describe("integrity rules", () => {
  const settings = (input: object) => IntegritySettingsSchema.parse(input);

  it("logs, warns, and submits at the limit", () => {
    const policy = settings({ focusLoss: "submit", maxFocusLoss: 2 });
    const first = recordIntegrityEvent(fresh(), { kind: "focus-loss", at: 1 }, policy);
    expect(first).toMatchObject({ action: "warn", leavesLeft: 1 });
    const copy = recordIntegrityEvent(first.state, { kind: "copy", at: 2 }, policy);
    expect(copy.action).toBe("none");
    expect(copy.state.integrity?.leaves).toBe(1);
    const second = recordIntegrityEvent(copy.state, { kind: "fullscreen-exit", at: 3 }, policy);
    expect(second).toMatchObject({ action: "submit", leavesLeft: 0 });
    expect(summarizeIntegrity(second.state.integrity)).toEqual({
      "focus-loss": 1,
      "fullscreen-exit": 1,
      copy: 1,
    });

    expect(recordIntegrityEvent(fresh(), { kind: "focus-loss", at: 1 }, settings({})).action).toBe(
      "warn",
    );
    const logOnly = settings({ focusLoss: "log" });
    expect(recordIntegrityEvent(fresh(), { kind: "focus-loss", at: 1 }, logOnly).action).toBe(
      "none",
    );
  });

  it("ignores events after the attempt and caps the log", () => {
    const done = completeSession(fresh(), quiz).state;
    const after = recordIntegrityEvent(done, { kind: "focus-loss", at: 1 }, settings({}));
    expect(after.state).toBe(done);

    let state = fresh();
    for (let index = 0; index < INTEGRITY_EVENT_LIMIT + 5; index += 1) {
      state = recordIntegrityEvent(state, { kind: "focus-loss", at: index }, settings({})).state;
    }
    expect(state.integrity?.events).toHaveLength(INTEGRITY_EVENT_LIMIT);
    expect(state.integrity?.leaves).toBe(INTEGRITY_EVENT_LIMIT + 5);
  });

  it("survives a reload and rejects a malformed log", () => {
    const state = recordIntegrityEvent(
      fresh(),
      { kind: "focus-loss", at: 5, questionId: "q1" },
      settings({}),
    ).state;
    const restored = restoreSession(JSON.parse(serializeSession(state)), quiz, "h");
    expect(restored?.integrity).toEqual(state.integrity);
    expect(parseIntegrityLog({ leaves: -1, events: [] })).toBeUndefined();
    expect(parseIntegrityLog({ leaves: 1, events: [{ kind: "nope", at: 1 }, "x"] })).toEqual({
      leaves: 1,
      events: [],
    });
  });
});
