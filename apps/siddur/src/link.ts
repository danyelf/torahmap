// The page's link: the service, and the place in it, as a number in its file.

const SERVICES = ['shabbat-morning'] as const;
type Service = (typeof SERVICES)[number];

export interface LinkState {
  service: Service;
  at: number;
}

export function readLink(search: string): LinkState {
  const params = new URLSearchParams(search);
  const at = params.get('at') ?? '';
  return {
    service: SERVICES.find((name) => name === params.get('service')) ?? SERVICES[0],
    at: /^\d+$/.test(at) ? Number(at) : 0,
  };
}

/** `search` with this state in place of its own; the first service and the start go unsaid. */
export function writeLink({ service, at }: LinkState, search: string): string {
  const params = new URLSearchParams(search);
  if (service === SERVICES[0]) params.delete('service');
  else params.set('service', service);
  if (at === 0) params.delete('at');
  else params.set('at', String(at));
  const query = params.toString();
  return query && `?${query}`;
}
