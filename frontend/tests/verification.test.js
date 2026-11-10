import test from "node:test";
import assert from "node:assert/strict";
import { urgency, verificationProgress, verificationRows } from "../src/verification.js";

const row = (values) => ({ status: "Active", tenant_name: "Asha Rao", room: "101", ...values });

test("urgency says how late, how soon or how long", () => {
	const today = "2026-11-10";
	assert.equal(urgency(row({ days_overdue: 1 }), "overdue").label, "1 day overdue");
	assert.equal(urgency(row({ days_overdue: 12 }), "overdue").label, "12 days overdue");
	assert.equal(urgency(row({ due_on: "2026-11-10" }), "pending", today).label, "Due today");
	assert.equal(urgency(row({ due_on: "2026-11-11" }), "pending", today).label, "Due tomorrow");
	assert.equal(urgency(row({ due_on: "2026-12-01" }), "pending", today).label, "Due in 21 days");
	assert.equal(urgency(row({ waiting_days: 30 }), "submitted").label, "With the police");
	assert.equal(urgency(row({ waiting_days: 31 }), "submitted").label, "Waiting 31 days");
	assert.equal(
		urgency(row({ police_verification: "Not Required" }), "done").label,
		"Not Required"
	);
});

test("search matches the tenant, room, building, station and acknowledgement number", () => {
	const rows = [
		row({ property: "Sunrise PG", verification_reference: "PS/8028" }),
		row({ tenant_name: "Imran", room: "L1", police_station: "Mico Layout" }),
	];
	const names = (search) => verificationRows(rows, "done", search).map((r) => r.tenant_name);
	assert.deepEqual(names(""), ["Asha Rao", "Imran"]);
	assert.deepEqual(names(" asha "), ["Asha Rao"]);
	assert.deepEqual(names("l1"), ["Imran"]);
	assert.deepEqual(names("sunrise"), ["Asha Rao"]);
	assert.deepEqual(names("mico"), ["Imran"]);
	assert.deepEqual(names("8028"), ["Asha Rao"]);
	assert.deepEqual(names("nobody"), []);
});

test("the most urgent come first, and the list given is left as it was", () => {
	const overdue = [row({ days_overdue: 2 }), row({ days_overdue: 9 })];
	assert.deepEqual(
		verificationRows(overdue, "overdue").map((r) => r.days_overdue),
		[9, 2]
	);
	assert.equal(overdue[0].days_overdue, 2);
	const pending = [row({ due_on: "2026-11-14" }), row({ due_on: "2026-11-11" })];
	assert.equal(verificationRows(pending, "pending")[0].due_on, "2026-11-11");
	const waiting = [row({ waiting_days: null }), row({ waiting_days: 40 })];
	assert.equal(verificationRows(waiting, "submitted")[0].waiting_days, 40);
});

test("progress counts current tenants only, and leaves out those not required", () => {
	const data = {
		overdue: [row({})],
		pending: [row({})],
		submitted: [row({}), row({ status: "Vacated" })],
		done: [
			row({ police_verification: "Verified" }),
			row({ police_verification: "Verified" }),
			row({ police_verification: "Verified", status: "Vacated" }),
			row({ police_verification: "Not Required" }),
		],
	};
	const progress = verificationProgress(data);
	assert.deepEqual([progress.verified, progress.total, progress.percent], [2, 5, 40]);
	assert.deepEqual(
		progress.parts.map((p) => p.count),
		[2, 1, 1, 1]
	);
	assert.equal(Math.round(progress.parts.reduce((sum, p) => sum + p.share, 0)), 100);
});

test("no progress when there is nothing to count or the done list is cut short", () => {
	const empty = { overdue: [], pending: [], submitted: [], done: [] };
	assert.equal(verificationProgress(empty), null);
	const full = {
		...empty,
		done: Array.from({ length: 50 }, () => row({ police_verification: "Verified" })),
	};
	assert.equal(verificationProgress(full), null);
});
