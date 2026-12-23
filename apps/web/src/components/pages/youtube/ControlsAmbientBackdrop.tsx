/** A theme wash without a second full-screen thumbnail decode and blur. */
export function ControlsAmbientBackdrop() {
    return (
        <div
            className="pointer-events-none absolute inset-0"
            style={{
                background:
                    'radial-gradient(ellipse at 55% 22%, hsl(var(--primary) / 0.13), transparent 64%)',
            }}
            aria-hidden
        />
    );
}
