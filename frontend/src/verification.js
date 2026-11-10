// Police verification: the list for a search, how urgent each row is, and how far along it all is.
const DAY = 86400000;
const daysBetween = (from, to) =>
	Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);
const DONE_LIMIT = 50; // the done list stops here, see verification.py

export function urgency(row, group, today) {
	if (group === "overdue")
		return {
			label: `${row.days_overdue} day${row.days_overdue === 1 ? "" : "s"} overdue`,
			tone: "bg-rose-100 text-rose-800",
		};
	if (group === "pending") {
		const left = daysBetween(today, row.due_on);
		return {
			label: left <= 0 ? "Due today" : left === 1 ? "Due tomorrow" : `Due in ${left} days`,
			tone: left <= 1 ? "bg-amber-200 text-amber-950" : "bg-amber-50 text-amber-800",
		};
	}
	if (group === "submitted")
		return row.waiting_days > 30
			? { label: `Waiting ${row.waiting_days} days`, tone: "bg-amber-200 text-amber-950" }
			: { label: "With the police", tone: "bg-sky-50 text-sky-800" };
	return row.police_verification === "Verified"
		? { label: "Verified", tone: "bg-emerald-50 text-emerald-800" }
		: { label: row.police_verification, tone: "bg-slate-100 text-slate-700" };
}

const ORDER = {
	overdue: (a, b) => b.days_overdue - a.days_overdue,
	pending: (a, b) => a.due_on.localeCompare(b.due_on),
	submitted: (a, b) => (b.waiting_days || 0) - (a.waiting_days || 0),
};
// A group's rows for a search, the most urgent first.
export function verificationRows(rows, group, search = "") {
	const query = search.trim().toLowerCase();
	const found = rows.filter(
		(r) =>
			!query ||
			[r.tenant_name, r.room, r.property, r.police_station, r.verification_reference].some(
				(value) =>
					String(value || "")
						.toLowerCase()
						.includes(query)
			)
	);
	return ORDER[group] ? [...found].sort(ORDER[group]) : found;
}

// Where the current tenants stand. Nothing when the done list is cut short: the count would be too.
export function verificationProgress(data) {
	if (data.done.length >= DONE_LIMIT) return null;
	const current = (rows) => rows.filter((r) => r.status === "Active");
	const parts = [
		{
			key: "verified",
			label: "Verified",
			tone: "bg-emerald-500",
			count: current(data.done).filter((r) => r.police_verification === "Verified").length,
		},
		{
			key: "submitted",
			label: "With the police",
			tone: "bg-sky-400",
			count: current(data.submitted).length,
		},
		{ key: "pending", label: "To submit", tone: "bg-amber-400", count: data.pending.length },
		{ key: "overdue", label: "Overdue", tone: "bg-rose-500", count: data.overdue.length },
	];
	const total = parts.reduce((sum, part) => sum + part.count, 0);
	if (!total) return null;
	return {
		total,
		verified: parts[0].count,
		percent: Math.round((parts[0].count / total) * 100),
		parts: parts.map((part) => ({ ...part, share: (part.count / total) * 100 })),
	};
}
