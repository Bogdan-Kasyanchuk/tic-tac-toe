import type { FC } from 'react';

import BoardCell from '@/components/BoardCell';
import { canMove } from '@/lib/gameStatus';
import type { GameView } from '@/types/game';

type BoardProps = {
    game: GameView,
    onSelect: (index: number) => void
};

// Розміри — у viewBox 300×300: клітинка 100, решітка — чотири лінії завтовшки 4
const GRID = 'M100 8v284M200 8v284M8 100h284M8 200h284';
const CELL = 100;
// Закреслення виходить за центри крайніх клітинок на 32 у кожен бік
const STRIKE_OVERRUN = 32;

const centre = (index: number) => [ CELL / 2 + CELL * (index % 3), CELL / 2 + CELL * Math.floor(index / 3) ];

const strikePath = (cells: number[]) => {
    const [ x1, y1 ] = centre(cells[ 0 ]);
    const [ x2, y2 ] = centre(cells[ cells.length - 1 ]);
    const dx = Math.sign(x2 - x1) * STRIKE_OVERRUN;
    const dy = Math.sign(y2 - y1) * STRIKE_OVERRUN;

    return `M${ x1 - dx } ${ y1 - dy }L${ x2 + dx } ${ y2 + dy }`;
};

const Board: FC<BoardProps> = ({ game, onSelect }) => {
    const winner = game.result?.kind === 'win' ? game.result : null;
    const locked = !canMove(game);
    const waiting = !game.result && game.turn !== game.me;

    return (
        <div className="relative mx-auto grid aspect-square w-full max-w-120 grid-cols-3 grid-rows-3">
            <svg
                viewBox="0 0 300 300"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 size-full"
            >
                <path
                    d={ GRID }
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="stroke-border"
                />
            </svg>
            { game.board.map((value, index) => (
                <BoardCell
                    key={ index }
                    index={ index }
                    value={ value }
                    win={ Boolean(winner?.cells.includes(index)) }
                    locked={ locked }
                    waiting={ waiting }
                    onSelect={ onSelect }
                />
            )) }
            { winner && (
                <svg
                    viewBox="0 0 300 300"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 size-full"
                >
                    <path
                        d={ strikePath(winner.cells) }
                        fill="none"
                        strokeWidth="9"
                        strokeLinecap="round"
                        pathLength={ 1 }
                        strokeDasharray={ 1 }
                        className="animate-strike stroke-foreground motion-reduce:animate-none"
                    />
                </svg>
            ) }
        </div>
    );
};

export default Board;
