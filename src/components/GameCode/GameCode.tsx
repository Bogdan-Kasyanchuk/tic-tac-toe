import type { FC } from 'react';

import cn from '@/lib/cn';

// ID гри як текст у полі: моно 20 з трекінгом 0.08em, щоб його легко було прочитати вголос. Короткий ID влазить завжди;
// старий довгий обрізається трьома крапками, повний — у підказці
const GameCode: FC<{ code: string, className?: string }> = ({ code, className }) => (
    <p
        title={ code }
        className={ cn('h-12.5 min-w-0 truncate rounded-lg border border-border bg-field px-4 font-mono text-xl leading-12 font-medium tracking-code text-foreground', className) }
    >
        { code }
    </p>
);

export default GameCode;
