<template>
	<div v-if="boot.loaded" class="manager-shell min-h-screen lg:pl-64">
		<a href="#main-content" class="skip-link">Skip to content</a>
		<!-- sidebar -->
		<Transition
			enter-active-class="duration-200"
			enter-from-class="opacity-0"
			leave-active-class="duration-150"
			leave-to-class="opacity-0"
		>
			<div
				v-if="menuOpen"
				class="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
				@click="menuOpen = false"
			/>
		</Transition>
		<aside
			id="primary-navigation"
			aria-label="Primary navigation"
			class="manager-sidebar fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200/80 bg-white transition-transform duration-200 lg:translate-x-0"
			:class="menuOpen ? 'translate-x-0' : '-translate-x-full'"
		>
			<div class="flex h-20 items-center gap-3 px-5">
				<img :src="logo" alt="" class="size-8" />
				<div class="leading-tight">
					<p class="text-sm font-semibold text-slate-900">Rent Management</p>
					<p class="text-xs text-slate-500">Property console</p>
				</div>
				<button
					class="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
					aria-label="Close navigation"
					@click="menuOpen = false"
				>
					<X class="size-5" />
				</button>
			</div>

			<div v-if="canUse(['rooms', 'payments'])" class="px-3 pb-2">
				<QuickSearch />
			</div>

			<div v-if="buildings.length > 1" class="px-3 pt-1">
				<label class="relative block">
					<Building2
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
					/>
					<select
						:value="ui.property"
						class="input pl-9 font-medium"
						aria-label="Building"
						@change="setProperty($event.target.value)"
					>
						<option value="">All buildings</option>
						<option v-for="b in buildings" :key="b.name" :value="b.name">
							{{ b.name }}
						</option>
					</select>
				</label>
			</div>

			<nav aria-label="Main" class="flex-1 space-y-4 overflow-y-auto px-3 py-4">
				<div v-for="group in nav" :key="group.label">
					<button
						type="button"
						class="flex w-full items-center justify-between rounded-md px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase hover:text-slate-700"
						:aria-expanded="isOpen(group)"
						@click="toggleGroup(group.label)"
					>
						{{ $t(group.label) }}
						<ChevronDown
							class="size-3.5 transition-transform"
							:class="isOpen(group) ? '' : '-rotate-90'"
						/>
					</button>
					<RouterLink
						v-for="item in isOpen(group) ? group.items : []"
						:key="item.to"
						:to="item.to"
						class="nav-item group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
						active-class="!bg-brand-600 !text-white"
						@click="menuOpen = false"
					>
						<component
							:is="item.icon"
							class="size-[18px] shrink-0"
							:stroke-width="1.8"
						/>
						{{ $t(item.label) }}
						<span
							v-if="item.badge"
							class="ml-auto rounded-full bg-brand-600 px-1.5 text-[11px] leading-5 font-semibold text-white"
							>{{ item.badge }}</span
						>
					</RouterLink>
				</div>
			</nav>

			<div class="border-t border-slate-100 p-3">
				<LanguageSwitcher />
				<RouterLink
					v-if="!pwa.installed && (pwa.installPrompt || isIOS)"
					:to="boot.access ? '/#this-phone' : '/settings#this-phone'"
					class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
					@click="menuOpen = false"
				>
					<Smartphone class="size-4" /> Install the app
				</RouterLink>
				<a
					v-if="!boot.access"
					href="/app/tenant-space-allotment"
					class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
				>
					<ExternalLink class="size-4" /> Open Desk
				</a>
				<div class="mt-1 flex items-center gap-3 rounded-lg px-3 py-2">
					<Avatar :name="boot.full_name" :image="boot.user_image" size="sm" />
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-medium text-slate-900">
							{{ boot.full_name }}
						</p>
						<p class="truncate text-xs text-slate-500">{{ boot.user }}</p>
					</div>
					<button
						class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
						title="Log out"
						aria-label="Log out"
						@click="logout"
					>
						<LogOut class="size-4" />
					</button>
				</div>
			</div>
		</aside>

		<!-- mobile top bar -->
		<header
			class="mobile-bar sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur lg:hidden"
		>
			<button
				class="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
				aria-label="Open navigation"
				aria-controls="primary-navigation"
				:aria-expanded="menuOpen"
				@click="menuOpen = true"
			>
				<Menu class="size-5" />
			</button>
			<img :src="logo" alt="" class="size-7" />
			<p class="flex-1 text-sm font-semibold">{{ $t(currentPage) }}</p>
			<QuickSearch v-if="canUse(['rooms', 'payments'])" compact />
		</header>

		<div class="workspace-bar hidden lg:flex">
			<div class="flex min-w-0 items-center gap-3">
				<span class="text-sm text-slate-500">Workspace</span>
				<span aria-hidden="true" class="text-slate-300">/</span>
				<span class="truncate text-sm font-semibold">{{ $t(currentPage) }}</span>
			</div>
			<span class="flex items-center gap-2 text-sm text-slate-600"
				><Building2 class="size-4" />{{ ui.property || "All buildings" }}</span
			>
		</div>

		<main
			id="main-content"
			tabindex="-1"
			class="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:py-8"
		>
			<OfflineBanner />
			<!-- a calm reminder only on the home page; one that needs action on every page -->
			<div
				v-if="
					banner &&
					!boot.access &&
					$route.name !== 'billing' &&
					(banner.tone !== 'sky' || $route.path === '/')
				"
				class="mb-4 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs sm:text-sm"
				:class="bannerTones[banner.tone]"
			>
				<p class="flex min-w-0 items-center gap-2">
					<component :is="banner.icon" class="size-4 shrink-0" />{{ banner.text }}
				</p>
				<RouterLink
					to="/billing"
					class="shrink-0 font-semibold whitespace-nowrap underline"
				>
					{{ banner.cta }}
				</RouterLink>
			</div>
			<RouterView v-slot="{ Component }">
				<Transition
					mode="out-in"
					enter-active-class="duration-150 ease-out"
					enter-from-class="opacity-0 translate-y-1"
					leave-active-class="duration-100"
					leave-to-class="opacity-0"
				>
					<component :is="Component" :key="$route.fullPath" />
				</Transition>
			</RouterView>
		</main>

		<!-- phones: the daily pages one tap away, everything else under More -->
		<nav
			aria-label="Quick"
			class="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
		>
			<div class="grid" :style="{ gridTemplateColumns: `repeat(${tabs.length + 1}, 1fr)` }">
				<RouterLink
					v-for="tab in tabs"
					:key="tab.to"
					:to="tab.to"
					class="relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium"
					:class="
						isActivePath(tab.to, $route.path) ? 'text-brand-700' : 'text-slate-500'
					"
					:aria-current="isActivePath(tab.to, $route.path) ? 'page' : undefined"
				>
					<component :is="tab.icon" class="size-5" :stroke-width="1.8" />
					<span class="max-w-full truncate px-1">{{ $t(tab.short || tab.label) }}</span>
					<span
						v-if="tab.badge"
						class="absolute top-1.5 left-1/2 ml-2 size-2 rounded-full bg-brand-600"
						aria-hidden="true"
					/>
				</RouterLink>
				<button
					type="button"
					class="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500"
					aria-controls="primary-navigation"
					:aria-expanded="menuOpen"
					@click="menuOpen = true"
				>
					<Menu class="size-5" :stroke-width="1.8" />
					{{ $t("More") }}
				</button>
			</div>
		</nav>

		<component
			:is="dialogs[dialog.name]"
			v-if="dialog.name"
			v-bind="dialog.props"
			@close="closeDialog"
		/>
		<Toasts />
		<InstallSheet name="Rent Management" />
	</div>

	<div v-else class="grid min-h-screen place-items-center">
		<div
			class="size-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600"
		/>
	</div>
