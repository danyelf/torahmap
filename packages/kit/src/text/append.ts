/**
 * Adds `children` at the end of `parent`, strings as text nodes: something on an iPhone wraps the
 * page's own `append`, and throws at a string.
 */
export function append(parent: ParentNode, ...children: (Node | string)[]): void {
  parent.append(
    ...children.map((child) =>
      typeof child === 'string' ? document.createTextNode(child) : child,
    ),
  );
}
