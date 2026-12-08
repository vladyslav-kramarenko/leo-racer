import { describe, expect, it } from 'vitest';
import { selectGraphicsMode } from '../../src/game/graphicsMode';

describe('graphics compatibility', () => {
  const legacy = 'Mozilla/5.0 (Linux; Android 8.1.0; LG-M703) AppleWebKit/537.36 Chrome/101.0.4951.61 Mobile Safari/537.36';
  const modern = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/145.0.0.0 Mobile Safari/537.36';
  it('selects low for older Android Chrome and high for modern devices', () => {
    expect(selectGraphicsMode('', legacy)).toBe('low');
    expect(selectGraphicsMode('', modern)).toBe('high');
    expect(selectGraphicsMode('', 'Chrome/101.0.0.0')).toBe('high');
  });
  it('recognizes Adreno 505 despite Android user-agent reduction', () => {
    const reduced = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/132.0.0.0 Mobile Safari/537.36';
    const gpu = 'ANGLE (Qualcomm, Adreno (TM) 505, OpenGL ES 3.2)';
    expect(selectGraphicsMode('', reduced, gpu)).toBe('low');
    expect(selectGraphicsMode('?graphics=high', reduced, gpu)).toBe('high');
    expect(selectGraphicsMode('', reduced, 'Adreno (TM) 730')).toBe('high');
    expect(selectGraphicsMode('', reduced, 'unknown')).toBe('high');
  });
  it('supports explicit comparison of high, no shadows and low', () => {
    expect(selectGraphicsMode('?graphics=high', legacy)).toBe('high');
    expect(selectGraphicsMode('?graphics=noshadows', legacy)).toBe('noshadows');
    expect(selectGraphicsMode('?graphics=low', modern)).toBe('low');
    expect(selectGraphicsMode('?graphics=invalid', legacy)).toBe('low');
  });
});