</template>

<script setup>
import {
	AlertTriangle,
	BadgeCheck,
	BarChart3,
	Briefcase,
	Building2,
	ChevronDown,
	ClipboardList,
	Contact,
	CreditCard,
	DoorOpen,
	ExternalLink,
	FileText,
	FileUp,
	HandCoins,
	Landmark,
	History,
	LayoutDashboard,
	Lock,
	LogOut,
	Megaphone,
	Menu,
	NotebookPen,
	Receipt,
	Settings,
	ShieldCheck,
	Smartphone,
	Sparkles,
	TrendingUp,
	Users,
	UserSearch,
	UtensilsCrossed,
	Wallet,
	Wrench,
	Zap,
	X,
} from "lucide-vue-next";
import { computed, defineAsyncComponent, ref } from "vue";
import { useRoute } from "vue-router";

import LanguageSwitcher from "./components/LanguageSwitcher.vue";
import Avatar from "./components/Avatar.vue";
import InstallSheet from "./components/InstallSheet.vue";
import OfflineBanner from "./components/OfflineBanner.vue";
import QuickSearch from "./components/QuickSearch.vue";
import Toasts from "./components/Toasts.vue";
import { closeDialog, dialog } from "./dialogs";
import { bottomTabs, isActivePath } from "./navigation";
import { forgetOfflineData, isIOS, pwa } from "./pwa";
import { activeProperties, boot, canUse, setProperty, ui } from "./store";
import { date } from "./utils";

