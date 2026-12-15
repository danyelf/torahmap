// The control classes every panel shares, and its icons.
import './styles/controls.css';

/** The control classes every panel shares (styles/controls.css). */
export const CONTROL = {
  button: 'control-button',
  quiet: 'control-button quiet',
  segments: 'control-segments',
  segment: 'control-segment',
  icon: 'control-icon',
  select: 'control-select',
  input: 'control-input',
} as const;

/** A 16-pixel icon from one SVG path, hidden from screen readers. */
export const icon = (path: string): string =>
  `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${path}"/></svg>`;
