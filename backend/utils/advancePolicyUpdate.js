import storefrontSettingsModel from "../models/storefrontSettingsModel.js";
import { DEFAULT_COD_ADVANCE_PERCENT } from "./codAdvance.js";

// One-time update of the published policies for the 30% cash on delivery advance. It replaces exact sentences
// and nothing else, so contact details and any other wording the owner published are kept.
// The same wording is in docs/policy-content. After it has run, policies are edited only in the admin panel.
const COD_REFUND = "our support team will coordinate the appropriate refund method and necessary details with the customer.";
const DELIVERED = "- Orders already delivered cannot be treated as cancelled";
const STATUTORY = "Nothing in this section limits statutory cancellation or refund rights under applicable law.";
const GATEWAYS = "Online payments are processed through third-party payment gateways.";

export const ADVANCE_POLICY_EDITS = {
    shipping: [[
        "If Cash on Delivery is available, customers may pay for their orders at the time of delivery.",
        `If Cash on Delivery is available, an advance of **30% of the order total**, including shipping, must be paid online to confirm the order. The remaining 70% is paid in cash at the time of delivery.

- The exact advance and the balance are shown at checkout before you pay.
- The order is confirmed only after the advance is received. If it is not paid within the time shown at checkout, the order is not confirmed and the items are released.
- The advance is part of the order total. It is not an extra charge.

Please see our Return, Exchange & Refund Policy for when the advance is refunded.`
    ]],
    returns: [
        ["Last Updated: 13 December 2026", "Last Updated: 1 January 2027"],
        [
            `For Cash on Delivery orders, ${COD_REFUND}`,
            `For Cash on Delivery orders, the advance paid online will generally be refunded to the original payment method. For the balance paid in cash, ${COD_REFUND}`
        ],
        [
            DELIVERED,
            `- If a Cash on Delivery order is cancelled before dispatch, the advance will be refunded in full to the original payment method.\n${DELIVERED}`
        ],
        [
            STATUTORY,
            `### Advance on Cash on Delivery orders

Cash on Delivery orders are confirmed with an advance of 30% of the order total, paid online.

- **We cancel the order, or cannot deliver it for a reason that is not yours:** the advance is refunded in full.
- **You receive a damaged, defective or incorrect product and a refund is approved:** the advance and the cash you paid are both refunded.
- **You refuse the parcel without a problem with the product, or cannot be reached for delivery:** we deduct the actual courier charges for sending and returning the parcel, and refund the rest of the advance. We will share the amount deducted with you.

Refunds of the advance are generally initiated within 5–7 business days of the cancellation, or of the parcel returning to us.

${STATUTORY}`
        ]
    ],
    terms: [
        [
            GATEWAYS,
            `For Cash on Delivery orders, an advance of 30% of the order total, including shipping, must be paid online to confirm the order. The balance is paid in cash on delivery. The refund of this advance is explained in our Return & Refund Policy.\n\n${GATEWAYS}`
        ],
        [
            "An order is considered confirmed once the payment and order confirmation process has been successfully completed.",
            "An order is considered confirmed once the payment, or the advance for a Cash on Delivery order, and order confirmation process has been successfully completed."
        ]
    ]
};

// All or nothing: null when any sentence is missing or repeated, so the policies never contradict each other.
export const addAdvanceToPolicies = policies => {
    const updated = { ...policies };
    for (const [name, edits] of Object.entries(ADVANCE_POLICY_EDITS)) {
        for (const [from, to] of edits) {
            const parts = (updated[name] || "").split(from);
            if (parts.length !== 2) return null;
            updated[name] = parts.join(to);
        }
    }
    return updated;
};

export const applyAdvancePolicyUpdate = async () => {
    try {
        const settings = await storefrontSettingsModel.findOne({ key: "primary" }).lean();
        if (!settings || settings.advancePolicyUpdate) return "skipped";
        if ((settings.codAdvancePercent ?? DEFAULT_COD_ADVANCE_PERCENT) !== 30) return "skipped";
        const updated = addAdvanceToPolicies(settings.policies);
        if (!updated) return "skipped";
        // The marker is written with the text, so a later edit by the owner is never undone. The old text is kept
        // beside it. Matching on the policies just read means an edit saved meanwhile wins.
        const result = await storefrontSettingsModel.collection.updateOne(
            { _id: settings._id, advancePolicyUpdate: { $exists: false }, policies: settings.policies },
            {
                $set: {
                    ...Object.fromEntries(Object.keys(ADVANCE_POLICY_EDITS).map(name => [`policies.${name}`, updated[name]])),
                    advancePolicyUpdate: { at: new Date(), previous: settings.policies }
                }
            }
        );
        return result.modifiedCount === 1 ? "updated" : "skipped";
    } catch (error) {
        console.error("Policy update failed:", { name: error.name || "Error" });
        return "failed";
    }
};
