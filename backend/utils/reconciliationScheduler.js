const MINUTE = 60 * 1000;
const DEFAULT_MINUTES = 30;
const MIN_MINUTES = 5;

// RECONCILIATION_INTERVAL_MINUTES: blank uses the default, 0 turns the schedule off.
export const reconcileIntervalMs = value => {
    const minutes = value === undefined || String(value).trim() === "" ? DEFAULT_MINUTES : Number(value);
    if (!Number.isFinite(minutes) || minutes < 0) return DEFAULT_MINUTES * MINUTE;
    return minutes === 0 ? 0 : Math.max(MIN_MINUTES, minutes) * MINUTE;
};

// Finds payments Razorpay captured but whose webhook never arrived. The database lease inside `run` keeps two
// server instances from working at once; this guard only stops one instance overlapping itself.
export const startReconciliationScheduler = ({ intervalMs, isConfigured, run, logger = console }) => {
    if (!intervalMs) return null;
    let running = false;
    const tick = async () => {
        if (running || !isConfigured()) return;
        running = true;
        try {
            await run();
        } catch (error) {
            logger.error("Scheduled reconciliation failed:", { name: error?.name || "Error" });
        } finally {
            running = false;
        }
    };
    const timer = setInterval(tick, intervalMs);
    timer.unref?.();
    return { tick, stop: () => clearInterval(timer) };
};
