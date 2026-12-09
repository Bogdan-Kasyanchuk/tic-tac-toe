import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { FunctionReference } from 'convex/server';
import { getFunctionName } from 'convex/server';
import { ConvexError } from 'convex/values';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { Toaster } from '@/components/ui/sonner';
import { mockViewport } from '@/test/viewport';
import type { GameView } from '@/types/game';

import GamePage from './GamePage';

const enter = vi.fn();
const makeMove = vi.fn();
const otherMutation = vi.fn();
let queryResult: GameView | null | undefined;

vi.mock('convex/react', () => ({
    useQuery: () => queryResult,
    useMutation: (ref: FunctionReference<'mutation'>) => {
        const name = getFunctionName(ref);

        if (name === 'games:enter') {
            return enter;
        }

        return name === 'games:makeMove' ? makeMove : otherMutation;
    }
}));

vi.mock('@convex-dev/auth/react', () => ({
    useAuthActions: () => ({ signOut: vi.fn() })
}));

const GAME: GameView = {
    code: 'g1',
    board: [ '', '', '', '', '', '', '', '', '' ],
    turn: 'circle',
    result: null,
    me: 'circle',
    circle: { name: 'Alice Smith', avatar: '', score: 0 },
    cross: { name: 'Bob Stone', avatar: '', score: 0 }
};

const app = (path: string) => (
    <StrictMode>
        <MemoryRouter initialEntries={ [ path ] }>
            <Toaster />
            <Routes>
                <Route
                    path="/game/:gameId"
                    element={ <GamePage /> }
                />
                <Route
                    path="/"
                    element={ <p>home</p> }
                />
            </Routes>
        </MemoryRouter>
    </StrictMode>
);

beforeEach(() => {
    queryResult = undefined;
});

afterEach(() => {
    cleanup();
    enter.mockReset();
    makeMove.mockReset();
    otherMutation.mockReset();
});

const stubClipboard = () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
};

// QA, задача 9, пункт 10: у dev StrictMode запускає ефект входу двічі, і обидва виклики падають
test('shows a single error toast when entering a game fails twice under StrictMode', async () => {
    enter.mockRejectedValue(new ConvexError('Invalid game ID'));

    render(app('/game/abc%20def'));

    await waitFor(() => {
        expect(enter).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
        await Promise.resolve();
    });

    expect(await screen.findAllByText('Invalid game ID')).toHaveLength(1);
});

// Фінальна рецензія, №1: місце звільнили в іншій вкладці — сторінка не має зависнути на спінері
test('goes home when the player loses the seat while the page is open', async () => {
    enter.mockResolvedValue('already');
    queryResult = GAME;

    const view = render(app('/game/g1'));

    expect(await screen.findByText('Alice Smith')).toBeTruthy();

    queryResult = null;
    view.rerender(app('/game/g1'));

    expect(await screen.findByText('home')).toBeTruthy();
    expect(await screen.findByText('Not game')).toBeTruthy();
});

// Review Focus 5: подвійний клік по клітинці — рівно один хід, поки перший ще в дорозі
test('sends a single move on a double click while the first move is in flight', async () => {
    enter.mockResolvedValue('already');
    makeMove.mockReturnValue(new Promise(() => {}));
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findByText('Alice Smith')).toBeTruthy();

    const cell = screen.getByRole('button', { name: 'Row 2, column 2: empty' });

    fireEvent.click(cell);
    fireEvent.click(cell);

    expect(makeMove).toHaveBeenCalledTimes(1);
    expect(makeMove).toHaveBeenCalledWith({ code: 'g1', cell: 4 });
});

test('locks the board while it is the opponent turn', async () => {
    enter.mockResolvedValue('already');
    queryResult = { ...GAME, turn: 'cross' };

    render(app('/game/g1'));

    expect(await screen.findByText('Bob\'s turn')).toBeTruthy();

    const cells = screen.getAllByRole('button', { name: /^Row \d, column \d/ });

    expect(cells).toHaveLength(9);
    expect(cells.every(cell => (cell as HTMLButtonElement).disabled)).toBe(true);
});

test('marks the winning row', async () => {
    enter.mockResolvedValue('already');
    queryResult = {
        ...GAME,
        board: [ 'circle', 'cross', '', 'cross', 'circle', '', '', '', 'circle' ],
        result: { kind: 'win', mark: 'circle', line: 'rotate_45', cells: [ 0, 4, 8 ] }
    };

    render(app('/game/g1'));

    expect(await screen.findByText('You take the round')).toBeTruthy();

    const winning = screen.getAllByRole('button', { name: /circle, winning row$/ });

    expect(winning.map(cell => cell.getAttribute('aria-label'))).toEqual([
        'Row 1, column 1: circle, winning row',
        'Row 2, column 2: circle, winning row',
        'Row 3, column 3: circle, winning row'
    ]);
    expect(screen.getByRole('button', { name: 'Row 1, column 2: cross' })).toBeTruthy();
});

test('alone in the game, the desktop dialog offers the ID and the invite link', async () => {
    mockViewport(true);
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    render(app('/game/g1'));

    const dialog = await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    expect(within(dialog).getByText('Game ID')).toBeTruthy();
    expect(within(dialog).getByText('g1')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /Copy invite link/ })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Cancel and leave' })).toBeTruthy();
    // ID — для читання вголос, власної кнопки копіювання в нього нема
    expect(within(dialog).queryByRole('button', { name: 'Copy game ID' })).toBeNull();
});

