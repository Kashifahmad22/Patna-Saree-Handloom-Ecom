import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import complaintModel from "../models/complaintModel.js";
import { adminListComplaints, adminUpdateComplaint, createComplaint, trackComplaint } from "../controllers/complaintController.js";
import { buildComplaintEmail, complaintDeadlines, createTicket } from "../utils/complaints.js";
import { emailProvider } from "../utils/notifications/index.js";
import storefrontSettingsModel from "../models/storefrontSettingsModel.js";

const HOUR = 60 * 60 * 1000;
const body = { name: " Asha Devi ", email: "Asha@Example.IN", phone: "98765 43210", topic: "delivery", orderReference: "psh-e5f601234abc", message: "My parcel has not arrived after twenty days." };
let sent;
const call = async (handler, req) => {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } };
    await handler({ body: {}, query: {}, params: {}, ...req }, res);
    await new Promise(resolve => setImmediate(resolve));
    return res;
};
beforeEach(() => {
    sent = [];
    mock.method(console, "error", () => {});
    mock.method(storefrontSettingsModel, "findOne", () => ({ lean: async () => ({ support: { email: "help@example.in" } }) }));
    mock.method(emailProvider, "isConfigured", () => true);
    mock.method(emailProvider, "send", async mail => { sent.push(mail); return {}; });
    mock.method(complaintModel, "updateOne", async () => ({}));
});
afterEach(() => mock.restoreAll());
const storing = () => {
    const created = [];
    mock.method(complaintModel, "create", async doc => { const saved = { _id: "c1", status: "received", history: [], createdAt: new Date(), ...doc }; created.push(saved); return saved; });
    return created;
};

test("tickets are random, readable and unique enough", () => {
    const tickets = new Set(Array.from({ length: 500 }, createTicket));
    assert.equal(tickets.size, 500);
    for (const ticket of tickets) assert.match(ticket, /^PSH-C-[2-9A-HJ-NP-Z]{8}$/);
});

test("the promise dates are 48 hours and one calendar month, without skipping a short month", () => {
    const { acknowledgeBy, resolveBy } = complaintDeadlines(new Date("2027-01-31T10:00:00Z"));
    assert.equal(acknowledgeBy.toISOString(), "2027-02-02T10:00:00.000Z");
    assert.equal(resolveBy.toISOString(), "2027-02-28T10:00:00.000Z");
});

test("a complaint is saved with a ticket, shown back as recorded, and a copy is emailed to the customer and the store", async () => {
    const created = storing();
    const res = await call(createComplaint, { body });
    assert.equal(res.statusCode, 201);
    assert.equal(created[0].email, "asha@example.in");
    assert.equal(created[0].name, "Asha Devi");
    assert.equal(created[0].orderReference, "PSH-E5F601234ABC");
    assert.equal(res.body.complaint.ticket, created[0].ticket);
    assert.equal(res.body.complaint.message, body.message);
    assert.equal(res.body.emailed, true);
    assert.deepEqual(sent.map(mail => mail.to), ["asha@example.in", "help@example.in"]);
    for (const mail of sent) { assert.match(mail.text, new RegExp(created[0].ticket)); assert.match(mail.text, /has not arrived/); }
});

test("the complaint still counts when email fails, and the customer is told no copy was sent", async () => {
    storing();
    emailProvider.send.mock.mockImplementation(async () => { throw new Error("down"); });
    const res = await call(createComplaint, { body });
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.emailed, false);
});

test("incomplete or unsafe complaints are refused", async () => {
    const created = storing();
    for (const bad of [{ name: "" }, { email: "nope" }, { email: { $gt: "" } }, { phone: "12" }, { topic: "constructor" }, { message: "short" }, { message: "x".repeat(2001) }, { orderReference: "<script>" }]) {
        assert.equal((await call(createComplaint, { body: { ...body, ...bad } })).statusCode, 400, JSON.stringify(bad));
    }
    assert.equal(created.length, 0);
    assert.equal((await call(createComplaint, { body: { ...body, phone: "", orderReference: "" } })).statusCode, 201, "phone and order number are optional");
});

