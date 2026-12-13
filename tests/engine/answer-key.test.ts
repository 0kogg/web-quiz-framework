import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { compileQuiz } from "../../src/content";
import {
  gradeQuestion,
  joinCompiledQuiz,
  resolveCorrectOrder,
  splitCompiledQuiz,
  type Answer,
} from "../../src/engine";
import { QuizDocumentSchema, type CompiledQuestion, type CompiledQuiz } from "../../src/schema";

const EXAMPLES = join(import.meta.dirname, "../../examples/quizzes");
let quiz: CompiledQuiz;

beforeAll(async () => {
  const document = QuizDocumentSchema.parse(
    JSON.parse(readFileSync(join(EXAMPLES, "showcase.json"), "utf8")),
  );
  quiz = (await compileQuiz(document, { sourceDir: EXAMPLES })).quiz;
});

/** A right, a wrong, and an empty answer for each question type. */
function sampleAnswers(question: CompiledQuestion): (Answer | undefined)[] {
  switch (question.type) {
    case "single-choice":
    case "terminal-output": {
      const wrong = question.options.find((option) => option.id !== question.correctOptionId);
      return [
        { type: question.type, selectedOptionId: question.correctOptionId },
        { type: question.type, selectedOptionId: wrong?.id ?? null },
        undefined,
      ];
    }
    case "multi-select":
      return [
        { type: "multi-select", selectedOptionIds: question.correctOptionIds },
        { type: "multi-select", selectedOptionIds: question.correctOptionIds.slice(1) },
        undefined,
      ];
    case "true-false":
      return [
        { type: "true-false", selectedBoolean: question.correctAnswer },
        { type: "true-false", selectedBoolean: !question.correctAnswer },
        undefined,
      ];
    case "short-answer":
      return [
        { type: "short-answer", text: question.acceptedAnswers[0] ?? "" },
        { type: "short-answer", text: "definitely wrong" },
        undefined,
      ];
    case "long-answer":
      return [
        {
          type: "long-answer",
          text: (question.keywords ?? []).map((keyword) => keyword.term).join(" ") || "an answer",
        },
        { type: "long-answer", text: "short" },
        undefined,
      ];
    case "ordering": {
      const order = resolveCorrectOrder(question);
      return [
        { type: "ordering", order },
        { type: "ordering", order: [...order].reverse() },
        undefined,
      ];
    }
    case "matching": {
      const matches = Object.fromEntries(question.pairs.map((pair) => [pair.id, pair.right]));
      const swapped = Object.fromEntries(
        question.pairs.map((pair, index) => [
          pair.id,
          question.pairs[(index + 1) % question.pairs.length]?.right ?? "",
        ]),
      );
      return [{ type: "matching", matches }, { type: "matching", matches: swapped }, undefined];
    }
    case "cloze":
      return [
        {
          type: "cloze",
          responses: Object.fromEntries(
            question.blanks.map((blank) => [blank.id, blank.acceptedAnswers[0] ?? ""]),
          ),
        },
        {
          type: "cloze",
          responses: Object.fromEntries(question.blanks.map((blank) => [blank.id, "nope"])),
        },
        undefined,
      ];
  }
}

const KEY_FIELDS = [
  "explanation",
  "correctOptionId",
  "correctOptionIds",
  "correctAnswer",
  "acceptedAnswers",
  "regexPattern",
  "sampleAnswer",
  "rubric",
  "keywords",
  "correctOrder",
  "right",
  "distractors",
];

function keysDeep(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(keysDeep);
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => [key, ...keysDeep(child)]);
  }
  return [];
}

describe("public data and answer key", () => {
  it("covers every question type in the showcase quiz", () => {
    expect(new Set(quiz.questions.map((question) => question.type)).size).toBe(9);
  });

  it("joins back into a quiz that grades every answer the same", () => {
    const { quiz: publicQuiz, key } = splitCompiledQuiz(quiz);
    const joined = joinCompiledQuiz(JSON.parse(JSON.stringify(publicQuiz)), key);
    for (const original of quiz.questions) {
      const copy = joined.questions.find((question) => question.id === original.id);
      expect(copy, original.id).toBeDefined();
      for (const answer of sampleAnswers(original)) {
        expect(gradeQuestion(copy!, answer), `${original.id} ${JSON.stringify(answer)}`).toEqual(
          gradeQuestion(original, answer),
        );
      }
    }
    // The correct answers really are correct, so the comparison means something.
    for (const original of quiz.questions.filter((question) => question.type !== "long-answer")) {
      expect(gradeQuestion(original, sampleAnswers(original)[0]).status, original.id).toBe(
        "correct",
      );
    }
  });

  it("keeps every answer-key field out of the public part", () => {
    const { quiz: publicQuiz } = splitCompiledQuiz(quiz);
    const fields = new Set(keysDeep(publicQuiz.questions));
    for (const field of KEY_FIELDS) {
      expect(fields.has(field), field).toBe(false);
    }
    const text = JSON.stringify(publicQuiz);
    for (const question of quiz.questions) {
      const secrets = [
        question.explanation,
        question.type === "long-answer" ? question.sampleAnswer : undefined,
        question.type === "short-answer" ? question.acceptedAnswers.join("|") : undefined,
      ];
      for (const secret of secrets) {
        if (secret !== undefined && secret.length > 8) {
          expect(text.includes(secret), `${question.id}: ${secret.slice(0, 40)}`).toBe(false);
        }
      }
    }
  });

  it("never lists ordering items in their solution order", () => {
    const { quiz: publicQuiz } = splitCompiledQuiz(quiz);
    for (const question of publicQuiz.questions) {
      if (question.type === "ordering") {
        const original = quiz.questions.find((candidate) => candidate.id === question.id);
        if (original?.type === "ordering") {
          expect(question.items.map((item) => item.id)).not.toEqual(resolveCorrectOrder(original));
        }
      }
    }
  });

  it("rejects a key from another quiz or with a missing question", () => {
    const { quiz: publicQuiz, key } = splitCompiledQuiz(quiz);
    expect(() => joinCompiledQuiz(publicQuiz, { ...key, quizSlug: "other" })).toThrow(/belongs/);
    const first = publicQuiz.questions[0]?.id ?? "";
    const { [first]: _dropped, ...rest } = key.questions;
    expect(() => joinCompiledQuiz(publicQuiz, { ...key, questions: rest })).toThrow(first);
  });
});
