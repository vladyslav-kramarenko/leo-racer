export type GraphicsMode = 'high' | 'noshadows' | 'low';

/** Conservative Android compatibility profile, with explicit diagnostic URL overrides. */
export function selectGraphicsMode(search: string, userAgent: string): GraphicsMode {
  const override = new URLSearchParams(search).get('graphics');
  if (override === 'high' || override === 'noshadows' || override === 'low') return override;
  const chrome = /Chrome\/(\d+)/i.exec(userAgent);
  const android = /Android\s+(\d+)/i.exec(userAgent);
  if (android && ((chrome && Number(chrome[1]) <= 109) || Number(android[1]) <= 8)) return 'low';
  return 'high';
}
