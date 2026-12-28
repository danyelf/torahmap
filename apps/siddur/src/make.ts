/** An element of class `className` holding `children`. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  // As nodes: something on an iPhone wraps `append`, and throws at a string.
  element.append(
    ...children.map((child) =>
      typeof child === 'string' ? document.createTextNode(child) : child,
    ),
  );
  return element;
}
