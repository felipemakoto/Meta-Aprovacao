"use client";

import { Children, isValidElement, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./choice-menu.module.css";

type OptionProps = { children?: ReactNode; value?: string | number; disabled?: boolean };
type ChoiceMenuProps = {
  children: ReactNode;
  value: string | number;
  onValueChange: (value: string) => void;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
};

export function ChoiceMenu({ children, value, onValueChange, className, id, disabled, "aria-label": label }: ChoiceMenuProps) {
  const uniqueId = useId();
  const listId = `${uniqueId}-options`;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const search = useRef({ text: "", time: 0 });
  const options = Children.toArray(children).flatMap(child => {
    if (!isValidElement<OptionProps>(child) || child.type !== "option") return [];
    const { value, children, disabled } = child.props;
    const text = Children.toArray(children).join("");
    return [{ value: String(value ?? text), text, disabled }];
  });
  const enabled = options.flatMap((option, index) => option.disabled ? [] : [index]);
  const selected = options.findIndex(option => option.value === String(value));
  const isDisabled = disabled || !enabled.length;
  const open = active !== null && !isDisabled;

  useLayoutEffect(() => {
    const button = trigger.current;
    const popup = list.current;
    if (!open || !button || !popup) return;

    function position(event?: Event) {
      if (!button || !popup) return;
      if (event?.target === popup) return;
      const rect = button.getBoundingClientRect();
      const viewport = document.documentElement;
      if (rect.bottom < 0 || rect.top > viewport.clientHeight) {
        setActive(null);
        return;
      }
      const gap = 6;
      const edge = 8;
      const below = viewport.clientHeight - rect.bottom - gap - edge;
      const above = rect.top - gap - edge;
      const width = Math.min(Math.max(rect.width, 176), viewport.clientWidth - edge * 2);
      popup.style.width = `${width}px`;
      const desiredHeight = Math.min(popup.scrollHeight + 2, 280);
      const placeAbove = below < desiredHeight && above > below;
      popup.style.left = `${Math.min(Math.max(rect.left, edge), viewport.clientWidth - width - edge)}px`;
      popup.style.maxHeight = `${Math.min(280, Math.max(0, placeAbove ? above : below))}px`;
      popup.style.top = placeAbove ? "auto" : `${rect.bottom + gap}px`;
      popup.style.bottom = placeAbove ? `${viewport.clientHeight - rect.top + gap}px` : "auto";
    }

    function closeOutside(event: PointerEvent) {
      if (!button?.contains(event.target as Node) && !popup?.contains(event.target as Node)) setActive(null);
    }

    popup.showPopover?.();
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, { capture: true, passive: true });
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      popup.hidePopover?.();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || active === null) return;
    const popup = list.current;
    const option = popup?.children[active] as HTMLElement | undefined;
    if (!popup || !option) return;
    if (option.offsetTop < popup.scrollTop) popup.scrollTop = option.offsetTop;
    const bottom = option.offsetTop + option.offsetHeight;
    if (bottom > popup.scrollTop + popup.clientHeight) popup.scrollTop = bottom - popup.clientHeight;
  }, [open, active]);

  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    setActive(null);
    if (option.value !== String(value)) onValueChange(option.value);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setActive(null);
    } else if (key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
      event.preventDefault();
      const start = enabled.indexOf(active ?? selected);
      const last = enabled.length - 1;
      if (key === "Home" || key === "End") setActive(enabled[key === "Home" ? 0 : last]);
      else if (!open && start >= 0) setActive(enabled[start]);
      else setActive(enabled[Math.max(0, Math.min(last, start + (key === "ArrowDown" ? 1 : -1)))]);
    } else if (open && active !== null && (key === "Enter" || key === " ")) {
      event.preventDefault();
      choose(active);
    } else if (key.length === 1 && key !== " " && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      const letter = key.toLocaleLowerCase("pt-BR");
      const prefix = now - search.current.time < 600 ? search.current.text + letter : letter;
      search.current = { text: prefix, time: now };
      const match = enabled.find(index => options[index].text.toLocaleLowerCase("pt-BR").startsWith(prefix));
      if (match !== undefined) {
        event.preventDefault();
        setActive(match);
      }
    }
  }

  return <>
    <button
      ref={trigger}
      id={id ?? uniqueId}
      type="button"
      role="combobox"
      aria-label={label}
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active !== null ? `${listId}-${active}` : undefined}
      className={[styles.trigger, className].filter(Boolean).join(" ")}
      disabled={isDisabled}
      onClick={() => setActive(open ? null : enabled.includes(selected) ? selected : enabled[0])}
      onBlur={() => setActive(null)}
      onKeyDown={handleKey}
    >
      <span>{options[selected]?.text ?? "Selecione"}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    {open && <span ref={list} id={listId} className={styles.list} role="listbox" aria-label={label ?? "Opções"} popover="manual">
      {options.map((option, index) => (
        <span
          key={`${option.value}-${index}`}
          id={`${listId}-${index}`}
          className={styles.option}
          role="option"
          aria-selected={index === selected}
          aria-disabled={option.disabled || undefined}
          data-active={index === active}
          onMouseDown={event => event.preventDefault()}
          onClick={event => { event.preventDefault(); choose(index); }}
        >
          <span>{option.text}</span>
          {index === selected && <Check size={17} aria-hidden="true" />}
        </span>
      ))}
    </span>}
  </>;
}
