import type { QuestionType } from "../../schema";
import type { Answer, LongAnswerSelfAssessment } from "./common";

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isStringRecord(value: unknown): boolean {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");
}

function isSelectedOption(value: Fields): boolean {
  return value["selectedOptionId"] === null || typeof value["selectedOptionId"] === "string";
}

function isSelfAssessment(value: unknown): value is LongAnswerSelfAssessment {
  if (!isRecord(value)) {
    return false;
  }
  if (value["kind"] === "rubric") {
    return isStringArray(value["checkedCriterionIds"]);
  }
  if (value["kind"] === "rating") {
    return (
      value["rating"] === "met" ||
      value["rating"] === "partially-met" ||
      value["rating"] === "not-met"
    );
  }
  return false;
}

/**
 * Shape check for each answer type, used on anything that did not come from
 * this code (saved progress, and in v2 a grading request). Adding a type means
 * adding an entry; the mapped type makes a missing entry a compile error.
 */
export const ANSWER_VALIDATORS: { readonly [T in QuestionType]: (value: Fields) => boolean } = {
  "single-choice": isSelectedOption,
  "multi-select": (value) => isStringArray(value["selectedOptionIds"]),
  "true-false": (value) =>
    value["selectedBoolean"] === null || typeof value["selectedBoolean"] === "boolean",
  "short-answer": (value) => typeof value["text"] === "string",
  "long-answer": (value) =>
    typeof value["text"] === "string" &&
    (value["selfAssessment"] === undefined || isSelfAssessment(value["selfAssessment"])),
  ordering: (value) => isStringArray(value["order"]),
  matching: (value) => isStringRecord(value["matches"]),
  "terminal-output": isSelectedOption,
  cloze: (value) => isStringRecord(value["responses"]),
};

/** Whether an untrusted value is a well-formed answer of a known type. */
export function isAnswer(value: unknown): value is Answer {
  if (!isRecord(value) || typeof value["type"] !== "string") {
    return false;
  }
  const type = value["type"];
  if (!Object.hasOwn(ANSWER_VALIDATORS, type)) {
    return false; // Also rejects inherited names such as "constructor".
  }
  const validate = ANSWER_VALIDATORS[type as QuestionType];
  return validate(value);
}

/** Whether a draft contains a response, even if it earns no credit. */
export function hasResponse(answer: Answer | undefined): boolean {
  switch (answer?.type) {
    case "single-choice":
    case "terminal-output":
      return answer.selectedOptionId !== null;
    case "true-false":
      return answer.selectedBoolean !== null;
    case "multi-select":
      return answer.selectedOptionIds.length > 0;
    case "short-answer":
    case "long-answer":
      return answer.text.trim() !== "";
    case "ordering":
      return answer.order.length > 0;
    case "matching":
      return Object.keys(answer.matches).length > 0;
    case "cloze":
      return Object.values(answer.responses).some((value) => value.trim() !== "");
    default:
      return false;
  }
}
