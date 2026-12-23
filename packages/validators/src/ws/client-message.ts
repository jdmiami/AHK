import { z } from 'zod';

import { youtubeVideoSchema } from '../youtube/video';

const messageBaseSchema = z.object({
    id: z.string(),
    timestamp: z.number(),
    requiresAck: z.boolean().optional(),
    /** Client-generated anonymous device id (see apps/web/src/lib/device-id). Optional for backward compat. */
    deviceId: z.string().optional(),
});

const captionTrackSchema = z.object({
    languageCode: z.string(),
    displayName: z.string(),
    kind: z.string().optional(),
});

export const tvRoomRestoreSchema = z.object({
    videoQueue: z.array(youtubeVideoSchema),
    playingNow: youtubeVideoSchema.nullable(),
    isPlaying: z.boolean(),
    currentTime: z.number(),
    volume: z.number(),
    showQRInPlayer: z.boolean(),
    captionsEnabled: z.boolean(),
    captionsLanguage: z.string(),
    captionTracks: z.array(captionTrackSchema),
    captionTracksVideoId: z.string().nullable(),
    tiktokPhotoIndex: z.number(),
    tiktokPhotoMaxIndex: z.number(),
});

/**
 * Display-name schema shared between create/join/rejoin/setDisplayName.
 * Trim whitespace then cap length; `optional()` only for join/create messages.
 * The runtime guard in apps/api/src/modules/room/room-service.ts drops empty results
 * (so a whitespace-only `displayName` is treated as "use the auto-generated fallback").
 */
export const displayNameSchema = z.string().trim().max(40);

const withBase = <T extends z.ZodRawShape>(shape: T) => messageBaseSchema.extend(shape);

