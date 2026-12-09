import type { FC } from 'react';

import cn from '@/lib/cn';
import type { Mark } from '@convex/rules';

type MarkIconProps = {
    mark: Mark,
    // На полі знак вимальовується, коли його ставлять; в інших місцях — статична іконка
    animated?: boolean,
    className?: string
};

// pathLength="1" і dasharray 1 — під кадр `draw` з src/index.css
const DRAW = { pathLength: 1, strokeDasharray: 1 };

// Хрестик — дві окремі риски: друга починається, коли перша майже домальована
const MarkIcon: FC<MarkIconProps> = ({ mark, animated = false, className }) => (
    <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={ cn('size-10', className) }
    >
        { mark === 'circle'
            ? (
                <circle
                    cx="50"
                    cy="50"
                    r="34"
                    fill="none"
                    strokeWidth="12"
                    strokeLinecap="round"
                    className={ cn('stroke-circle', { 'animate-draw-circle motion-reduce:animate-none': animated }) }
                    { ...(animated ? DRAW : {}) }
                />
            )
            : (
                <>
                    <path
                        d="M18 18 82 82"
                        strokeWidth="12"
                        strokeLinecap="round"
                        className={ cn('stroke-cross', { 'animate-draw-cross motion-reduce:animate-none': animated }) }
                        { ...(animated ? DRAW : {}) }
                    />
                    <path
                        d="M82 18 18 82"
                        strokeWidth="12"
                        strokeLinecap="round"
                        className={ cn('stroke-cross', { 'animate-draw-cross [animation-delay:140ms] motion-reduce:animate-none': animated }) }
                        { ...(animated ? DRAW : {}) }
                    />
                </>
            ) }
    </svg>
);

export default MarkIcon;
