import { authTables } from '@convex-dev/auth/server';
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

import { cellValidator, markValidator, playerValidator, resultValidator } from './validators';

export default defineSchema({
    ...authTables,
    games: defineTable({
        code: v.string(),
        board: v.array(cellValidator),
        turn: markValidator,
        circle: v.union(playerValidator, v.null()),
        cross: v.union(playerValidator, v.null()),
        result: v.union(resultValidator, v.null()),
        // Лишився від автоскидання раунду, якого більше нема: нові ігри поля не мають, старі ще можуть
        round: v.optional(v.number())
    }).index('by_code', [ 'code' ])
});
