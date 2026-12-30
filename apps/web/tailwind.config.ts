import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

export default {
    darkMode: ['class'],
    content: [
        './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
        './src/components/**/*.{js,ts,jsx,tsx,mdx}',
        './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['var(--font-paper-body)', 'ui-rounded', 'Arial', 'Helvetica', 'sans-serif'],
                display: ['var(--font-paper-display)', 'var(--font-paper-body)', 'cursive'],
                mono: ['var(--font-geist-mono)', 'ui-monospace', 'monospace'],
            },
            colors: {
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))',
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))',
                },
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))',
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))',
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))',
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))',
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))',
                },
                neon: {
                    pink: 'hsl(var(--neon-pink))',
                    cyan: 'hsl(var(--neon-cyan))',
                    violet: 'hsl(var(--neon-violet))',
                },
                paper: {
                    tomato: 'hsl(var(--paper-tomato))',
                    blue: 'hsl(var(--paper-blue))',
                    mustard: 'hsl(var(--paper-mustard))',
                    green: 'hsl(var(--paper-green))',
                    cream: 'hsl(var(--paper-cream))',
                    ink: 'hsl(var(--paper-ink))',
                },
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
                chart: {
                    '1': 'hsl(var(--chart-1))',
                    '2': 'hsl(var(--chart-2))',
                    '3': 'hsl(var(--chart-3))',
                    '4': 'hsl(var(--chart-4))',
                    '5': 'hsl(var(--chart-5))',
                },
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            keyframes: {
                'caret-blink': {
                    '0%,70%,100%': { opacity: '1' },
                    '20%,50%': { opacity: '0' },
                },
            },
            animation: {
                'caret-blink': 'caret-blink 1.25s ease-out infinite',
            },
        },
    },
    safelist: [...Array.from({ length: 96 }, (_, i) => `opacity-${i + 5}`)],
    plugins: [
        tailwindcssAnimate,
        ({ addVariant }) => {
            /** iPhone SE, landscape phones, Safari with visible browser chrome */
            addVariant('short-viewport', '@media (max-height: 680px)');
            /** Wide+short layout reflow only (not density scale): a living-room TV, or a phone
                on its side used as the big screen.
                Density uses root rem + tv-tokens height budget / dual-gate crush. */
            addVariant(
                'tv-wide-short',
                '@media (min-width: 960px) and (orientation: landscape), (min-width: 560px) and (max-height: 500px) and (orientation: landscape)',
            );
        },
    ],
} satisfies Config;