const logo = `${import.meta.env.BASE_URL}favicon.svg`;
const menuOpen = ref(false);
const route = useRoute();
const currentPage = computed(() => {
	const items = nav.value.flatMap((group) => group.items);
	return (
		items.find((item) => item.to === route.path)?.label ||
		items.find((item) => item.to !== "/" && route.path.startsWith(`${item.to}/`))?.label ||
		"Rent Management"
	);
});
const buildings = computed(() => activeProperties());

// staff logins see only the pages of their areas
const nav = computed(() =>
	allNav.value
		.map((group) => ({
			...group,
			items: group.items.filter((item) => item.everyone || canUse(item.area)),
		}))
		.filter((group) => group.items.length)
);
// grouped by the work they're for, the daily work first
const allNav = computed(() => [
	{
		label: "Daily work",
		items: [
			{
				to: "/",
				label: boot.access ? "Today" : "Dashboard",
				short: boot.access ? "Today" : "Home",
				icon: LayoutDashboard,
				everyone: true,
			},
			{ to: "/occupancy", label: "Occupancy calendar", short: "Calendar", icon: DoorOpen },
			{
				to: "/register",
				label: "Register",
				icon: NotebookPen,
				badge: boot.leave_requests,
				area: "register",
			},
			{ to: "/requests", label: "Requests", icon: Wrench, area: "requests" },
			{ to: "/maintenance", label: "Maintenance", icon: Wrench, area: "requests" },
			{ to: "/housekeeping", label: "Housekeeping", icon: Sparkles, area: "housekeeping" },
			{ to: "/notices", label: "Notices", icon: Megaphone, area: "notices" },
			...(boot.properties.some((p) => p.food_included && p.is_active)
				? [{ to: "/food", label: "Food", icon: UtensilsCrossed, area: "food" }]
				: []),
			{ to: "/approvals", label: "Approvals", icon: ShieldCheck, everyone: true },
		],
	},
	{
		label: "Tenants and rooms",
		items: [
			{ to: "/tenants", label: "Tenants", icon: Users, area: ["rooms", "payments"] },
			{ to: "/rooms", label: "Rooms", icon: DoorOpen, area: ["rooms", "leads"] },
			{
				to: "/leads",
				label: "Leads",
				icon: UserSearch,
				badge: boot.new_leads,
				area: "leads",
			},
			{ to: "/waitlist", label: "Waitlist", icon: Users, area: "leads" },
			{ to: "/verification", label: "Verification", icon: BadgeCheck, area: "rooms" },
		],
	},
	{
		label: "Money",
		items: [
			{ to: "/invoices", label: "Invoices", icon: FileText, area: "payments" },
			{ to: "/payments", label: "Payments", icon: Wallet, area: "payments" },
			{ to: "/outstanding", label: "Outstanding", icon: BarChart3, area: "payments" },
			{ to: "/cash", label: "Cash book", icon: HandCoins, area: ["payments", "expenses"] },
			{ to: "/deposits", label: "Deposits", icon: ShieldCheck },
			{ to: "/electricity", label: "Electricity", icon: Zap, area: "meters" },
			{ to: "/expenses", label: "Expenses", icon: Receipt, area: "expenses" },
			{ to: "/recurring-bills", label: "Recurring bills", icon: Receipt, area: "expenses" },
			{ to: "/bank-statements", label: "Bank statements", icon: Landmark },
		],
	},
	{
		label: "Reports",
		items: [
			{ to: "/summary", label: "Monthly report", icon: ClipboardList },
			{ to: "/profit", label: "Profit & loss", icon: TrendingUp },
			{ to: "/activity", label: "Activity", icon: History },
			{ to: "/health", label: "Operational health", icon: History },
		],
	},
	{
		label: "Setup",
		items: [
			{ to: "/setup", label: "Setup guide", icon: Sparkles },
			{ to: "/buildings", label: "Buildings", icon: Building2 },
			{ to: "/staff", label: "Staff", icon: Contact },
			{ to: "/owner-access", label: "Owner access", icon: Building2 },
			{ to: "/import", label: "Import", icon: FileUp },
			{ to: "/erpnext", label: "ERPNext integration", icon: Landmark },
			{ to: "/settings", label: "Settings", icon: Settings },
			{ to: "/billing", label: "Subscription", icon: CreditCard },
		],
	},
	...(boot.is_control_site
		? [
				{
					label: "Your business",
					items: [{ to: "/saas", label: "Customers", icon: Briefcase }],
				},
		  ]
		: []),
]);

