import { useQuery } from 'convex/react';
import { ArrowLeft, ChevronDown, Link2, LogOut } from 'lucide-react';
import type { FC } from 'react';

import GameCode from '@/components/GameCode';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import UserAvatar from '@/components/UserAvatar';
import type { LeaveIntent } from '@/hooks/useLeaveGame';
import { copyInvite } from '@/lib/invite';
import { api } from '@convex/_generated/api';
import type { Mark } from '@convex/rules';

type AccountMenuProps = {
    gameCode: string | null,
    // Колір аватара: у грі — позначка гравця, у лобі — нейтральний
    tone: Mark,
    onRequest: (intent: LeaveIntent) => void
};

const AccountMenu: FC<AccountMenuProps> = ({ gameCode, tone, onRequest }) => {
    const me = useQuery(api.users.me);
    const name = me?.name ?? '';

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                { /* Кнопка росте разом з іменем і не обрізає його: так на аркуші Long names */ }
                <Button
                    variant="secondary"
                    className="group h-11 gap-3 rounded-full bg-card pr-3 pl-2 text-base hover:border-border hover:bg-secondary active:border-border active:bg-accent active:scale-100"
                >
                    <UserAvatar
                        name={ name }
                        avatar={ me?.avatar ?? '' }
                        tone={ tone }
                        size="sm"
                    />
                    { name }
                    <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={ 8 }
                className="w-75"
            >
                { /* Ім'я й аватар уже на кнопці, тож угорі меню лише пошта */ }
                <DropdownMenuLabel
                    title={ me?.email }
                    className="h-10 truncate px-3 py-2.5 text-sm font-normal text-muted-foreground"
                >
                    { me?.email }
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="mt-0" />
                { gameCode && (
                    <>
                        { /* ID — лише для читання вголос; копіюють лінк пунктом нижче */ }
                        <div className="flex flex-col gap-2 px-3 pt-2 pb-3">
                            <DropdownMenuLabel className="p-0 text-sm leading-none font-medium text-muted-foreground">
                                Game ID
                            </DropdownMenuLabel>
                            <GameCode code={ gameCode } />
                        </div>
                        <DropdownMenuItem
                            onSelect={
                                () => {
                                    void copyInvite(gameCode);
                                }
                            }
                        >
                            <Link2 />
                            Copy invite link
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onSelect={
                                () => {
                                    onRequest('lobby');
                                }
                            }
                        >
                            <ArrowLeft />
                            Back to lobby
                        </DropdownMenuItem>
                    </>
                ) }
                <DropdownMenuItem
                    onSelect={
                        () => {
                            onRequest('signOut');
                        }
                    }
                >
                    <LogOut />
                    Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export default AccountMenu;
