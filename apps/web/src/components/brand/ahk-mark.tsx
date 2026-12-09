import type { CSSProperties } from 'react';

import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

type AhkMarkProps = {
    className?: string;
    style?: CSSProperties;
    /** Decorative by default; pass a label when the mark stands alone. */
    title?: string;
    /** Draw the letters in once on mount (CSS only; skipped with reduced motion). */
    animated?: boolean;
};

/**
 * Inline AHK monogram (same geometry as brand/ahk-mark.svg, without the blur filter so it
 * stays cheap on TV engines). Scale with width/height classes.
 */
export function AhkMark({ className, style, title, animated = false }: AhkMarkProps) {
    return (
        <svg
            viewBox="0 0 512 512"
            xmlns="http://www.w3.org/2000/svg"
            className={cn('h-10 w-10 shrink-0', animated && 'ahk-mark-draw', className)}
            style={style}
            role={title ? 'img' : undefined}
            aria-label={title}
            aria-hidden={title ? undefined : true}
        >
            {/* Torn tomato construction paper with cream letters (Paper Cutout look). */}
            <polygon
                points="20,34 140,8 270,26 390,6 500,30 488,180 506,330 490,494 360,476 230,504 110,480 14,496 30,340 8,190"
                fill="#E85D3F"
            />
            <g
                fill="none"
                stroke="#FFF8E8"
                strokeWidth="48"
                strokeLinejoin="round"
                strokeLinecap="round"
            >
                <path pathLength={1} d="M62 366 L118 150 L174 366 M86 292 L150 292" />
                <path pathLength={1} d="M226 146 V366 M318 146 V366 M226 256 H318" />
                <path pathLength={1} d="M372 146 V366 M450 150 L372 262 L450 366" />
            </g>
        </svg>
    );
}

type BrandLockupProps = {
    className?: string;
    markClassName?: string;
    /** `tv` uses larger type for the lobby on a 3 m viewing distance. */
    size?: 'default' | 'tv';
    /** Draw the mark in and fade the name up on mount. */
    animated?: boolean;
};

/**
 * Mark + full name. The mark already reads "AHK", so the name next to it is the long form
 * only (never "AHK" twice).
 */
export function BrandLockup({
    className,
    markClassName,
    size = 'default',
    animated = false,
}: BrandLockupProps) {
    const tv = size === 'tv';
    const words = BRAND.full.split(' ');
    const lastWord = words.pop();
    return (
        <div
            className={cn('flex items-center justify-center gap-3', className)}
            role="img"
            aria-label={BRAND.lockup}
        >
            <span className={cn('relative inline-flex', animated && 'ahk-mark-halo')}>
                <AhkMark
                    animated={animated}
                    className={cn(tv ? 'h-16 w-16' : 'h-11 w-11', markClassName)}
                />
            </span>
            <p
                className={cn(
                    'text-left font-display leading-none text-foreground',
                    tv ? 'text-4xl' : 'text-2xl',
                    animated && 'ahk-enter',
                )}
                style={animated ? ({ '--ahk-i': 2 } as CSSProperties) : undefined}
                aria-hidden
            >
                {words.join(' ')}
                <span className="paper-scribble block text-primary">{lastWord}</span>
            </p>
        </div>
    );
}
