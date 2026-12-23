/**
 * Where the big-screen video goes. Nothing is ever drawn on top of it: the side panel and the
 * race track each get their own space and the video takes the largest 16:9 box that is left.
 *
 * Landscape (a TV or laptop): the panel is a column on the right that slides in when needed.
 * Portrait (a phone held upright): the video sits full width at the top and the panel fills the
 * space underneath, which would otherwise be empty.
 */
export const STAGE_RAIL_FRACTION = 0.28;
/** Portrait with no song loaded: share of the height the chat strip takes at the bottom. */
export const PORTRAIT_RAIL_FRACTION = 0.3;
/** Race track width as a share of the screen's short side. */
const BAND_FRACTION = 0.09;
/** Fight floor height as a share of the screen's short side. */
export const FLOOR_FRACTION = 0.2;
const VIDEO_RATIO = 9 / 16;

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface StageInsets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

export interface StageOptions {
    /** A song is loaded (portrait gives it a 16:9 box at the top). Default true. */
    hasVideo?: boolean;
    qr?: 'normal' | 'expanded';
    /** Safe-area insets (notch, home bar) to keep the video clear of. */
    insets?: Partial<StageInsets>;
    /**
     * Shape of the cheer game's space while it is on: 'loop' is the race track around the
     * video, 'floor' is the fight floor under it. Default 'loop'.
     */
    arena?: 'loop' | 'floor';
}

export interface StageLayout {
    /** Taller than wide: video on top, panel underneath. */
    portrait: boolean;
    /** The video box, in px. */
    video: Box;
    /** Scale of the video box against the full screen (landscape uses it as a transform). */
    scale: number;
    /** Width of the race track band around the video (0 when no race). */
    band: number;
    /** Centre line of the track (a rectangle around the video). */
    track: Box;
    /** Where the panel sits when it is open. */
    rail: Box;
    /** The fight floor under the video (zero height when there is no fight). */
    floor: Box;
}

export function isPortraitStage(width: number, height: number): boolean {
    return height > width;
}

function withTrack(video: Box, band: number): Box {
    const half = band / 2;
    return { x: video.x - half, y: video.y - half, w: video.w + band, h: video.h + band };
}

export function stageLayout(
    width: number,
    height: number,
    railOpen: boolean,
    raceOn: boolean,
    options: StageOptions = {},
): StageLayout {
    const fight = raceOn && options.arena === 'floor';
    const band = raceOn && !fight ? Math.round(Math.min(width, height) * BAND_FRACTION) : 0;
    const floorH = fight ? Math.round(Math.min(width, height) * FLOOR_FRACTION) : 0;
    if (isPortraitStage(width, height)) {
        return portraitLayout(width, height, railOpen, band, floorH, options);
    }
    // Safe-area edges (an iPad's home bar, a rounded corner) stay clear of the video.
    const { top = 0, right = 0, bottom = 0, left = 0 } = options.insets ?? {};
    const railW =
        width *
        (options.qr === 'expanded' ? 0.38 : options.qr === 'normal' ? 0.21 : STAGE_RAIL_FRACTION);
    const areaW = (railOpen ? width - railW : width - right) - left;
    const innerW = Math.max(1, areaW - band * 2);
    const innerH = Math.max(1, height - top - bottom - band * 2 - floorH);
    const scale = Math.min(innerW / width, innerH / height, 1);
    const w = width * scale;
    const h = height * scale;
    const video = { x: left + band + (innerW - w) / 2, y: top + band + (innerH - h) / 2, w, h };
    return {
        portrait: false,
        video,
        scale,
        band,
        track: withTrack(video, band),
        rail: { x: width - railW, y: 0, w: railW, h: height },
        floor: { x: left, y: height - bottom - floorH, w: Math.max(0, areaW), h: floorH },
    };
}

function portraitLayout(
    width: number,
    height: number,
    railOpen: boolean,
    band: number,
    floorH: number,
    { hasVideo = true, insets = {} }: StageOptions,
): StageLayout {
    const top = insets.top ?? 0;
    const left = insets.left ?? 0;
    const right = insets.right ?? 0;
    const innerW = Math.max(1, width - left - right - band * 2);
    const x = left + band;
    const y = top + band;
    let video: Box;
    let rail: Box;
    let floor: Box;
    if (hasVideo) {
        // Full-width 16:9 video on top, the fight floor (if any) under it; the panel always
        // has the rest of the screen.
        video = { x, y, w: innerW, h: innerW * VIDEO_RATIO };
        floor = { x: 0, y: video.y + video.h + band, w: width, h: floorH };
        const railY = Math.ceil(floor.y + floorH);
        rail = { x: 0, y: railY, w: width, h: Math.max(0, height - railY) };
    } else {
        // Idle screen (QR to join): it has fixed-size parts, so it is scaled whole (like the
        // landscape video) into the space above the chat strip.
        const railH = Math.round(height * PORTRAIT_RAIL_FRACTION);
        const bottom = railOpen ? railH : (insets.bottom ?? 0);
        floor = { x: 0, y: height - bottom - floorH, w: width, h: floorH };
        const availH = Math.max(1, height - bottom - floorH - y - band);
        const fit = Math.min(innerW / width, availH / height, 1);
        const w = width * fit;
        const h = height * fit;
        video = { x: x + (innerW - w) / 2, y: y + (availH - h) / 2, w, h };
        rail = { x: 0, y: height - railH, w: width, h: railH };
    }
    return {
        portrait: true,
        video,
        scale: Math.min(video.w / width, video.h / height, 1),
        band,
        track: withTrack(video, band),
        rail,
        floor,
    };
}
