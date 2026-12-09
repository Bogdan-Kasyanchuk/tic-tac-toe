import type { FC } from 'react';

import FadeSwitch from '@/components/FadeSwitch';
import { Button } from '@/components/ui/button';
import cn from '@/lib/cn';
import type { GameStatus } from '@/lib/gameStatus';

const DOT = 'size-1.5 animate-wait-dot rounded-full motion-reduce:animate-none motion-reduce:opacity-70';

type TurnStatusProps = {
    status: GameStatus,
    // Раунд закінчився: під бейджем замість підказки кнопка, бо сам раунд не скидається
    onNextRound?: () => void
};

// Висота блоку — 92 (бейдж 40, проміжок 8, кнопка 44), щоб поле не стрибало, коли підказка змінюється кнопкою
const TurnStatus: FC<TurnStatusProps> = ({ status, onNextRound }) => {
    const color = {
        'bg-circle': status.tone === 'circle',
        'bg-cross': status.tone === 'cross',
        'bg-muted-foreground': status.tone === 'muted'
    };

    return (
        <FadeSwitch switchKey={ status.text }>
            <div className="flex min-h-23 flex-col items-center gap-2">
                <p
                    role="status"
                    className={
                        status.tone === 'idle'
                            ? 'flex h-9 items-center rounded-full bg-card px-4 text-sm text-muted-foreground'
                            : 'flex h-10 items-center gap-2 rounded-full border border-line bg-card px-4 font-semibold'
                    }
                >
                    { status.tone !== 'idle' && (status.waiting
                        ? (
                            <span
                                aria-hidden="true"
                                className="flex gap-1"
                            >
                                <span className={ cn(DOT, color) } />
                                <span className={ cn(DOT, color, '[animation-delay:200ms]') } />
                                <span className={ cn(DOT, color, '[animation-delay:400ms]') } />
                            </span>
                        )
                        : (
                            <span
                                aria-hidden="true"
                                className={ cn('size-2.5 rounded-full', color) }
                            />
                        )) }
                    { status.text }
                </p>
                { onNextRound && (
                    <Button
                        className="h-11 px-6"
                        onClick={ onNextRound }
                    >
                        Next round
                    </Button>
                ) }
                { !onNextRound && status.hint && <p className="text-center text-sm text-muted-foreground">{ status.hint }</p> }
            </div>
        </FadeSwitch>
    );
};

export default TurnStatus;
