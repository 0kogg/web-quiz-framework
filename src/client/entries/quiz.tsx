import { render } from "preact";
import type { CompiledQuiz } from "../../schema";
import { QuizApp } from "../components/QuizApp";
import { SharedResultView } from "../components/SharedResultView";
import { createMessages, MessagesProvider } from "../i18n";
import { bootstrapPage, readEmbeddedJson } from "./bootstrap";
import { sharedResultFromHash } from "../share";
import "../styles/index.css";

const root = document.getElementById("wqf-root");
const quiz = readEmbeddedJson<CompiledQuiz>("wqf-quiz-data");
const ui = bootstrapPage();
const shared = sharedResultFromHash(location.hash);
if (root !== null && quiz !== undefined) {
  render(
    <MessagesProvider messages={createMessages(ui?.messages)}>
      {shared !== undefined && shared.quiz === quiz.slug ? (
        <SharedResultView quiz={quiz} result={shared} />
      ) : (
        <QuizApp quiz={quiz} />
      )}
    </MessagesProvider>,
    root,
  );
}
