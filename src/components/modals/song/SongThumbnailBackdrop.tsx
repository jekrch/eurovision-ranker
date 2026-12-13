import classNames from 'classnames';
import React, { useState } from 'react';

import { useImageFadeIn } from '../../../hooks/useImageFadeIn';
import { getYouTubeThumbnailUrl } from '../../../utilities/YoutubeUtil';

/**
 * The song's video thumbnail, faded into the modal's top right corner behind
 * the header, the way the ranking cards carry it along their right edge.
 * Purely decorative: it sits under the modal's content and ignores pointers.
 */
const SongThumbnailBackdrop: React.FC<{ videoId: string | null }> = ({ videoId }) => {
  const src = getYouTubeThumbnailUrl(videoId);
  const fade = useImageFadeIn(src);
  // YouTube answers a missing thumbnail with a small grey placeholder rather
  // than an error, so a too-narrow image is treated as missing too
  const [missingSrc, setMissingSrc] = useState<string | null>(null);

  if (!src || missingSrc === src) {
    return null;
  }

  return (
    // the panel is a stacking context, so -z-10 keeps this above its
    // background but under everything else in it
    <div
      aria-hidden
      className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit] pointer-events-none"
    >
      <div
        className="absolute top-0 right-0 h-44 w-3/5"
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 100% 100% at 100% 0%, black 20%, transparent 80%)',
          maskImage: 'radial-gradient(ellipse 100% 100% at 100% 0%, black 20%, transparent 80%)',
        }}
      >
        {/* hqdefault is 4:3 with the 16:9 frame letterboxed inside it: centring
            vertically and zooming in crops the black bars away, and anchoring
            right (like the cards) keeps the country name burned into the left
            of official videos out of view */}
        <img
          key={src}
          ref={fade.ref}
          src={src}
          alt=""
          className={classNames('block w-full h-full object-cover opacity-[0.32]', fade.className)}
          style={{
            ...fade.style,
            objectPosition: '82% 50%',
            transform: 'scale(1.5)',
            transformOrigin: '82% 50%',
          }}
          onError={() => setMissingSrc(src)}
          onLoad={(e) => {
            fade.onLoad();
            if (e.currentTarget.naturalWidth <= 320) {
              setMissingSrc(src);
            }
          }}
        />
      </div>
    </div>
  );
};

export default SongThumbnailBackdrop;
