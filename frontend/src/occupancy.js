// ISO calendar dates are compared as dates, without browser timezone conversions.
export function addDate(day, offset) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return "";
	const value = new Date(`${day}T12:00:00Z`);
	value.setUTCDate(value.getUTCDate() + offset);
	return value.toISOString().slice(0, 10);
}
export function dayParts(day) {
	const value = new Date(`${day}T12:00:00Z`);
	const format = (options) => value.toLocaleDateString("en-IN", { timeZone: "UTC", ...options });
	return {
		weekday: format({ weekday: "short" }),
		date: value.getUTCDate(),
		month: format({ month: "short" }),
		weekend: [0, 6].includes(value.getUTCDay()),
	};
}
export function occupancyCell(bed, day, stays) {
	const matches = stays.filter(
		(s) =>
			s.allotment_date <= day &&
			(s.status === "Active" ||
				(s.status === "Vacated" && (!s.vacate_date || s.vacate_date >= day)))
	);
	if (matches.length > 1)
		return {
			kind: "conflict",
			label: "Conflict — review stays",
			tone: "bg-rose-600 text-white",
		};
	const stay = matches[0];
	if (stay)
		return {
			kind: stay.expected_vacate_date === day ? "notice" : "occupied",
			label: stay.tenant_name || "Occupied",
			tenant: stay.tenant,
			notice: stay.expected_vacate_date === day,
			tone:
				stay.expected_vacate_date === day
					? "bg-amber-300 text-amber-950"
					: "bg-brand-100 text-brand-900 hover:bg-brand-200",
		};
	if (["Under Renovation", "Reserved"].includes(bed.room.status))
		return { kind: "blocked", label: bed.room.status, tone: "bg-slate-200 text-slate-700" };
	return {
		kind: "free",
		label: "Unallotted",
		tone: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
	};
}
// A bed's days as bars: neighbouring days with the same status become one.
export function occupancySegments(bed, days, stays) {
	const segments = [];
	for (const day of days) {
		const cell = occupancyCell(bed, day, stays);
		const last = segments[segments.length - 1];
		if (last && last.kind === cell.kind && last.tenant === cell.tenant) {
			last.span += 1;
			last.end = day;
		} else segments.push({ ...cell, start: day, end: day, span: 1 });
	}
	return segments;
}
const STATUS = { occupied: "Occupied", notice: "Expected move-out", free: "Unallotted" };
// Every bed on one day, with its status in words.
export function dayBeds(beds, day, staysByBed) {
	return beds.map((bed) => {
		const cell = occupancyCell(bed, day, staysByBed[bed.key] || []);
		return { ...bed, cell, status: STATUS[cell.kind] || cell.label };
	});
}