export const wsClientMessageSchema = z.discriminatedUnion('type', [
    withBase({ type: z.literal('ping') }),
    withBase({
        type: z.literal('createRoom'),
        tvKey: z.string().uuid().optional(),
        password: z.string().optional(),
        preferredRoomId: z.string().optional(),
        restore: tvRoomRestoreSchema.optional(),
        isTvClient: z.boolean().optional(),
        displayName: displayNameSchema.optional(),
        isAgent: z.boolean().optional(),
    }),
    withBase({
        type: z.literal('joinRoom'),
        roomId: z.string(),
        password: z.string().optional(),
        joinToken: z.string().optional(),
        isTvClient: z.boolean().optional(),
        displayName: displayNameSchema.optional(),
        isAgent: z.boolean().optional(),
    }),
    withBase({
        type: z.literal('reJoinRoom'),
        roomId: z.string(),
        password: z.string().optional(),
        joinToken: z.string().optional(),
        isTvClient: z.boolean().optional(),
        displayName: displayNameSchema.optional(),
        isAgent: z.boolean().optional(),
    }),
    withBase({ type: z.literal('leaveRoom') }),
    withBase({ type: z.literal('mintJoinToken') }),
    withBase({ type: z.literal('closeRoom') }),
    withBase({ type: z.literal('lockRoom') }),
    withBase({ type: z.literal('unlockRoom') }),
    withBase({ type: z.literal('claimHost') }),
    // `targetDeviceId` must not be named `deviceId` — base messages already use
    // `deviceId` for the acting client identity (see room-service handleMessage).
    withBase({
        type: z.literal('kickParticipant'),
        targetDeviceId: z.string().min(1).max(128),
    }),
    withBase({
        type: z.literal('promoteParticipant'),
        targetDeviceId: z.string().min(1).max(128),
    }),
    withBase({
        type: z.literal('demoteParticipant'),
        targetDeviceId: z.string().min(1).max(128),
    }),
    withBase({ type: z.literal('setDisplayName'), displayName: displayNameSchema }),
    withBase({ type: z.literal('sendMessage'), message: z.string() }),
    withBase({ type: z.literal('addVideo'), video: youtubeVideoSchema }),
    withBase({ type: z.literal('removeVideoFromQueue'), videoId: z.string() }),
    withBase({ type: z.literal('playNow'), video: youtubeVideoSchema }),
    withBase({ type: z.literal('nextVideo') }),
    withBase({ type: z.literal('setVolume'), volume: z.number() }),
    withBase({ type: z.literal('setShowQRInPlayer'), show: z.boolean() }),
    withBase({ type: z.literal('setCaptionsEnabled'), enabled: z.boolean() }),
    withBase({ type: z.literal('setCaptionsLanguage'), languageCode: z.string() }),
    withBase({
        type: z.literal('syncCaptionTracks'),
        videoId: z.string(),
        tracks: z.array(captionTrackSchema),
    }),
    withBase({ type: z.literal('replay') }),
    withBase({ type: z.literal('play') }),
    withBase({ type: z.literal('pause') }),
    withBase({ type: z.literal('seek'), time: z.number() }),
    /** Tempo for the playing song; `videoId` guards against stale taps after a song change. */
    withBase({
        type: z.literal('setTempo'),
        videoId: z.string().min(1),
        rate: z.number().finite(),
    }),
    /** Key in semitones for the playing song (audible when the laptop key engine is on). */
    withBase({
        type: z.literal('setKey'),
        videoId: z.string().min(1),
        semitones: z.number().finite(),
    }),
    /** Singer rotation: set this device's stage name / look / linked profile. */
    withBase({
        type: z.literal('updateSinger'),
        stageName: z.string().max(64).optional(),
        emoji: z.string().max(16).optional(),
        color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        profileId: z.string().max(64).nullable().optional(),
    }),
    /** Sit out (songs kept aside) or come back. */
    withBase({ type: z.literal('setSingerPaused'), paused: z.boolean() }),
    /** Let everyone waiting go first this round. */
    withBase({ type: z.literal('skipMyTurn') }),
    withBase({
        type: z.literal('operatorAccess'),
        roomId: z.string().regex(/^\d{4}$/),
        code: z.string().max(128).optional(),
    }),
    withBase({
        type: z.literal('manageSinger'),
        tvKey: z.string().uuid().optional(),
        action: z.enum(['skip', 'sitOut', 'resume', 'removeNext', 'remove', 'logout']),
        targetDeviceId: z.string().min(1).max(128),
        targetJoinedAt: z.number().int().nonnegative(),
        roomId: z.string().regex(/^\d{4}$/),
        nextVideoId: z.string().min(1).optional(),
    }),
    /** Party: a cheer emoji that pops on the big screen (checked against the allowed list on the server). */
    withBase({
        type: z.literal('arcadeAward'),
        cheerId: z.string().uuid(),
        tvKey: z.string().max(80).optional(),
    }),
    withBase({
        type: z.literal('arcadePlay'),
        ticket: z.string().uuid(),
        action: z.enum([
            'stack',
            'maze',
            'orbit',
            'fleet',
            'left',
            'right',
            'up',
            'down',
            'action',
            'pass',
        ]),
    }),
    withBase({
        type: z.literal('arcadeFinish'),
        ticket: z.string().uuid(),
        score: z.number().int().min(0).max(999999),
    }),
    withBase({ type: z.literal('sendReaction'), emoji: z.string().max(16) }),
    /** Party chat line (cleaned and shortened on the server). */
    withBase({ type: z.literal('sendChat'), text: z.string().max(1000) }),
    withBase({ type: z.literal('clearChat') }),
    /** Reported by the TV/laptop when its key engine starts or stops capturing audio. */
    withBase({ type: z.literal('setKeyEngineActive'), active: z.boolean() }),
    withBase({
        type: z.literal('syncPlaybackPosition'),
        time: z.number(),
        /** Must match `room.playingNow.id` so stale TV embed time cannot bleed after next/playNow. */
        videoId: z.string(),
        force: z.boolean().optional(),
    }),
    withBase({ type: z.literal('videoFinished') }),
    withBase({ type: z.literal('skipUnplayableVideo'), videoId: z.string() }),
    withBase({ type: z.literal('moveToTop'), videoId: z.string() }),
    withBase({ type: z.literal('shuffleQueue') }),
    withBase({ type: z.literal('clearQueue') }),
    withBase({ type: z.literal('clearHistory') }),
    withBase({ type: z.literal('addVideoAndMoveToTop'), video: youtubeVideoSchema }),
    withBase({ type: z.literal('importPlaylist'), playlistUrlOrId: z.string() }),
    withBase({
        type: z.literal('tiktokNavigatePhoto'),
        index: z.number().int().nonnegative(),
        videoId: z.string(),
    }),
    withBase({
        type: z.literal('syncTikTokPhotoIndex'),
        index: z.number().int().nonnegative(),
        maxIndex: z.number().int().nonnegative(),
        videoId: z.string(),
    }),
]);

export type ClientMessage = z.infer<typeof wsClientMessageSchema>;
export type TvRoomRestoreState = z.infer<typeof tvRoomRestoreSchema>;
