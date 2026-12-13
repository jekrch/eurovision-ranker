import { CSSProperties, useCallback, useLayoutEffect, useRef, useState } from 'react';

type Phase = 'pending' | 'instant' | 'faded';

/**
 * Fades an image in once it has loaded, instead of letting it pop in. An image
 * that is already loaded when it mounts (cached, or a remount on a view
 * switch) shows at once with no fade, so switching views doesn't replay it.
 *
 * Spread the result onto the <img> (ref, onLoad, className, style); the fade
 * itself is `.img-fade-in` in transitions.css, which reduced motion turns off.
 *
 * @param src the image's source; a new source fades in again
 */
export function useImageFadeIn(src: string | null | undefined) {
  const ref = useRef<HTMLImageElement>(null);
  const [phase, setPhase] = useState<Phase>('pending');

  useLayoutEffect(() => {
    const img = ref.current;
    setPhase(img?.complete && img.naturalWidth > 0 ? 'instant' : 'pending');
  }, [src]);

  const onLoad = useCallback(() => {
    setPhase((current) => (current === 'pending' ? 'faded' : current));
  }, []);

  return {
    ref,
    onLoad,
    /** only images that will actually fade carry the transition */
    className: phase === 'instant' ? '' : 'img-fade-in',
    /** held clear until loaded; afterwards the image's own opacity applies */
    style: (phase === 'pending' ? { opacity: 0 } : {}) as CSSProperties,
  };
}
