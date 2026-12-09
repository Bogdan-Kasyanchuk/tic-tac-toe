import { toast } from 'sonner';

export const inviteLink = (code: string) => `${ window.location.origin }/game/${ encodeURIComponent(code) }`;

// true — текст у буфері; false — браузер не дав скопіювати, і людина вже бачить toast з помилкою
export const copyText = async (text: string, success: string, description?: string): Promise<boolean> => {
    try {
        await navigator.clipboard.writeText(text);

        if (description) {
            toast.success(success, { description });
        } else {
            toast.success(success);
        }

        return true;
    } catch {
        toast.error('Could not copy. Select the text and copy it manually');

        return false;
    }
};

// Тексти toast-а — аркуш Components канвасу, секція Sonner
export const copyInvite = (code: string): Promise<boolean> => copyText(inviteLink(code), 'Link copied', 'Send it to a friend to start');

// Телефон: системне меню «Поділитися»; браузер без Web Share отримує копію лінка.
// false — людина закрила меню або копіювання не вдалося, лінк нікуди не пішов
export const shareInvite = async (code: string): Promise<boolean> => {
    const url = inviteLink(code);

    if (typeof navigator.share !== 'function') {
        return copyInvite(code);
    }

    try {
        await navigator.share({ title: 'Tic-Tac-Toe', text: 'Join my game of Tic-Tac-Toe', url });

        return true;
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
            return false;
        }

        return copyInvite(code);
    }
};
