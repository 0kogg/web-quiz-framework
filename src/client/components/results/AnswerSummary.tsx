import type { JSX } from "preact";
import { resolveCorrectOrder, type Answer } from "../../../engine";
import type { CompiledQuestion } from "../../../schema";
import { useTranslate, type Translate } from "../../i18n";
import { RichContent } from "../RichContent";

/** Rich HTML values as a list; a single unordered value renders without a list. */
function RichList({
  items,
  ordered = false,
}: {
  items: (string | undefined)[];
  ordered?: boolean;
}): JSX.Element {
  const t = useTranslate();
  const values = items.filter((item): item is string => item !== undefined);
  if (values.length === 0) {
    return <p class="wqf-muted">{t("results.notProvided")}</p>;
  }
  if (values.length === 1 && !ordered) {
    return <RichContent html={values[0] ?? ""} />;
  }
  const entries = values.map((value, index) => (
    <li key={index}>
      <RichContent html={value} class="wqf-inline" />
    </li>
  ));
  return ordered ? <ol>{entries}</ol> : <ul>{entries}</ul>;
}

function describeAssessment(
  assessment: NonNullable<Extract<Answer, { type: "long-answer" }>["selfAssessment"]>,
  t: Translate,
): string {
  if (assessment.kind === "rubric") {
    return t("results.criteriaChecked", { count: assessment.checkedCriterionIds.length });
  }
  return t(
    assessment.rating === "met"
      ? "question.rating.met"
      : assessment.rating === "partially-met"
        ? "question.rating.partially-met"
        : "question.rating.not-met",
  );
}

/** What the learner answered, in readable form. */
export function AnswerSummary({
  question,
  answer,
}: {
  question: CompiledQuestion;
  answer: Answer | undefined;
}): JSX.Element {
  const t = useTranslate();
  const noAnswer = <p class="wqf-muted">{t("results.noAnswer")}</p>;
  if (answer === undefined) {
    return noAnswer;
  }
  switch (question.type) {
    case "single-choice": {
      if (answer.type !== "single-choice" || answer.selectedOptionId === null) {
        return noAnswer;
      }
      const option = question.options.find((entry) => entry.id === answer.selectedOptionId);
      return option === undefined ? (
        <p>{answer.selectedOptionId}</p>
      ) : (
        <RichContent html={option.text} />
      );
    }
    case "multi-select": {
      if (answer.type !== "multi-select" || answer.selectedOptionIds.length === 0) {
        return noAnswer;
      }
      return (
        <RichList
          items={answer.selectedOptionIds.map(
            (id) => question.options.find((option) => option.id === id)?.text ?? id,
          )}
        />
      );
    }
    case "true-false":
      if (answer.type !== "true-false" || answer.selectedBoolean === null) {
        return noAnswer;
      }
      return <p>{question.labels[answer.selectedBoolean ? "true" : "false"]}</p>;
    case "short-answer":
      return (
        <p>
          {answer.type === "short-answer" && answer.text.trim() !== ""
            ? answer.text
            : t("results.noAnswer")}
        </p>
      );
    case "long-answer": {
      if (answer.type !== "long-answer" || answer.text.trim() === "") {
        return noAnswer;
      }
      return (
        <>
          <p class="wqf-response__text">{answer.text}</p>
          {answer.selfAssessment !== undefined && (
            <p class="wqf-muted">
              {t("results.selfAssessment", {
                value: describeAssessment(answer.selfAssessment, t),
              })}
            </p>
          )}
        </>
      );
    }
    case "ordering": {
      if (answer.type !== "ordering" || answer.order.length === 0) {
        return noAnswer;
      }
      return (
        <ol>
          {answer.order.map((id) => {
            const item = question.items.find((entry) => entry.id === id);
            return (
              <li key={id}>
                {item === undefined ? id : <RichContent html={item.text} class="wqf-inline" />}
              </li>
            );
          })}
        </ol>
      );
    }
    case "matching": {
      if (answer.type !== "matching" || Object.keys(answer.matches).length === 0) {
        return noAnswer;
      }
      return (
        <ul>
          {question.pairs.map((pair) => {
            const chosen = answer.type === "matching" ? answer.matches[pair.id] : undefined;
            return (
              <li key={pair.id}>
                <RichContent html={pair.left} class="wqf-inline" /> →{" "}
                {chosen === undefined ? (
                  <span class="wqf-muted">{t("results.notMatched")}</span>
                ) : (
                  <RichContent html={chosen} class="wqf-inline" />
                )}
              </li>
            );
          })}
        </ul>
      );
    }
    case "terminal-output": {
      if (answer.type !== "terminal-output" || answer.selectedOptionId === null) {
        return noAnswer;
      }
      const option = question.options.find((entry) => entry.id === answer.selectedOptionId);
      return option === undefined ? (
        <p>{answer.selectedOptionId}</p>
      ) : (
        <RichContent html={option.text} />
      );
    }
    case "cloze": {
      const responses = answer.type === "cloze" ? answer.responses : {};
      return (
        <ul>
          {question.blanks.map((blank) => (
            <li key={blank.id}>
              <strong>{blank.id}</strong>:{" "}
              {responses[blank.id]?.trim() ? responses[blank.id] : t("results.noAnswer")}
            </li>
          ))}
        </ul>
      );
    }
  }
}

/** The answer key, in readable form (ordering as a numbered list, matching as pairs). */
export function CorrectAnswerSummary({ question }: { question: CompiledQuestion }): JSX.Element {
  const t = useTranslate();
  switch (question.type) {
    case "single-choice":
      return (
        <RichList
          items={[question.options.find((option) => option.id === question.correctOptionId)?.text]}
        />
      );
    case "multi-select":
      return (
        <RichList
          items={question.correctOptionIds.map(
            (id) => question.options.find((option) => option.id === id)?.text,
          )}
        />
      );
    case "true-false":
      return <p>{question.labels[question.correctAnswer ? "true" : "false"]}</p>;
    case "short-answer":
      return (
        <>
          <RichList items={question.acceptedAnswers} />
          {question.regexPattern !== undefined && (
            <p>
              {t("question.regexPrefix")} <code>{question.regexPattern}</code>
              {question.caseSensitive ? "" : ` ${t("question.regexCaseInsensitive")}`}
            </p>
          )}
        </>
      );
    case "long-answer":
      return <RichList items={[question.sampleAnswer]} />;
    case "ordering": {
      const items = new Map(question.items.map((item) => [item.id, item.text]));
      return <RichList ordered items={resolveCorrectOrder(question).map((id) => items.get(id))} />;
    }
    case "matching":
      return (
        <ul>
          {question.pairs.map((pair) => (
            <li key={pair.id}>
              <RichContent html={pair.left} class="wqf-inline" /> →{" "}
              <RichContent html={pair.right} class="wqf-inline" />
            </li>
          ))}
        </ul>
      );
    case "terminal-output":
      return (
        <RichList
          items={[question.options.find((option) => option.id === question.correctOptionId)?.text]}
        />
      );
    case "cloze":
      return (
        <ul>
          {question.blanks.map((blank) => (
            <li key={blank.id}>
              <strong>{blank.id}</strong>: {blank.acceptedAnswers.join(", ")}
            </li>
          ))}
        </ul>
      );
  }
}
