import { create } from 'zustand';
import type { ArcadeTurn, ArcadeKey } from '@vkara/room';

export const useArcade = create<{
    enabled: boolean;
    turn: ArcadeTurn | null;
    deadline: number;
    input?: (key: ArcadeKey) => void;
}>(() => ({ enabled: false, turn: null, deadline: 0 }));

export function setTurn(turn: ArcadeTurn | null) {
    useArcade.setState({
        turn,
        deadline: turn ? Date.now() + turn.seconds * 1000 : 0,
        input: undefined,
    });
}
