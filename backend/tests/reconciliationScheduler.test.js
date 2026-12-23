import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { reconcileIntervalMs, startReconciliationScheduler } from "../utils/reconciliationScheduler.js";

test("payments are reconciled every 30 minutes unless configured otherwise", () => {
    assert.equal(reconcileIntervalMs(undefined), 30 * 60 * 1000);
    assert.equal(reconcileIntervalMs("45"), 45 * 60 * 1000);
    assert.equal(reconcileIntervalMs("1"), 5 * 60 * 1000);
    assert.equal(reconcileIntervalMs("0"), 0);
    assert.equal(reconcileIntervalMs("soon"), 30 * 60 * 1000);
});

test("the scheduler runs only while Razorpay is configured, never overlaps and survives errors", async () => {
    let configured = false;
    let release;
    let runs = 0;
    const logger = { error: mock.fn() };
    const scheduler = startReconciliationScheduler({
        intervalMs: 1000000, isConfigured: () => configured, logger,
        run: () => { runs += 1; return new Promise((resolve, reject) => { release = { resolve, reject }; }); }
    });
    await scheduler.tick();
    assert.equal(runs, 0);
    configured = true;
    const first = scheduler.tick();
    await scheduler.tick();
    assert.equal(runs, 1);
    release.reject(new Error("gateway down"));
    await first;
    assert.equal(logger.error.mock.callCount(), 1);
    const second = scheduler.tick();
    assert.equal(runs, 2);
    release.resolve();
    await second;
    scheduler.stop();
});

test("an interval of 0 turns the scheduler off", () => {
    assert.equal(startReconciliationScheduler({ intervalMs: 0, isConfigured: () => true, run: async () => {} }), null);
});
