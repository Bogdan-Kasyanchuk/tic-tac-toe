import { Check, Link2, Share2 } from 'lucide-react';
import { type FC, type ReactNode, useState } from 'react';

import GameCode from '@/components/GameCode';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import UserAvatar from '@/components/UserAvatar';
import useLeaveGame from '@/hooks/useLeaveGame';
import useMediaQuery, { DESKTOP } from '@/hooks/useMediaQuery';
import cn from '@/lib/cn';
import { firstName } from '@/lib/initials';
import { copyInvite, shareInvite } from '@/lib/invite';
import type { PlayerView } from '@/types/game';
import { type Mark, otherMark } from '@convex/rules';

const DOT = cn([
    'size-2.5 animate-wait-pulse rounded-full bg-circle motion-reduce:animate-none motion-reduce:opacity-70',
    'md:size-3'
]);

const WaitDots: FC = () => (
    <span
        aria-hidden="true"
        className="flex justify-center gap-2"
    >
        <span className={ DOT } />
        <span className={ cn(DOT, '[animation-delay:200ms]') } />
        <span className={ cn(DOT, '[animation-delay:400ms]') } />
    </span>
);

// Шапка лишається незатемненою й робочою, як на артбордах Waiting: затемнення починається під нею, діалог стоїть по центру решти екрана.
// Немодальні діалог і шторка свого затемнення не малюють, тому воно тут. Шторка — Sheet, а не vaul: vaul не передає modal у Radix
const Backdrop: FC = () => (
    <div
        aria-hidden="true"
        className={
            cn([
                'fixed inset-x-0 top-18 bottom-0 z-50 bg-overlay-drawer animate-in fade-in-0',
                'md:bg-overlay'
            ])
        }
    />
);

const preventDefault = (event: Event) => {
    event.preventDefault();
};

type WaitingForOpponentProps = {
    code: string,
    me: Mark,
    // Суперник, що щойно зайшов; null — ще чекаємо
    opponent: PlayerView | null,
    onGoToBoard: () => void
};

const markName = (mark: Mark) => (mark === 'circle' ? 'Circle' : 'Cross');

// Коло завжди ходить першим
const whoMovesFirst = (me: Mark, opponent: PlayerView) => (me === 'circle'
    ? 'You play Circle, so you move first.'
    : `You play ${ markName(me) }, so ${ firstName(opponent.name) } moves first.`);

// Одна дія за раз (аркуш Components): спершу «поділитися лінком», після нього кнопка стає вторинною «Copy again»,
// а коли суперник зайшов — вміст замінює «… joined» з кнопкою до поля. Сам діалог не закривається: без суперника гра не почнеться,
// вийти можна кнопкою «Cancel and leave» або через шапку
const WaitingForOpponent: FC<WaitingForOpponentProps> = ({ code, me, opponent, onGoToBoard }) => {
    const isDesktop = useMediaQuery(DESKTOP);
    const leaveGame = useLeaveGame(code);
    const [ shared, setShared ] = useState(false);

    // На десктопі лінк копіюється, на телефоні — системне «Поділитися»
    const share = async () => {
        if (await (isDesktop ? copyInvite(code) : shareInvite(code))) {
            setShared(true);
        }
    };

    const shareLabel = isDesktop
        ? { first: 'Copy invite link', again: 'Link copied. Copy again', icon: <Link2 /> }
        : { first: 'Share invite link', again: 'Link shared. Share again', icon: <Share2 /> };

    const title = opponent ? `${ opponent.name } joined` : 'Waiting for an opponent';

    const description = opponent
        ? whoMovesFirst(me, opponent)
        : `${ isDesktop ? 'Copy' : 'Share' } the invite link, or read out the game ID. The game starts when your friend joins.`;

    const waitingBody: ReactNode = (
        <>
            <div className="flex flex-col gap-2">
                <span className="text-sm leading-none font-medium text-label">Game ID</span>
                <GameCode code={ code } />
            </div>
            <div className="flex flex-col gap-2">
                <Button
                    variant={ shared ? 'secondary' : 'default' }
                    onClick={
                        () => {
                            void share();
                        }
                    }
                >
                    { shared ? <Check /> : shareLabel.icon }
                    { shared ? shareLabel.again : shareLabel.first }
                </Button>
                <Button
                    variant="ghost"
                    onClick={
                        () => {
                            void leaveGame('lobby');
                        }
                    }
                >
                    Cancel and leave
                </Button>
            </div>
        </>
    );

    const goToBoard: ReactNode = <Button onClick={ onGoToBoard }>Go to the board</Button>;

    const avatar: ReactNode = opponent && (
        <UserAvatar
            name={ opponent.name }
            avatar={ opponent.avatar }
            tone={ otherMark(me) }
            size="md"
        />
    );

    if (isDesktop) {
        return (
            <Dialog
                modal={ false }
                open
            >
                <DialogContent
                    showCloseButton={ false }
                    className="top-[calc(50%+2.25rem)] flex flex-col gap-6"
                    onEscapeKeyDown={ preventDefault }
                    onInteractOutside={ preventDefault }
                >
                    { opponent
                        ? (
                            <>
                                <div className="flex items-center gap-3">
                                    { avatar }
                                    <DialogTitle className="min-w-0 font-display text-title font-bold tracking-heading">{ title }</DialogTitle>
                                </div>
                                <DialogDescription role="status">{ description }</DialogDescription>
                                { goToBoard }
                            </>
                        )
                        : (
                            <>
                                <WaitDots />
                                <div className="flex flex-col gap-2">
                                    <DialogTitle className="font-display text-title font-bold tracking-heading">{ title }</DialogTitle>
                                    <DialogDescription>{ description }</DialogDescription>
                                </div>
                                { waitingBody }
                            </>
                        ) }
                </DialogContent>
                <Backdrop />
            </Dialog>
        );
    }

    return (
        <Sheet
            modal={ false }
            open
        >
            <SheetContent
                side="bottom"
                showCloseButton={ false }
                className="max-h-[80vh] gap-5 rounded-t-3xl px-5 pb-5 shadow-drawer"
                onOpenAutoFocus={ preventDefault }
                onEscapeKeyDown={ preventDefault }
                onInteractOutside={ preventDefault }
            >
                <span
                    aria-hidden="true"
                    className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-border"
                />
                { opponent
                    ? (
                        <>
                            <div className="flex items-center gap-3">
                                { avatar }
                                <SheetTitle className="min-w-0 font-display text-subtitle font-bold tracking-heading">{ title }</SheetTitle>
                            </div>
                            <SheetDescription
                                role="status"
                                className="text-base"
                            >
                                { description }
                            </SheetDescription>
                            { goToBoard }
                        </>
                    )
                    : (
                        <>
                            <WaitDots />
                            <div className="flex flex-col gap-2">
                                <SheetTitle className="font-display text-subtitle font-bold tracking-heading">{ title }</SheetTitle>
                                <SheetDescription className="text-base">{ description }</SheetDescription>
                            </div>
                            { waitingBody }
                        </>
                    ) }
            </SheetContent>
            <Backdrop />
        </Sheet>
    );
};

export default WaitingForOpponent;
