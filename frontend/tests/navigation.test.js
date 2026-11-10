import test from "node:test";
import assert from "node:assert/strict";
import { bottomTabs, isActivePath } from "../src/navigation.js";

const items = (...paths) => paths.map((to) => ({ to }));

test("the tab bar keeps the daily pages in order, and only those the login has", () => {
	const all = items(
		"/settings",
		"/payments",
		"/",
		"/rooms",
		"/tenants",
		"/register",
		"/requests"
	);
	assert.deepEqual(
		bottomTabs(all).map((i) => i.to),
		["/", "/tenants", "/payments", "/register"]
	);
	const cook = items("/", "/food", "/approvals");
	assert.deepEqual(
		bottomTabs(cook).map((i) => i.to),
		["/"]
	);
	const warden = items("/", "/rooms", "/requests", "/register");
	assert.deepEqual(
		bottomTabs(warden).map((i) => i.to),
		["/", "/register", "/requests", "/rooms"]
	);
});

test("home is active only on home, other pages also on their sub-pages", () => {
	assert.equal(isActivePath("/", "/"), true);
	assert.equal(isActivePath("/", "/tenants"), false);
	assert.equal(isActivePath("/tenants", "/tenants/292"), true);
	assert.equal(isActivePath("/tenants", "/tenants"), true);
	assert.equal(isActivePath("/rooms", "/roomsxyz"), false);
});
