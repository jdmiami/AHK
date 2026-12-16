'use client';

import { useState, type ReactNode } from 'react';

import { useI18n } from '@/locales/client';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export type VideoListAction = {
    id: string;
    label: string;
    buttonText?: string;
    icon: ReactNode;
    onClick: () => void;
    tone?: 'default' | 'outline' | 'success' | 'priority' | 'destructive';
    confirmMode?: boolean;
    confirmContent?: ReactNode;
    className?: string;
};

type VideoListActionBarProps = {
    actions: VideoListAction[];
    className?: string;
};

const toneClasses = {
    default:
        'border-transparent bg-secondary text-foreground hover:bg-secondary/80 active:bg-secondary/70',
    outline:
        'border-foreground/60 bg-card text-foreground hover:bg-accent/60 active:bg-accent',
    success:
        'border-transparent bg-paper-green text-paper-ink hover:brightness-105 active:brightness-95',
    priority:
        'border-transparent bg-paper-mustard text-paper-ink hover:brightness-105 active:brightness-95',
    destructive:
        'border-destructive/70 bg-destructive/25 text-destructive hover:bg-destructive/35 active:bg-destructive/40',
} as const;

function ActionChip({
    label,
    buttonText,
    icon,
    tone = 'default',
    confirmMode,
    confirmContent,
    onClick,
    className,
}: Omit<VideoListAction, 'id'>) {
    const t = useI18n();
    const [open, setOpen] = useState(false);

    const face = buttonText ?? label;

    const chipButton = (
        <button
            type="button"
            onClick={(e) => {
                e.stopPropagation();
                if (!confirmMode) onClick();
            }}
            className={cn(
                'paper-wobble flex h-9 min-h-9 w-full min-w-0 items-center justify-center gap-1 border-2 px-1.5',
                'text-[11px] font-extrabold leading-none shadow-[var(--ahk-glow-drop)] transition-[filter,transform] active:translate-x-px active:translate-y-px active:shadow-none sm:text-xs',
                'touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                toneClasses[tone],
                className,
            )}
        >
            <span className="shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-4 sm:[&_svg]:w-4">
                {icon}
            </span>
            <span className="truncate">{face}</span>
        </button>
    );

    if (confirmMode) {
        return (
            <div className="min-w-0 w-full">
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>{chipButton}</PopoverTrigger>
                    <PopoverContent className="w-auto max-w-[min(100vw-2rem,20rem)] p-0" side="top">
                        <div className="grid gap-3 p-3">
                            <div className="text-sm">{confirmContent}</div>
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setOpen(false)}
                                >
                                    {t('cancel')}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                        setOpen(false);
                                        onClick();
                                    }}
                                >
                                    {t('confirm')}
                                </Button>
                            </div>
                        </div>
                    </PopoverContent>
                </Popover>
            </div>
        );
    }

    return <div className="min-w-0 w-full">{chipButton}</div>;
}

/** Compact action chips in the metadata column — not full-screen bars. */
export function VideoListActionBar({ actions, className }: VideoListActionBarProps) {
    if (actions.length === 0) return null;

    const isPair = actions.length === 2;
    const isTriple = actions.length === 3;

    return (
        <div
            className={cn(
                'w-full min-w-0 gap-1.5',
                isPair && 'grid grid-cols-2',
                isTriple && 'grid grid-cols-3',
                !isPair &&
                    !isTriple &&
                    actions.length > 1 &&
                    'flex overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                className,
            )}
            role="group"
        >
            {actions.map((action) => (
                <div
                    key={action.id}
                    className={cn(
                        isPair || isTriple ? 'min-w-0' : 'min-w-[4.75rem] shrink-0 flex-1 basis-0',
                    )}
                >
                    <ActionChip {...action} />
                </div>
            ))}
        </div>
    );
}
