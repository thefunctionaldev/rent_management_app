import test from "node:test";
import assert from "node:assert/strict";
import { addDate, dayBeds, dayParts, occupancyCell, occupancySegments } from "../src/occupancy.js";
const bed = { room: { status: "Available" } };
const stay = {
	allotment_date: "2026-11-01",
	status: "Active",
	expected_vacate_date: "2026-11-10",
	tenant: "T1",
	tenant_name: "Asha",
};
test("notice never releases a bed until an actual vacate", () => {
	assert.equal(occupancyCell(bed, "2026-11-10", [stay]).notice, true);
	assert.equal(occupancyCell(bed, "2026-11-11", [stay]).tenant, "T1");
});
test("move-in and move-out are inclusive; future stays do not occupy earlier dates", () => {
	const s = { ...stay, status: "Vacated", vacate_date: "2026-11-10" };
	assert.equal(occupancyCell(bed, "2026-10-31", [s]).label, "Unallotted");
	assert.equal(occupancyCell(bed, "2026-11-01", [s]).tenant, "T1");
	assert.equal(occupancyCell(bed, "2026-11-10", [s]).tenant, "T1");
	assert.equal(occupancyCell(bed, "2026-11-11", [s]).label, "Unallotted");
});
test("overlaps are conflicts, and unavailable rooms never show unallotted", () => {
	assert.match(occupancyCell(bed, "2026-11-02", [stay, stay]).label, /Conflict/);
	for (const status of ["Reserved", "Under Renovation"])
		assert.equal(occupancyCell({ room: { status } }, "2026-11-02", []).label, status);
});
const range = (from, n) => Array.from({ length: n }, (_, i) => addDate(from, i));
test("a stay is one bar, and a notice day is marked without ending the stay", () => {
	const segments = occupancySegments(bed, range("2026-10-30", 14), [stay]);
	assert.deepEqual(
		segments.map((s) => [s.kind, s.start, s.end, s.span]),
		[
			["free", "2026-10-30", "2026-10-31", 2],
			["occupied", "2026-11-01", "2026-11-09", 9],
			["notice", "2026-11-10", "2026-11-10", 1],
			["occupied", "2026-11-11", "2026-11-12", 2],
		]
	);
});
test("back-to-back tenants are separate bars, and bars cover every day", () => {
	const first = { ...stay, status: "Vacated", vacate_date: "2026-11-03", expected_vacate_date: "" };
	const next = { ...first, allotment_date: "2026-11-04", vacate_date: "", tenant: "T2", status: "Active" };
	const days = range("2026-11-01", 6);
	const segments = occupancySegments(bed, days, [first, next]);
	assert.deepEqual(segments.map((s) => s.tenant), ["T1", "T2"]);
	assert.equal(segments.reduce((sum, s) => sum + s.span, 0), days.length);
});
test("day labels don't drift with the browser's timezone", () => {
	assert.deepEqual(dayParts("2026-11-07"), { weekday: "Sat", date: 7, month: "Nov", weekend: true });
	assert.equal(dayParts("2026-11-09").weekend, false);
});
test("a day's beds carry that day's status, and a notice bed is still occupied", () => {
	const beds = [
		{ key: "A:1", room: { status: "Available" } },
		{ key: "A:2", room: { status: "Available" } },
		{ key: "B:1", room: { status: "Reserved" } },
	];
	const staysByBed = { "A:1": [stay] };
	const on = (day) => dayBeds(beds, day, staysByBed).map((row) => row.status);
	assert.deepEqual(on("2026-10-31"), ["Unallotted", "Unallotted", "Reserved"]);
	assert.deepEqual(on("2026-11-05"), ["Occupied", "Unallotted", "Reserved"]);
	assert.deepEqual(on("2026-11-10"), ["Expected move-out", "Unallotted", "Reserved"]);
	assert.equal(dayBeds(beds, "2026-11-10", staysByBed)[0].cell.tenant, "T1");
});
test("date arithmetic crosses leap day and year end without timezone drift", () => {
	assert.equal(addDate("2028-02-28", 1), "2028-02-29");
	assert.equal(addDate("2026-12-31", 1), "2027-01-01");
	assert.equal(addDate("", 1), "");
});
