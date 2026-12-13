import type { JSX, TargetedPointerEvent } from "preact";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { resolveCorrectOrder, shuffleOrderingItems } from "../../../engine";
import type { Answer } from "../../../engine";
import type { CompiledOrderingQuestion } from "../../../schema";
import { useTranslate } from "../../i18n";
import {
  cancelAnimations,
  FAST_SPRING_DAMPING,
  FAST_SPRING_STIFFNESS,
  springTranslateY,
} from "../../spring";
import { Icon } from "../Icon";
import { htmlToText, RichContent } from "../RichContent";
import { QuestionFrame } from "./Frame";
import type { QuestionComponentProps } from "./types";

/** The order a learner first sees (deterministic per quiz seed and question). */
export function initialOrdering(question: CompiledOrderingQuestion, seed: string): Answer {
  return {
    type: "ordering",
    order: shuffleOrderingItems(
      question.items,
      resolveCorrectOrder(question),
      `${seed}:${question.id}`,
    ).map((item) => item.id),
  };
}

/** Keyboard-operable ordering list with move buttons plus 1:1 pointer drag-and-drop. */
export function Ordering({
  question,
  answer,
  onChange,
  result,
  disabled,
  showCorrectAnswer,
  seed,
}: QuestionComponentProps<CompiledOrderingQuestion>): JSX.Element {
  const t = useTranslate();
  const [announcement, setAnnouncement] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const previousRects = useRef<Map<string, DOMRect> | null>(null);
  const droppedVelocityRef = useRef<{ id: string; velocity: number } | null>(null);
  const dragStateRef = useRef<{
    index: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    dy: number;
    mids: number[];
    el: HTMLElement | null;
  } | null>(null);
  const order = answer?.type === "ordering" ? answer.order : [];

  const presented = useMemo(() => {
    const byId = new Map(question.items.map((item) => [item.id, item]));
    if (order.length > 0) {
      const ordered = order
        .map((id) => byId.get(id))
        .filter((item): item is NonNullable<typeof item> => item !== undefined);
      const remaining = question.items.filter((item) => !order.includes(item.id));
      return [...ordered, ...remaining];
    }
    return shuffleOrderingItems(
      question.items,
      resolveCorrectOrder(question),
      `${seed}:${question.id}`,
    );
  }, [question, order, seed]);

  const commitOrder = (
    next: typeof presented,
    message: string,
    dropped: { id: string; velocity: number } | null = null,
  ): void => {
    const list = listRef.current;
    if (list !== null) {
      previousRects.current = new Map(
        [...list.children].map((child) => [
          (child as HTMLElement).dataset["id"] ?? "",
          child.getBoundingClientRect(),
        ]),
      );
    }
    droppedVelocityRef.current = dropped;
    onChange({ type: "ordering", order: next.map((item) => item.id) });
    setAnnouncement(message);
  };

  const move = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    const current = presented[index];
    const other = presented[target];
    if (current === undefined || other === undefined) {
      return;
    }
    const next = [...presented];
    next[index] = other;
    next[target] = current;
    commitOrder(
      next,
      t("question.moved", {
        item: htmlToText(current.text),
        position: target + 1,
        total: next.length,
      }),
    );
  };

  const clearDraggedTransform = (): { el: HTMLElement | null; dy: number; velocity: number } => {
    setDragIndex(null);
    setDropIndex(null);
    const state = dragStateRef.current;
    dragStateRef.current = null;
    if (state === null) return { el: null, dy: 0, velocity: 0 };
    if (state.el !== null) {
      state.el.style.transform = "";
      state.el.style.zIndex = "";
    }
    return { el: state.el, dy: state.dy, velocity: state.velocity };
  };

  const handlePointerDown = (event: TargetedPointerEvent<HTMLSpanElement>, index: number): void => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    const list = listRef.current;
    const itemEl = event.currentTarget.closest("li") as HTMLElement | null;
    if (itemEl !== null) {
      cancelAnimations(itemEl);
      itemEl.style.zIndex = "2";
    }
    dragStateRef.current = {
      index,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocity: 0,
      dy: 0,
      mids:
        list === null
          ? []
          : [...list.children].map((child) => {
              const r = child.getBoundingClientRect();
              return (r.top + r.bottom) / 2;
            }),
      el: itemEl,
    };
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore synthetic pointer ids in automated tests.
    }
    setDragIndex(index);
    setDropIndex(index);
  };

  const handlePointerMove = (event: TargetedPointerEvent<HTMLSpanElement>): void => {
    const state = dragStateRef.current;
    if (dragIndex === null || state === null) return;
    const now = performance.now();
    const dy = event.clientY - state.startY;
    state.velocity = ((event.clientY - state.lastY) / Math.max(1, now - state.lastTime)) * 1000;
    state.lastY = event.clientY;
    state.lastTime = now;
    state.dy = dy;
    if (state.el !== null) {
      state.el.style.transform = `translateY(${Math.round(dy * 10) / 10}px)`;
    }

    let target = dragIndex;
    let best = 1e9;
    state.mids.forEach((mid, i) => {
      const d = Math.abs(event.clientY - mid);
      if (d < best) {
        best = d;
        target = i;
      }
    });
    if (target !== dropIndex) setDropIndex(target);
  };

  const resetDrag = (): void => {
    const { el, dy, velocity } = clearDraggedTransform();
    if (el !== null && dy !== 0) {
      springTranslateY(el, dy, 0, velocity, FAST_SPRING_STIFFNESS, FAST_SPRING_DAMPING);
    }
  };

  const handlePointerUp = (): void => {
    const from = dragIndex;
    const to = dropIndex;
    if (from === null || to === null || from === to) {
      resetDrag();
      return;
    }
    const next = [...presented];
    const [moved] = next.splice(from, 1);
    if (moved === undefined) {
      resetDrag();
      return;
    }
    next.splice(to, 0, moved);
    const { velocity } = clearDraggedTransform();
    commitOrder(
      next,
      t("question.moved", { item: htmlToText(moved.text), position: to + 1, total: next.length }),
      { id: moved.id, velocity },
    );
  };

  // M3 spring FLIP animation: items settle from their previous visual position cleanly.
  useLayoutEffect(() => {
    const previous = previousRects.current;
    const dropped = droppedVelocityRef.current;
    previousRects.current = null;
    droppedVelocityRef.current = null;
    const list = listRef.current;
    if (previous === null || list === null) {
      return;
    }
    for (const child of [...list.children]) {
      const element = child as HTMLElement;
      const id = element.dataset["id"];
      const before = id === undefined ? undefined : previous.get(id);
      if (before === undefined) {
        continue;
      }
      const after = element.getBoundingClientRect();
      const delta = before.top - after.top;
      if (Math.abs(delta) < 0.5) {
        continue;
      }
      const velocity = dropped !== null && dropped.id === id ? dropped.velocity : 0;
      springTranslateY(element, delta, 0, velocity, FAST_SPRING_STIFFNESS, FAST_SPRING_DAMPING);
    }
  });

  const liveId = `wqf-${question.id}-ordering-live`;
  const correctPositions = result?.details?.correctPositions ?? [];
  const graded = showCorrectAnswer && result !== undefined;
  const solution = useMemo(() => resolveCorrectOrder(question), [question]);
  const editable = disabled !== true;

  return (
    <QuestionFrame question={question} disabled={disabled}>
      {editable && <p class="wqf-question__instruction">{t("question.orderingInstruction")}</p>}
      <ol ref={listRef} class="wqf-ordering" aria-describedby={liveId}>
        {presented.map((item, index) => {
          const isCorrectPosition = graded && correctPositions.includes(index);
          const isWrongPosition = graded && !correctPositions.includes(index);
          const classes = [
            "wqf-ordering__item",
            isCorrectPosition ? "wqf-ordering__item--correct" : "",
            isWrongPosition ? "wqf-ordering__item--incorrect" : "",
            dragIndex === index ? "wqf-ordering__item--dragging" : "",
            dropIndex === index && dragIndex !== index ? "wqf-ordering__item--drop-target" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li
              key={item.id}
              data-id={item.id}
              data-wqf-nav="ordering"
              tabIndex={disabled ? -1 : 0}
              class={classes}
              data-wqf-status={
                isCorrectPosition ? "correct" : isWrongPosition ? "incorrect" : undefined
              }
              onKeyDown={(event) => {
                if (!editable || !event.altKey) {
                  return;
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  move(index, -1);
                } else if (event.key === "ArrowDown") {
                  event.preventDefault();
                  move(index, 1);
                }
              }}
            >
              {editable && (
                <span
                  class="wqf-ordering__handle"
                  aria-hidden="true"
                  title={t("question.dragHandle")}
                  onPointerDown={(event) => handlePointerDown(event, index)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={resetDrag}
                >
                  <Icon name="grip" />
                </span>
              )}
              <span class="wqf-ordering__position" aria-hidden="true">
                {index + 1}
              </span>
              <span class="wqf-ordering__body">
                <RichContent html={item.text} class="wqf-ordering__text" />
                {isCorrectPosition && (
                  <span class="wqf-status-label" data-wqf-status="correct">
                    <Icon name="check" />
                    {t("question.correctPosition")}
                  </span>
                )}
                {isWrongPosition && (
                  <span class="wqf-status-label" data-wqf-status="incorrect">
                    <Icon name="close" />
                    {t("question.shouldBe", { position: solution.indexOf(item.id) + 1 })}
                  </span>
                )}
              </span>
              {editable && (
                <span class="wqf-ordering__controls">
                  <button
                    type="button"
                    class="wqf-ordering__button"
                    disabled={index === 0}
                    aria-label={t("question.moveUp", {
                      item: htmlToText(item.text),
                      position: index,
                    })}
                    onClick={() => {
                      move(index, -1);
                    }}
                  >
                    <Icon name="arrow-up" />
                  </button>
                  <button
                    type="button"
                    class="wqf-ordering__button"
                    disabled={index === presented.length - 1}
                    aria-label={t("question.moveDown", {
                      item: htmlToText(item.text),
                      position: index + 2,
                    })}
                    onClick={() => {
                      move(index, 1);
                    }}
                  >
                    <Icon name="arrow-down" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p id={liveId} class="wqf-visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </QuestionFrame>
  );
}
