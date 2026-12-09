import type { FC } from 'react';

import MarkIcon from '@/components/MarkIcon';
import cn from '@/lib/cn';
import type { Cell } from '@convex/rules';

type BoardCellProps = {
    index: number,
    value: Cell,
    win: boolean,
    locked: boolean,
    // Хід суперника: курсор каже, що поле замкнене. Вигляд клітинок не змінюється — чий хід, каже бейдж
    waiting: boolean,
    onSelect: (index: number) => void
};

const label = (index: number, value: Cell, win: boolean) => `Row ${ Math.floor(index / 3) + 1 }, column ${ (index % 3) + 1 }: ${ value || 'empty' }${ win ? ', winning row' : '' }`;

// Клітинка — прозора: поле малюють лінії решітки, а клітинка проступає лише під курсором і при натисканні
const BoardCell: FC<BoardCellProps> = ({ index, value, win, locked, waiting, onSelect }) => (
    <button
        type="button"
        aria-label={ label(index, value, win) }
        disabled={ locked || value !== '' }
        className={
            cn('flex items-center justify-center rounded-lg transition outline-none enabled:hover:bg-card enabled:active:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-6 focus-visible:outline-ring disabled:cursor-default', {
                'disabled:cursor-not-allowed': waiting
            })
        }
        onClick={
            () => {
                onSelect(index);
            }
        }
    >
        { value && (
            <MarkIcon
                mark={ value }
                className="size-[58%]"
                animated
            />
        ) }
    </button>
);

export default BoardCell;
