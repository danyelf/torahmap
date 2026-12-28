import { append } from '@torahmap/kit/text/append.ts';

/** An element of class `className` holding `children`. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  append(element, ...children);
  return element;
}
