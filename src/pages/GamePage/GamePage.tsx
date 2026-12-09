import { useMutation, useQuery } from 'convex/react';
import { Plus, RotateCcw } from 'lucide-react';
import { type FC, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import Board from '@/components/Board';
import PlayerCard from '@/components/PlayerCard';
import Spinner from '@/components/Spinner';
import TurnStatus from '@/components/TurnStatus';
import { Button } from '@/components/ui/button';
import WaitingForOpponent from '@/components/WaitingForOpponent';
import cn from '@/lib/cn';
import errorMessage from '@/lib/errorMessage';
import { gameStatus } from '@/lib/gameStatus';
import { api } from '@convex/_generated/api';
import { otherMark } from '@convex/rules';

// Один id на всі toast-и входу: у dev StrictMode викликає enter двічі, і toast оновлюється, а не дублюється
const ENTER_TOAST = 'game-enter';

const onError = (error: unknown) => {
    toast.error(errorMessage(error));
};

const GamePage: FC = () => {
    const { gameId = '' } = useParams();
    const [ searchParams ] = useSearchParams();
    const navigate = useNavigate();
    const game = useQuery(api.games.get, { code: gameId });
    const enter = useMutation(api.games.enter);
    const makeMove = useMutation(api.games.makeMove);
    const clearBoard = useMutation(api.games.clearBoard);
    const newSession = useMutation(api.games.newSession);
    const isMoving = useRef(false);
    // Гравець сидів сам: коли суперник зайде, діалог очікування не зникає, а показує «… joined», доки гравець не перейде до поля.
    // Хто зайшов у вже повну гру, діалогу не бачить. Стан виводиться під час рендеру, щоб між «чекаємо» і «joined» не блимнуло поле
    const [ waitedAlone, setWaitedAlone ] = useState(false);
    const alone = Boolean(game && (!game.circle || !game.cross));

    if (alone && !waitedAlone) {
        setWaitedAlone(true);
    }

    const markParam = searchParams.get('mark');
    const mark = markParam === 'circle' || markParam === 'cross' ? markParam : undefined;

    // Вхід ідемпотентний: повторний виклик (StrictMode, друга вкладка, повернення за посиланням) дає 'already'
    useEffect(
        () => {
            enter({ code: gameId, mark })
                .then(status => {
                    if (status === 'created') {
                        toast.success('New game', { id: ENTER_TOAST });
                        navigate(`/game/${ encodeURIComponent(gameId) }`, { replace: true });
                    }

                    if (status === 'joined') {
                        toast.success('Join game', { id: ENTER_TOAST });
                    }
                })
                .catch((error: unknown) => {
                    toast.error(errorMessage(error), { id: ENTER_TOAST });
                    navigate('/');
                });
        },
        [ enter, gameId, mark, navigate ]
    );

    // undefined — запит ще вантажиться; null після того, як гра вже була, — місце звільнили (інша вкладка) або гру видалили
    const wasInGame = useRef(false);

    useEffect(
        () => {
            if (game) {
                wasInGame.current = true;

                return;
            }

            if (game === null && wasInGame.current) {
                wasInGame.current = false;
                toast.error('Not game', { id: ENTER_TOAST });
                navigate('/');
            }
        },
        [ game, navigate ]
    );

    // Review Focus 5: подвійний клік не шле другий хід, поки перший не повернувся
    const onSelect = (cell: number) => {
        if (!game || !game.circle || !game.cross || game.result || game.turn !== game.me || isMoving.current) {
            return;
        }

        isMoving.current = true;
        makeMove({ code: gameId, cell })
            .catch(onError)
            .finally(() => {
                isMoving.current = false;
            });
    };

    if (!game) {
        return <Spinner />;
    }

    const status = gameStatus(game);
    const ready = Boolean(game.circle && game.cross);
    const opponent = game[ otherMark(game.me) ];
    const showBoard = ready && !waitedAlone;
    const winner = game.result?.kind === 'win' ? game.result.mark : null;

    const restartRound = () => {
        clearBoard({ code: gameId }).catch(onError);
    };

    return (
        <>
            { !showBoard && (
                <WaitingForOpponent
                    code={ game.code }
                    me={ game.me }
                    opponent={ ready ? opponent : null }
                    onGoToBoard={
                        () => {
                            setWaitedAlone(false);
                        }
                    }
                />
            ) }
            { /* Діалог очікування немодальний, щоб працювала шапка, тож клавіатуру й мишу від сторінки під ним відсікає inert */ }
            <div
                inert={ !showBoard }
                className={
                    cn([
                        'grid w-full grow grid-rows-[auto_auto_1fr] gap-7',
                        'md:grid-cols-[minmax(0,32.5rem)_minmax(0,23.75rem)] md:grid-rows-[auto_1fr] md:justify-center md:gap-x-10 md:gap-y-3'
                    ])
                }
            >
                <section
                    aria-label="Players"
                    className={
                        cn([
                            'grid grid-cols-2 gap-3',
                            'md:col-start-2 md:row-start-1 md:grid-cols-1 md:content-start'
                        ])
                    }
                >
                    <h2
                        className={
                            cn([
                                'mb-1 font-semibold text-muted-foreground',
                                'max-md:hidden'
                            ])
                        }
                    >
                        Score
                    </h2>
                    { ([ 'circle', 'cross' ] as const).map(mark => (
                        <PlayerCard
                            key={ mark }
                            mark={ mark }
                            player={ game[ mark ] }
                            isMe={ mark === game.me }
                            active={ winner ? winner === mark : ready && !game.result && game.turn === mark }
                            scored={ winner === mark }
                        />
                    )) }
                </section>
                <section
                    aria-label="Board"
                    className={
                        cn([
                            'flex flex-col items-center gap-7',
                            'md:col-start-1 md:row-span-2 md:row-start-1 md:gap-8'
                        ])
                    }
                >
                    <TurnStatus
                        status={ status }
                        onNextRound={ game.result ? restartRound : undefined }
                    />
                    <Board
                        game={ game }
                        onSelect={ onSelect }
                    />
                </section>
                { /* На телефоні кнопки притиснуті до низу екрана, на десктопі стоять під картками */ }
                <section
                    className={
                        cn([
                            'grid grid-cols-2 gap-3 self-end',
                            'md:col-start-2 md:row-start-2 md:mt-3 md:self-start'
                        ])
                    }
                >
                    <Button
                        variant="secondary"
                        onClick={ restartRound }
                    >
                        <RotateCcw className="size-4" />
                        Restart round
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={
                            () => {
                                newSession({ code: gameId }).catch(onError);
                            }
                        }
                    >
                        <Plus className="size-4" />
                        Reset score
                    </Button>
                </section>
            </div>
        </>
    );
};

export default GamePage;
