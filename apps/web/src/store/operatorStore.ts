import { create } from 'zustand';

// UI state only. The server grants access to one connected socket.
export const useOperator = create<{ active: boolean; denied: boolean }>(() => ({
    active: false,
    denied: false,
}));
