import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// Lets TSX use the top bar, which the gateway serves on /toolbox/bar.v1.js.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'toolbox-bar': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        'view-transitions'?: 'off';
      };
    }
  }
}
