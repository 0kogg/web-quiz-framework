import type { ComponentType, JSX } from "preact";
import type { Answer } from "../../../engine";
import type { CompiledQuestion, QuestionType } from "../../../schema";
import { LongAnswer } from "./LongAnswer";
import { Matching } from "./Matching";
import { MultiSelect } from "./MultiSelect";
import { initialOrdering, Ordering } from "./Ordering";
import { ShortAnswer } from "./ShortAnswer";
import { SingleChoice } from "./SingleChoice";
import { TerminalOutput } from "./TerminalOutput";
import { TrueFalse } from "./TrueFalse";
import { Cloze } from "./Cloze";
import type { QuestionComponentProps } from "./types";

export type { QuestionComponentProps } from "./types";

type QuestionOf<T extends QuestionType> = Extract<CompiledQuestion, { type: T }>;

/**
 * The component for every question type. Adding a type means adding an entry
 * here; the mapped type makes a missing entry a compile error.
 */
export const QUESTION_COMPONENTS: {
  readonly [T in QuestionType]: ComponentType<QuestionComponentProps<QuestionOf<T>>>;
} = {
  "single-choice": SingleChoice,
  "multi-select": MultiSelect,
  "true-false": TrueFalse,
  "short-answer": ShortAnswer,
  "long-answer": LongAnswer,
  ordering: Ordering,
  matching: Matching,
  "terminal-output": TerminalOutput,
  cloze: Cloze,
};

/** Renders the component matching a compiled question's type. */
export function QuestionView(props: QuestionComponentProps<CompiledQuestion>): JSX.Element {
  const Component = QUESTION_COMPONENTS[props.question.type] as ComponentType<
    QuestionComponentProps<CompiledQuestion>
  >;
  return <Component {...props} />;
}

/**
 * The answer a question already shows before the learner touches it, if any:
 * an ordering question can be checked in its presented order.
 */
export function initialAnswer(question: CompiledQuestion, seed: string): Answer | undefined {
  return question.type === "ordering" ? initialOrdering(question, seed) : undefined;
}