test("tracking needs both the ticket and the email, and never shows internal data", async () => {
    let filter;
    mock.method(complaintModel, "findOne", value => { filter = value; return { lean: async () => ({ _id: "secret", ticket: "PSH-C-ABCDEFGH", status: "in_progress", topic: "delivery", message: "m", createdAt: new Date(), phone: "1", history: [{ status: "in_progress", reply: "We called the courier.", at: new Date() }] }) }; });
    const res = await call(trackComplaint, { body: { ticket: " psh-c-abcdefgh ", email: "ASHA@example.in" } });
    assert.deepEqual(filter, { ticket: "PSH-C-ABCDEFGH", email: "asha@example.in" });
    assert.equal(res.body.complaint.updates[0].reply, "We called the courier.");
    assert.doesNotMatch(JSON.stringify(res.body), /secret|phone/);
    for (const bad of [{}, { ticket: "x", email: { $ne: "" } }, { ticket: ["a"], email: "a@b.in" }]) assert.equal((await call(trackComplaint, { body: bad })).statusCode, 400);
    complaintModel.findOne.mock.mockImplementation(() => ({ lean: async () => null }));
    assert.equal((await call(trackComplaint, { body: { ticket: "PSH-C-ABCDEFGH", email: "b@b.in" } })).statusCode, 404);
});

test("the store replies, the customer is emailed, and resolving needs a reply", async () => {
    const stored = { _id: "665f1c2e8f1b2c0012345678", ticket: "PSH-C-ABCDEFGH", email: "asha@example.in", name: "Asha", status: "received", message: "m", topic: "other", history: [], createdAt: new Date(), save: async () => {} };
    mock.method(complaintModel, "findById", async () => stored);
    const params = { id: stored._id };
    assert.equal((await call(adminUpdateComplaint, { params, body: { status: "resolved", reply: "" } })).statusCode, 400);
    assert.equal((await call(adminUpdateComplaint, { params, body: { status: "hidden", reply: "hello there" } })).statusCode, 400);
    const res = await call(adminUpdateComplaint, { params, body: { status: "resolved", reply: "We refunded you today." } });
    assert.equal(res.statusCode, 200);
    assert.equal(stored.status, "resolved");
    assert.equal(stored.history.at(-1).reply, "We refunded you today.");
    assert.equal(sent[0].to, "asha@example.in");
    assert.match(sent[0].text, /We refunded you today/);
    assert.equal((await call(adminUpdateComplaint, { params: { id: "x" }, body: {} })).statusCode, 404);
});

test("the admin list marks what is overdue", async () => {
    const row = (status, hours, extra) => ({ _id: `${status}${hours}`, ticket: "T", status, createdAt: new Date(Date.now() - hours * HOUR), history: [], ...extra });
    mock.method(complaintModel, "find", () => ({ sort() { return this; }, skip() { return this; }, limit() { return this; }, lean: async () => [row("received", 49), row("received", 2), row("in_progress", 24 * 40), row("resolved", 24 * 40)] }));
    mock.method(complaintModel, "aggregate", async () => [{ _id: "received", count: 2 }]);
    mock.method(complaintModel, "countDocuments", async () => 4);
    const res = await call(adminListComplaints, { query: {} });
    assert.deepEqual(res.body.complaints.map(item => item.overdue), ["reply", "", "resolve", ""]);
});

test("customer text is escaped in the email", () => {
    const mail = buildComplaintEmail({ ticket: "PSH-C-ABCDEFGH", name: "<b>", message: "<img src=x>", topic: "other", createdAt: new Date() }, { brandName: "PSH", siteUrl: "https://s.test" });
    assert.doesNotMatch(mail.html, /<img|<b>/);
    assert.match(mail.text, /48 hours/);
});
