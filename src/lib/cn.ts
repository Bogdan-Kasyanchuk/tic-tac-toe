import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Власні кеглі, інтервали, трекінг і тіні з @theme у src/index.css. Без цього tailwind-merge приймає `text-title` за колір:
// лишає поруч `text-lg` і викидає `text-foreground`. Новий --text-*, --leading-*, --tracking-* чи --shadow-* у темі — додати сюди
const twMerge = extendTailwindMerge({
    extend: {
        theme: {
            text: [ 'display', 'title', 'subtitle' ],
            leading: [ 'body', 'heading' ],
            tracking: [ 'title', 'heading', 'code' ],
            shadow: [ 'menu', 'dialog', 'drawer' ]
        }
    }
});

// Іменований експорт потрібен файлам shadcn/ui: вони імпортують `{ cn }` з аліасу utils
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export default cn;
