import Image from 'next/image';
import { memo } from 'react';

// Use the existing identity keys so saved profiles and older TV clients remain compatible.
export const characters = [
    ['🐯', 'Goldie', '/groove/avatars/0.webp'],
    ['🎤', 'Fifi Falsetto', '/groove/avatars/1.webp'],
    ['🥁', 'Fuzz', '/groove/avatars/2.webp'],
    ['🎸', 'Ribbit Ray', '/groove/avatars/3.webp'],
    ['⭐', 'Stella', '/groove/avatars/4.webp'],
    ['🎹', 'Bowie Bones', '/groove/avatars/5.webp'],
    ['🎷', 'Tom Aria', '/groove/avatars/6.webp'],
    ['🎺', 'Lil Boo', '/groove/avatars/7.webp'],
    ['🪩', 'Disco Snap', '/groove/avatars/8.webp'],
    ['🦄', 'Neon Nell', '/groove/avatars/9.webp'],
    ['🔥', 'Sizzle', '/groove/avatars/10.webp'],
    ['🌙', 'Luna Loop', '/groove/avatars/11.webp'],
] as const;

export function avatarFor(emoji?: string) {
    return characters.find(([key]) => key === emoji)?.[2];
}

export function SingerAvatar({ emoji, className }: { emoji: string; className: string }) {
    const src = avatarFor(emoji);
    return src ? (
        <Image
            width={240}
            height={240}
            unoptimized
            draggable={false}
            className={className}
            src={src}
            alt=""
        />
    ) : (
        <span aria-hidden>{emoji}</span>
    );
}

// Only the old and new selections need to update when a singer changes character.
const AvatarChoice = memo(function AvatarChoice({
    character,
    selected,
    choose,
}: {
    character: (typeof characters)[number];
    selected: boolean;
    choose: (emoji: string) => void;
}) {
    const [key, name, src] = character;
    return (
        <button
            type="button"
            onClick={() => choose(key)}
            aria-label={name}
            title={name}
            aria-pressed={selected}
        >
            <Image
                width={240}
                height={240}
                unoptimized
                loading="eager"
                src={src}
                alt=""
                draggable={false}
            />
        </button>
    );
});

export const AvatarGrid = memo(function AvatarGrid({
    value,
    choose,
    label,
}: {
    value: string;
    choose: (emoji: string) => void;
    label: string;
}) {
    const selected = characters.find(([key]) => key === value);
    return (
        <div className="house-picker" role="group" aria-label={label}>
            <div className="house-caption">
                <strong>{label}</strong>
                <span aria-live="polite">{selected?.[1]}</span>
            </div>
            <div className="house-choices">
                {characters.map((character) => (
                    <AvatarChoice
                        key={character[0]}
                        character={character}
                        selected={value === character[0]}
                        choose={choose}
                    />
                ))}
            </div>
        </div>
    );
});
