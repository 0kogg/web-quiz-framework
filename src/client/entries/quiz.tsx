import { render } from "preact";
import type { AnswerKey, CompiledQuiz, PublicQuiz } from "../../schema";
import { joinCompiledQuiz } from "../../engine";
import { QuizApp } from "../components/QuizApp";
import { SharedResultView } from "../components/SharedResultView";
import { createMessages, MessagesProvider } from "../i18n";
import { dispatchQuizEvent } from "../events";
import { bootstrapPage, readEmbeddedJson } from "./bootstrap";
import { sharedResultFromHash } from "../share";
import "../styles/index.css";

/** The embedded public quiz joined with its answer key (static mode). */
function readQuiz(): CompiledQuiz | undefined {
  const data = readEmbeddedJson<PublicQuiz>("wqf-quiz-data");
  const key = readEmbeddedJson<AnswerKey>("wqf-quiz-key");
  if (data === undefined || key === undefined) {
    return undefined;
  }
  try {
    return joinCompiledQuiz(data, key);
  } catch {
    return undefined;
  }
}

const root = document.getElementById("wqf-root");
const quiz = readQuiz();
const ui = bootstrapPage();
const shared = sharedResultFromHash(location.hash);
if (root !== null && quiz !== undefined) {
  render(
    <MessagesProvider messages={createMessages(ui?.messages)}>
      {shared !== undefined && shared.quiz === quiz.slug ? (
        <SharedResultView quiz={quiz} result={shared} />
      ) : (
        <QuizApp quiz={quiz} onEvent={dispatchQuizEvent} />
      )}
    </MessagesProvider>,
    root,
  );
}
