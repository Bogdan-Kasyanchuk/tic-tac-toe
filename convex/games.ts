import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, mutation, query } from './_generated/server';
import {
    BOARD_SIZE,
    type Mark,
    emptyBoard,
    findWinLine,
    isBoardFull,
    normalizeGameCode,
    otherMark
} from './rules';
import { markValidator } from './validators';

const CODE_PATTERN = /^[\w-]{1,64}$/;

const requireUserId = async (ctx: QueryCtx | MutationCtx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
        throw new ConvexError('Not authenticated');
    }

    return userId;
};

const findGame = (ctx: QueryCtx, code: string) => ctx.db
    .query('games')
    .withIndex('by_code', q => q.eq('code', normalizeGameCode(code)))
    .unique();

const markOf = (game: Doc<'games'>, userId: Id<'users'>): Mark | null => {
    if (game.circle?.userId === userId) {
        return 'circle';
    }

    if (game.cross?.userId === userId) {
        return 'cross';
    }

    return null;
};

const requireGame = async (ctx: QueryCtx, code: string) => {
    const game = await findGame(ctx, code);

    if (!game) {
        throw new ConvexError('Not game');
    }

    return game;
};

const requireMark = (game: Doc<'games'>, userId: Id<'users'>): Mark => {
    const mark = markOf(game, userId);

    if (!mark) {
        throw new ConvexError('Not a player');
    }

    return mark;
};

const freshRound = () => ({
    board: emptyBoard(),
    turn: 'circle' as const,
    result: null
});

export const enter = mutation({
    args: {
        code: v.string(),
        mark: v.optional(markValidator)
    },
    handler: async (ctx, args) => {
        const userId = await requireUserId(ctx);
        const code = normalizeGameCode(args.code);

        if (!CODE_PATTERN.test(code)) {
            throw new ConvexError('Invalid game ID');
        }

        const game = await findGame(ctx, code);
        const player = { userId, score: 0 };

        if (!game) {
            if (!args.mark) {
                throw new ConvexError('Not game');
            }

            await ctx.db.insert('games', {
                code,
                ...freshRound(),
                circle: args.mark === 'circle' ? player : null,
                cross: args.mark === 'cross' ? player : null
            });

            return 'created' as const;
        }

        if (markOf(game, userId)) {
            return 'already' as const;
        }

        // Знак передають лише при створенні гри: чужий ID для нової гри — помилка, а не тихе приєднання
        if (args.mark) {
            throw new ConvexError('Game ID is already taken');
        }

        if (game.circle === null) {
            await ctx.db.patch('games', game._id, { circle: player });

            return 'joined' as const;
        }

        if (game.cross === null) {
            await ctx.db.patch('games', game._id, { cross: player });

            return 'joined' as const;
        }

        throw new ConvexError('Maximum number of players');
    }
});

export const get = query({
    args: { code: v.string() },
    handler: async (ctx, { code }) => {
        const userId = await getAuthUserId(ctx);

        if (userId === null) {
            return null;
        }

        const game = await findGame(ctx, code);
        const me = game ? markOf(game, userId) : null;

        if (!game || !me) {
            return null;
        }

        const loadPlayer = async (player: Doc<'games'>[ 'circle' ]) => {
            if (!player) {
                return null;
            }

            const user = await ctx.db.get('users', player.userId);

            return {
                name: user?.name ?? '',
                avatar: user?.image ?? '',
                score: player.score
            };
        };

        return {
            code: game.code,
            board: game.board,
            turn: game.turn,
            result: game.result,
            me,
            circle: await loadPlayer(game.circle),
            cross: await loadPlayer(game.cross)
        };
    }
});

// Вкладка Join у лобі: хто вже в грі і який знак дістанеться. Решту гри (поле, рахунок) не показуємо
export const preview = query({
    args: { code: v.string() },
    handler: async (ctx, { code }) => {
        const userId = await getAuthUserId(ctx);
        const game = userId === null ? null : await findGame(ctx, code);

        if (userId === null || !game) {
            return null;
        }

        const mark = markOf(game, userId) ?? (game.circle === null ? 'circle' : game.cross === null ? 'cross' : null);

        if (!mark) {
            return null;
        }

        const host = game[ otherMark(mark) ];
        const user = host ? await ctx.db.get('users', host.userId) : null;

        return { mark, host: user?.name ?? '' };
    }
});

export const makeMove = mutation({
    args: {
        code: v.string(),
        cell: v.number()
    },
    handler: async (ctx, { code, cell }) => {
        const userId = await requireUserId(ctx);
        const game = await requireGame(ctx, code);
        const mark = requireMark(game, userId);

        if (!game.circle || !game.cross) {
            throw new ConvexError('Waiting for the second player');
        }

        if (game.result) {
            throw new ConvexError('Round is over');
        }

        if (game.turn !== mark) {
            throw new ConvexError('Not your turn');
        }

        if (!Number.isInteger(cell) || cell < 0 || cell >= BOARD_SIZE || game.board[ cell ] !== '') {
            throw new ConvexError('Invalid move');
        }

        const board = game.board.map((value, index) => (index === cell ? mark : value));
        const winLine = findWinLine(board);

        if (winLine) {
            await ctx.db.patch('games', game._id, {
                board,
                result: { kind: 'win', mark, ...winLine },
                ...(mark === 'circle'
                    ? { circle: { ...game.circle, score: game.circle.score + 1 } }
                    : { cross: { ...game.cross, score: game.cross.score + 1 } })
            });

            return null;
        }

        if (isBoardFull(board)) {
            await ctx.db.patch('games', game._id, { board, result: { kind: 'draw' } });

            return null;
        }

        await ctx.db.patch('games', game._id, { board, turn: otherMark(mark) });

        return null;
    }
});

const resetScore = (player: Doc<'games'>[ 'circle' ]) => (player ? { ...player, score: 0 } : null);

export const clearBoard = mutation({
    args: { code: v.string() },
    handler: async (ctx, { code }) => {
        const userId = await requireUserId(ctx);
        const game = await requireGame(ctx, code);

        requireMark(game, userId);
        // Restart round посеред гри й Next round після неї: поле чисте, рахунок лишається
        await ctx.db.patch('games', game._id, freshRound());

        return null;
    }
});

export const newSession = mutation({
    args: { code: v.string() },
    handler: async (ctx, { code }) => {
        const userId = await requireUserId(ctx);
        const game = await requireGame(ctx, code);

        requireMark(game, userId);
        await ctx.db.patch('games', game._id, {
            ...freshRound(),
            circle: resetScore(game.circle),
            cross: resetScore(game.cross)
        });

        return null;
    }
});

export const leave = mutation({
    args: { code: v.string() },
    handler: async (ctx, { code }) => {
        const userId = await requireUserId(ctx);
        const game = await findGame(ctx, code);
        const mark = game ? markOf(game, userId) : null;

        if (!game || !mark) {
            return null;
        }

        if (game[ otherMark(mark) ] === null) {
            await ctx.db.delete('games', game._id);

            return null;
        }

        await ctx.db.patch('games', game._id, {
            ...freshRound(),
            circle: mark === 'circle' ? null : resetScore(game.circle),
            cross: mark === 'cross' ? null : resetScore(game.cross)
        });

        return null;
    }
});
