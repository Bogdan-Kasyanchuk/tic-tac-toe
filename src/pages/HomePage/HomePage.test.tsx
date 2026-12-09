import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FunctionReference } from 'convex/server';
import { getFunctionName } from 'convex/server';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { Toaster } from '@/components/ui/sonner';

import HomePage from './HomePage';

vi.mock('@convex/rules', async importOriginal => ({
    ...await importOriginal<typeof import('@convex/rules')>(),
    generateGameCode: () => 'KQ7-M4P'
}));

let preview: { mark: 'circle' | 'cross', host: string } | null = null;
const previewArgs = vi.fn();

vi.mock('convex/react', () => ({
    useQuery: (ref: FunctionReference<'query'>, args?: unknown) => {
        if (getFunctionName(ref) === 'games:preview') {
            previewArgs(args);

            return args === 'skip' ? undefined : preview;
        }

        return { name: 'Alex Kim', email: 'alex@example.com', avatar: '' };
    }
}));

const GameProbe = () => <p>{ `game ${ useParams().gameId } ${ useLocation().search }` }</p>;

const renderLobby = () => render(
    <MemoryRouter initialEntries={ [ '/' ] }>
        <Toaster />
        <Routes>
            <Route
                path="/"
                element={ <HomePage /> }
            />
            <Route
                path="/game/:gameId"
                element={ <GameProbe /> }
            />
        </Routes>
    </MemoryRouter>
);

beforeEach(() => {
    preview = null;
});

afterEach(() => {
    cleanup();
    previewArgs.mockReset();
});

test('greets the player by first name', () => {
    renderLobby();

    expect(screen.getByRole('heading', { name: 'Ready for a round, Alex?' })).toBeTruthy();
});

// Перенесено з відкладеної дрібниці №2: ID, введений на вкладці Join, не стає ID нової гри
test('a game ID typed on Join never becomes the new game ID', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));
    await user.type(screen.getByLabelText('Game ID'), 'someone-elses-game');
    await user.click(screen.getByRole('tab', { name: 'New game' }));
    await user.click(screen.getByRole('button', { name: /Create game/ }));

    expect(await screen.findByText('game KQ7-M4P ?mark=circle')).toBeTruthy();
});

test('the chosen mark goes with the new game', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByLabelText(/Cross/));
    await user.click(screen.getByRole('button', { name: /Create game/ }));

    expect(await screen.findByText('game KQ7-M4P ?mark=cross')).toBeTruthy();
});

test('joining needs a game ID', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));
    await user.click(screen.getByRole('button', { name: /Join game/ }));

    expect(await screen.findByText('Enter the game ID')).toBeTruthy();
});

test('joining trims the ID and keeps it safe in the URL', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));
    await user.type(screen.getByLabelText('Game ID'), '  old game 1 ');
    await user.click(screen.getByRole('button', { name: /Join game/ }));

    expect(await screen.findByText('game old game 1')).toBeTruthy();
});

test('the generated ID can be copied', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    // setup() ставить свій стаб буфера обміну, тож мок — після нього
    const user = userEvent.setup();

    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    renderLobby();
    await user.click(screen.getByRole('button', { name: 'Copy game ID' }));

    expect(writeText).toHaveBeenCalledWith('KQ7-M4P');
    expect(await screen.findByText('Game ID copied')).toBeTruthy();
});

// ID читають уголос і набирають на телефоні: регістр, пробіли й дефіс не важать
test('joining reads a short ID however it was typed', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));
    await user.type(screen.getByLabelText('Game ID'), 'kq7 m4p');
    await user.click(screen.getByRole('button', { name: /Join game/ }));

    expect(await screen.findByText('game KQ7-M4P')).toBeTruthy();
});

test('before an ID is in, the join tab says the free mark comes later', async () => {
    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));

    expect(screen.getByText('You get the mark your friend didn’t pick')).toBeTruthy();
    expect(screen.getByText('It shows here once the ID is in. Circle always moves first.')).toBeTruthy();
    expect(previewArgs).toHaveBeenLastCalledWith('skip');
});

test.each([
    [ { mark: 'cross', host: 'Alex Kim' }, 'You play as Cross', 'Alex picked Circle, so Alex moves first.' ],
    [ { mark: 'circle', host: 'Sam Moreno' }, 'You play as Circle', 'Sam picked Cross, so you move first.' ]
] as const)('with the ID in, the join tab names my mark and who moves first (%o)', async (game, title, text) => {
    preview = game;

    const user = userEvent.setup();

    renderLobby();
    await user.click(screen.getByRole('tab', { name: 'Join a game' }));
    await user.type(screen.getByLabelText('Game ID'), 'kq7m4p');

    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.getByText(text)).toBeTruthy();
    expect(previewArgs).toHaveBeenLastCalledWith({ code: 'KQ7-M4P' });
});

test('the how-it-works panel says the score runs until someone resets it', () => {
    renderLobby();

    expect(screen.getByText('Play live. The score keeps counting until someone resets it.')).toBeTruthy();
});
