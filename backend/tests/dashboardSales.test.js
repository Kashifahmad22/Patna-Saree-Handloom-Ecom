import assert from "node:assert/strict";
import test from "node:test";
import { SALE_MATCH } from "../controllers/dashboardController.js";

test("cancelled and returned orders are not counted as sales", () => {
    assert.deepEqual([...SALE_MATCH.status.$nin].sort(), ["Cancelled", "Returned"]);
});
