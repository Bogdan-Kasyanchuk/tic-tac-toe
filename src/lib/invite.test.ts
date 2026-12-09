import { afterEach, expect, test, vi } from 'vitest';

import { copyInvite, shareInvite } from './invite';

const { success, error } = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success, error } }));

const writeText = vi.fn();

const setNavigator = (share?: (data: ShareData) => Promise<void>) => {
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
};

afterEach(() => {
    writeText.mockReset();
    success.mockReset();
    error.mockReset();
});

test('copies the invite link when the browser cannot share', async () => {
    writeText.mockResolvedValue(undefined);
    setNavigator(undefined);

    await shareInvite('g 1');

    expect(writeText).toHaveBeenCalledWith(`${ window.location.origin }/game/g%201`);
    expect(success).toHaveBeenCalledWith('Link copied', { description: 'Send it to a friend to start' });
});

// Канвас, аркуш Components → Sonner: «Link copied» з підказкою, що робити далі
test('copying the invite link tells what to do next', async () => {
    writeText.mockResolvedValue(undefined);
    setNavigator(undefined);

    await copyInvite('g1');

    expect(writeText).toHaveBeenCalledWith(`${ window.location.origin }/game/g1`);
    expect(success).toHaveBeenCalledWith('Link copied', { description: 'Send it to a friend to start' });
});

test('opens the share sheet when the browser can share', async () => {
    const share = vi.fn().mockResolvedValue(undefined);

    setNavigator(share);

    await shareInvite('g1');

    expect(share).toHaveBeenCalledWith({
        title: 'Tic-Tac-Toe',
        text: 'Join my game of Tic-Tac-Toe',
        url: `${ window.location.origin }/game/g1`
    });
    expect(writeText).not.toHaveBeenCalled();
});

// Review Focus 4: закрите меню «Поділитися» — не помилка
test('stays quiet when the person closes the share sheet', async () => {
    setNavigator(vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')));

    await shareInvite('g1');

    expect(writeText).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
});

// Кнопка в діалозі очікування перемикається на «Link copied. Copy again» лише тоді, коли лінк справді пішов
test('tells whether the invite link went out', async () => {
    writeText.mockResolvedValue(undefined);
    setNavigator(undefined);

    expect(await copyInvite('g1')).toBe(true);
    expect(await shareInvite('g1')).toBe(true);

    writeText.mockRejectedValue(new Error('denied'));

    expect(await copyInvite('g1')).toBe(false);

    setNavigator(vi.fn().mockResolvedValue(undefined));

    expect(await shareInvite('g1')).toBe(true);

    setNavigator(vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')));

    expect(await shareInvite('g1')).toBe(false);
});