const tabs = computed(() => bottomTabs(nav.value.flatMap((group) => group.items)));

// groups the manager folded away stay folded on this device; Setup starts folded
const COLLAPSED_KEY = "rent-nav-collapsed";
function storedCollapsed() {
	try {
		return JSON.parse(localStorage.getItem(COLLAPSED_KEY)) ?? ["Setup"];
	} catch {
		return ["Setup"];
	}
}
const collapsed = ref(storedCollapsed());
const isOpen = (group) =>
	!collapsed.value.includes(group.label) ||
	group.items.some((item) => isActivePath(item.to, route.path));
function toggleGroup(label) {
	collapsed.value = collapsed.value.includes(label)
		? collapsed.value.filter((l) => l !== label)
		: [...collapsed.value, label];
	try {
		localStorage.setItem(COLLAPSED_KEY, JSON.stringify(collapsed.value));
	} catch {
		// private mode: it just won't be remembered
	}
}

const bannerTones = {
	sky: "border-sky-200 bg-sky-50 text-sky-800",
	amber: "border-amber-200 bg-amber-50 text-amber-800",
	rose: "border-rose-200 bg-rose-50 text-rose-800",
};
const banner = computed(() => {
	const s = boot.subscription;
	if (!s?.enforced) return null;
	const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
	if (s.status === "Expired")
		return {
			tone: "rose",
			icon: Lock,
			text: "Your subscription has expired, so the app is read-only. Renew to add or change anything.",
			cta: "Renew now",
		};
	if (s.status === "Past Due")
		return {
			tone: "amber",
			icon: AlertTriangle,
			text: `Your plan ended on ${date(s.current_period_end)}. Renew by ${date(
				s.grace_ends_on
			)} to keep using the app.`,
			cta: "Renew",
		};
	if (s.status === "Trial")
		return {
			tone: s.days_left <= 3 ? "amber" : "sky",
			icon: Sparkles,
			text: `${days(s.days_left)} left in your free trial of the ${s.plan_title} plan.`,
			cta: "Choose a plan",
		};
	if (s.days_left <= 7)
		return {
			tone: "amber",
			icon: AlertTriangle,
			text: `Your ${s.plan_title} plan ends in ${days(s.days_left)}.`,
			cta: "Renew",
		};
	return null;
});

const lazy = (name) => defineAsyncComponent(() => import(`./dialogs/${name}.vue`));
const dialogs = {
	allotRoom: lazy("AllotRoomDialog"),
	vacate: lazy("VacateDialog"),
	tenant: lazy("TenantDialog"),
	room: lazy("RoomDialog"),
	invoice: lazy("InvoiceDialog"),
	generateInvoices: lazy("GenerateInvoicesDialog"),
	recordPayment: lazy("RecordPaymentDialog"),
	remindAll: lazy("RemindAllDialog"),
	markPaid: lazy("MarkPaidDialog"),
	renewAgreement: lazy("RenewAgreementDialog"),
	transfer: lazy("TransferDialog"),
	settleDeposit: lazy("SettleDepositDialog"),
	collectDeposit: lazy("CollectDepositDialog"),
	property: lazy("PropertyDialog"),
	notice: lazy("NoticeDialog"),
	changeRent: lazy("ChangeRentDialog"),
	expense: lazy("ExpenseDialog"),
	request: lazy("RequestDialog"),
	lead: lazy("LeadDialog"),
	moveInLead: lazy("MoveInLeadDialog"),
	inspection: lazy("InspectionDialog"),
	mealPlan: lazy("MealPlanDialog"),
	staff: lazy("StaffDialog"),
	advance: lazy("AdvanceDialog"),
	paySalary: lazy("PaySalaryDialog"),
	splitInvoice: lazy("SplitInvoiceDialog"),
	announcement: lazy("AnnouncementDialog"),
	staffLogin: lazy("StaffLoginDialog"),
	verification: lazy("VerificationDialog"),
};

async function logout() {
	await forgetOfflineData(); // the last data loaded stays on the phone otherwise
	window.location.href = "/logout";
}
</script>