// Одна дія за раз: після копіювання головна кнопка стає вторинною «Link copied. Copy again»
test('the desktop waiting dialog swaps the button once the link is copied', async () => {
    mockViewport(true);
    stubClipboard();
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    render(app('/game/g1'));

    const dialog = await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Copy invite link' }));

    expect(await within(dialog).findByRole('button', { name: 'Link copied. Copy again' })).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Copy invite link' })).toBeNull();
});

test('the phone waiting sheet swaps the button once the link is shared', async () => {
    stubClipboard();
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    render(app('/game/g1'));

    const sheet = await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    expect(within(sheet).queryByRole('button', { name: 'Copy game ID' })).toBeNull();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Share invite link' }));

    expect(await within(sheet).findByRole('button', { name: 'Link shared. Share again' })).toBeTruthy();
});

// Суперник зайшов: діалог не зникає сам, а каже, хто прийшов і хто ходить першим, і веде до поля
test.each([ [ 'desktop dialog', true ], [ 'phone sheet', false ] ])('the waiting %s announces the opponent who joined', async (_, desktop) => {
    mockViewport(desktop);
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    const view = render(app('/game/g1'));

    await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    queryResult = GAME;
    view.rerender(app('/game/g1'));

    const dialog = await screen.findByRole('dialog', { name: 'Bob Stone joined' });

    expect(within(dialog).getByText('You play Circle, so you move first.')).toBeTruthy();
    expect(screen.getByText('Restart round').closest('[inert]')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Go to the board' }));

    await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByText('Restart round').closest('[inert]')).toBeNull();
});

test('a cross player who waited learns that the opponent moves first', async () => {
    mockViewport(true);
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, me: 'cross', circle: null };

    const view = render(app('/game/g1'));

    await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    queryResult = { ...GAME, me: 'cross' };
    view.rerender(app('/game/g1'));

    const dialog = await screen.findByRole('dialog', { name: 'Alice Smith joined' });

    expect(within(dialog).getByText('You play Cross, so Alice moves first.')).toBeTruthy();
});

test('a player who opens a game that already has both players goes straight to the board', async () => {
    mockViewport(true);
    enter.mockResolvedValue('joined');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findByText('Your turn')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
});

// Раунд сам не скидається: замість підказки під бейджем кнопка Next round, вона чистить поле й лишає рахунок
test('after a round the status offers the next round', async () => {
    enter.mockResolvedValue('already');
    otherMutation.mockResolvedValue(null);
    queryResult = { ...GAME, board: [ '', '', '', '', '', '', '', '', '' ], result: { kind: 'draw' } };

    render(app('/game/g1'));

    expect(await screen.findByText('Draw')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next round' }));

    expect(otherMutation).toHaveBeenCalledWith({ code: 'g1' });
});

test('there is no next round button while the round is on', async () => {
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findByText('Tap an empty cell')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
});

test('the desktop score panel is titled Score and marks my card with You', async () => {
    mockViewport(true);
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findByRole('heading', { name: 'Score' })).toBeTruthy();
    expect(screen.getAllByText('You')).toHaveLength(2);
    expect(screen.queryByText('YOU')).toBeNull();
    expect(screen.queryByText(/Clear board keeps the score/)).toBeNull();
});

// Аркуш Components → Badge: чий хід, показує лише статус над полем, не картки гравців
test('the score cards do not repeat whose turn it is', async () => {
    mockViewport(true);
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findByText('Your turn')).toBeTruthy();
    expect(screen.queryByText(/your move/)).toBeNull();
    expect(screen.queryByText(/thinking/)).toBeNull();
});

// Артборд LongNames: на телефоні картка суперника показує ім'я з прізвищем і обрізає його, як на десктопі
test('the phone score card shows the opponent full name', async () => {
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findAllByText('You')).toHaveLength(2);
    expect(screen.queryByText('Bob')).toBeNull();
    expect(screen.getAllByText('Bob Stone')[ 0 ].className).toContain('truncate');
});

// Обрізане ім'я видно повністю в підказці при наведенні
test('a truncated player name shows the full name on hover', async () => {
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect(await screen.findAllByText('You')).toHaveLength(2);

    for (const name of [ 'Alice Smith', 'Bob Stone' ]) {
        for (const element of screen.getAllByText(name)) {
            expect(element.getAttribute('title')).toBe(name);
        }
    }
});

// Діалог очікування немодальний, щоб шапка працювала, тож сторінку під затемненням вимикає сам `inert`
test('the page under the waiting dialog is inert until the opponent joins', async () => {
    mockViewport(true);
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    render(app('/game/g1'));

    await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    expect(screen.getByText('Restart round').closest('[inert]')).toBeTruthy();
});

test('the page is not inert once both players are in', async () => {
    mockViewport(true);
    enter.mockResolvedValue('already');
    queryResult = GAME;

    render(app('/game/g1'));

    expect((await screen.findByText('Restart round')).closest('[inert]')).toBeNull();
});

// На артбордах Waiting крапки діалогу й шторки пульсують, а в бейджі ходу лише блимають
test.each([ [ 'desktop dialog', true ], [ 'phone sheet', false ] ])('the dots in the waiting %s pulse', async (_, desktop) => {
    mockViewport(desktop);
    enter.mockResolvedValue('created');
    queryResult = { ...GAME, cross: null };

    render(app('/game/g1'));

    const dialog = await screen.findByRole('dialog', { name: 'Waiting for an opponent' });

    expect(dialog.querySelectorAll('.animate-wait-pulse')).toHaveLength(3);
});
