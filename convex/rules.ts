export type Mark = 'circle' | 'cross';
export type Cell = Mark | '';
export type Line = 'horizontal' | 'vertical' | 'rotate_45' | 'rotate_-45';
export type WinLine = { line: Line, cells: number[] };

export const BOARD_SIZE = 9;

// ID гри читають уголос і набирають на телефоні, тож без 0/O і 1/I/L. 31^6 ≈ 887 млн варіантів;
// збіг з наявною грою сервер відхиляє ('Game ID is already taken'), і лобі просто бере новий ID
export const GAME_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const GAME_CODE_HALF = 3;
const SHORT_CODE = new RegExp(`^[${ GAME_CODE_ALPHABET }]{${ GAME_CODE_HALF * 2 }}$`);

const LINES: { line: Line, cells: [ number, number, number ] }[] = [
    { line: 'horizontal', cells: [ 0, 1, 2 ] },
    { line: 'horizontal', cells: [ 3, 4, 5 ] },
    { line: 'horizontal', cells: [ 6, 7, 8 ] },
    { line: 'vertical', cells: [ 0, 3, 6 ] },
    { line: 'vertical', cells: [ 1, 4, 7 ] },
    { line: 'vertical', cells: [ 2, 5, 8 ] },
    { line: 'rotate_45', cells: [ 0, 4, 8 ] },
    { line: 'rotate_-45', cells: [ 2, 4, 6 ] }
];

export const emptyBoard = (): Cell[] => Array.from({ length: BOARD_SIZE }, (): Cell => '');

export const otherMark = (mark: Mark): Mark => (mark === 'circle' ? 'cross' : 'circle');

export const findWinLine = (board: Cell[]): WinLine | null => {
    for (const { line, cells } of LINES) {
        const [ a, b, c ] = cells;
        const mark = board[ a ];

        if (mark && mark === board[ b ] && mark === board[ c ]) {
            return { line, cells: [ ...cells ] };
        }
    }

    return null;
};

export const isBoardFull = (board: Cell[]): boolean => board.every(cell => cell !== '');

export const generateGameCode = (): string => {
    const values = crypto.getRandomValues(new Uint32Array(GAME_CODE_HALF * 2));
    const chars = Array.from(values, value => GAME_CODE_ALPHABET[ value % GAME_CODE_ALPHABET.length ]);

    return `${ chars.slice(0, GAME_CODE_HALF).join('') }-${ chars.slice(GAME_CODE_HALF).join('') }`;
};

// Короткий ID приймається будь-яким регістром, з пробілами й без дефіса: «kq7 m4p» — це KQ7-M4P.
// Решту (старі 21-символьні nanoid, тестові ID) лишаємо як є: вони чутливі до регістру
export const normalizeGameCode = (input: string): string => {
    const code = input.trim();
    const compact = code.replace(/[\s-]/g, '').toUpperCase();

    if (!SHORT_CODE.test(compact)) {
        return code;
    }

    return `${ compact.slice(0, GAME_CODE_HALF) }-${ compact.slice(GAME_CODE_HALF) }`;
};
