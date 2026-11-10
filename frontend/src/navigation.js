// The pages a phone's tab bar offers first, of those a login can open.
const TAB_ORDER = ["/", "/tenants", "/payments", "/register", "/requests", "/rooms", "/occupancy"];

export function bottomTabs(items, limit = 4) {
	const byPath = new Map(items.map((item) => [item.to, item]));
	return TAB_ORDER.map((path) => byPath.get(path))
		.filter(Boolean)
		.slice(0, limit);
}

export function isActivePath(to, path) {
	return to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`);
}
