import type { TargetedKeyboardEvent } from "preact";

/** Selector for the first control to focus when a question is shown. */
export const FIRST_CONTROL =
  "[data-wqf-nav]:not([disabled]), .wqf-text-input:not([disabled]), .wqf-textarea, .wqf-select:not([disabled]), .wqf-ordering__button:not([disabled])";

/**
 * Keyboard model for a question card: Ctrl/Cmd+Enter goes to the next
 * question, Shift+Enter to the previous one, Enter selects a focused option,
 * and Up/Down arrows move focus within a group of controls.
 */
export function handleQuestionKeyDown(
  event: TargetedKeyboardEvent<HTMLElement>,
  index: number,
  questionCount: number,
  navigate: (index: number) => void,
): void {
  if (event.defaultPrevented) {
    return;
  }
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    if (index < questionCount - 1) {
      navigate(index + 1);
    }
    return;
  }
  if (event.key === "Enter" && event.shiftKey) {
    event.preventDefault();
    if (index > 0) {
      navigate(index - 1);
    }
    return;
  }

  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !event.altKey) {
    const group = target.dataset["wqfNav"];
    if (group === undefined) {
      return;
    }
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(`[data-wqf-nav="${group}"]`),
    ].filter((element) => !element.hasAttribute("disabled"));
    const currentIndex = items.indexOf(target);
    if (currentIndex < 0) {
      return;
    }
    const next = items[event.key === "ArrowDown" ? currentIndex + 1 : currentIndex - 1];
    if (next !== undefined) {
      event.preventDefault();
      next.focus();
    }
    return;
  }

  if (
    event.key === "Enter" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    target instanceof HTMLInputElement &&
    (target.type === "radio" || target.type === "checkbox")
  ) {
    event.preventDefault();
    // Enter mirrors a click: selects a radio, toggles a checkbox. Grading is
    // always an explicit action on the Check answer button.
    target.click();
  }
}
