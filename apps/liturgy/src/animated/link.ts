// A link to the siddur's page: the animated service, and the place in it, as a number in its file.

import { ANIMATIONS, type AnimationSlug } from './animations.ts';

export interface LinkState {
  service: AnimationSlug;
  at: number;
}

export function readLink(search: string): LinkState {
  const params = new URLSearchParams(search);
  const at = params.get('at') ?? '';
  return {
    service: (ANIMATIONS.find(({ slug }) => slug === params.get('service')) ?? ANIMATIONS[0]).slug,
    at: /^\d+$/.test(at) ? Number(at) : 0,
  };
}

/** `search` with this state in place of its own; the first service and the start go unsaid. */
export function writeLink({ service, at }: LinkState, search: string): string {
  const params = new URLSearchParams(search);
  if (service === ANIMATIONS[0].slug) params.delete('service');
  else params.set('service', service);
  if (at === 0) params.delete('at');
  else params.set('at', String(at));
  const query = params.toString();
  return query && `?${query}`;
}
