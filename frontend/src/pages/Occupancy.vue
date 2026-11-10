<template>
	<div>
		<PageHeader
			title="Occupancy calendar"
			subtitle="See each bed, current stays and upcoming departures."
			><Button @click="shift(-14)">← Previous</Button
			><Button @click="start = boot.today">{{ $t("Today") }}</Button
			><Button @click="shift(14)">Next →</Button></PageHeader
		>
		<p v-if="data && !error" class="mb-4 text-sm font-medium text-slate-700 sm:hidden">
			{{ focusLabel === "today" ? "Today" : focusLabel.slice(3) }}: {{ summary.occupied }}/{{
				summary.beds
			}}
			occupied · {{ summary.free }} unallotted · {{ summary.moveOuts }} move-out{{
				summary.moveOuts === 1 ? "" : "s"
			}}<span v-if="summary.conflicts" class="text-rose-700">
				· {{ summary.conflicts }} conflict{{ summary.conflicts === 1 ? "" : "s" }}</span
			>
		</p>
		<div v-if="data && !error" class="mb-5 hidden grid-cols-2 gap-3 sm:grid xl:grid-cols-4">
			<StatCard
				label="Occupied"
				:value="`${summary.occupied} / ${summary.beds}`"
				:hint="`${summary.percent}% of beds, ${focusLabel}`"
				:icon="BedDouble"
			/>
			<StatCard
				label="Unallotted"
				:value="summary.free"
				:hint="`Beds without a stay, ${focusLabel}`"
				:icon="DoorOpen"
				tone="green"
			/>
			<StatCard
				label="Expected move-outs"
				:value="summary.moveOuts"
				:hint="dayOpen ? `Expected ${focusLabel}` : 'In the dates shown'"
				:icon="LogOut"
				tone="amber"
			/>
			<StatCard
				label="Conflicts"
				:value="summary.conflicts"
				:hint="summary.conflicts ? 'Beds with overlapping stays' : 'No overlapping stays'"
				:icon="TriangleAlert"
				:tone="summary.conflicts ? 'rose' : 'indigo'"
			/>
		</div>
		<div class="mb-5 flex flex-wrap items-end gap-4">
			<Field label="From"
				><input v-model="start" class="input" type="date" required
			/></Field>
			<Field label="View"
				><select v-model.number="length" class="input">
					<option :value="14">14 days</option>
					<option :value="31">31 days</option>
				</select></Field
			>
			<Field label="Room type"
				><select v-model="roomType" class="input">
					<option value="">All room types</option>
					<option v-for="type in roomTypes" :key="type">{{ type }}</option>
				</select></Field
			>
			<Field label="Find a room"
				><input v-model="search" class="input" placeholder="Room or building"
			/></Field>
		</div>
		<p v-if="error" role="alert" class="mb-4 text-rose-700">{{ error }}</p>
		<p v-if="loading" role="status" class="mb-3 text-sm">Loading occupancy…</p>
		<div v-if="!error" class="card overflow-hidden">
			<ul
				class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 text-xs"
			>
				<li v-for="item in statusFilters" :key="item.key">
					<button
						type="button"
						class="flex items-center gap-2 rounded-full px-2.5 py-1 text-slate-600"
						:class="
							statusFilter === item.key
								? 'bg-slate-100 font-medium text-slate-900 ring-1 ring-slate-400'
								: 'hover:bg-slate-100'
						"
						:aria-pressed="statusFilter === item.key"
						@click="statusFilter = item.key"
					>
						<span v-if="item.tone" class="size-3 rounded" :class="item.tone" />
						{{ item.label }} · {{ item.count }}
					</button>
				</li>
				<li class="text-slate-400 sm:ml-auto">Tap a date to see that day</li>
			</ul>
			<div
				class="overflow-x-auto"
				tabindex="0"
				aria-label="Occupancy timeline, scroll horizontally"
			>
				<div
					class="relative [--label:7.5rem] sm:[--label:12rem]"
					:class="length > 14 ? '[--day:2.5rem]' : '[--day:3.25rem]'"
					:style="{ width: `max(100%, calc(var(--label) + var(--day) * ${length}))` }"
				>
					<div
						class="absolute inset-y-0 right-0 flex"
						style="left: var(--label)"
						aria-hidden="true"
					>
						<div
							v-for="column in columns"
							:key="column.day"
							class="flex-1 border-l border-slate-100"
							:class="
								column.day === selected
									? 'bg-brand-200/60'
									: column.day === boot.today
									? 'bg-brand-100/60'
									: column.weekend
									? 'bg-slate-50'
									: ''
							"
						/>
					</div>
					<table class="relative w-full table-fixed border-collapse text-xs">
						<caption class="sr-only">
							Bed occupancy from
							{{
								start
							}}
							to
							{{
								end
							}}. Status is written in each bar.
						</caption>
						<colgroup>
							<col style="width: var(--label)" />
							<col v-for="column in columns" :key="column.day" />
						</colgroup>
						<thead>
							<tr>
								<th
									class="sticky left-0 z-20 bg-white px-3 py-3 text-left font-semibold text-slate-500 sm:px-5"
								>
									Room / bed
								</th>
								<th
									v-for="column in columns"
									:key="column.day"
									class="py-2 text-center font-normal"
									:aria-label="column.day"
								>
									<button
										type="button"
										class="w-full cursor-pointer rounded-lg py-0.5 hover:bg-slate-100"
										:aria-pressed="column.day === selected"
										@click="openDay(column.day)"
									>
										<span class="block text-[10px] uppercase text-slate-400">{{
											length > 14 ? column.weekday[0] : column.weekday
										}}</span>
										<span
											class="mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-sm font-semibold"
											:class="[
												column.day === boot.today
													? 'bg-brand-600 text-white'
													: 'text-slate-700',
												column.day === selected
													? 'ring-2 ring-brand-600 ring-offset-1'
													: '',
											]"
											>{{ column.date }}</span
										>
										<span
											v-if="column.date === 1 || column.day === start"
											class="block text-[10px] font-medium text-slate-500"
											>{{ column.month }}</span
										>
										<span
											class="tabular mt-0.5 block text-[10px] font-semibold"
											:class="percentTone(occupancyByDay[column.day])"
											:title="`${
												occupancyByDay[column.day]
											}% of beds occupied`"
											>{{ occupancyByDay[column.day] }}%</span
										>
									</button>
								</th>
							</tr>
						</thead>
						<tbody v-if="arrivalsInView" class="border-t border-slate-200">
							<tr>
								<th
									scope="row"
									class="sticky left-0 z-20 bg-white px-3 py-1 text-left font-normal sm:px-5"
								>
									<span class="block truncate font-semibold text-slate-900"
										>Booked arrivals</span
									><span class="block truncate text-slate-500"
										>Beds assigned at move-in</span
									>
								</th>
								<td
									v-for="column in columns"
									:key="column.day"
									class="px-0.5 py-1 text-center"
								>
									<button
										v-if="arrivals[column.day]"
										type="button"
										class="relative z-10 h-7 w-full rounded-lg bg-violet-100 font-semibold text-violet-800 hover:bg-violet-200"
										:title="arrivals[column.day].join(', ')"
										:aria-label="`${arrivals[column.day].length} booked on ${
											column.day
										}`"
										@click="openDay(column.day)"
									>
										{{ arrivals[column.day].length }}
									</button>
								</td>
							</tr>
						</tbody>
						<tbody
							v-for="group in visibleRooms"
							:key="group.room.name"
							class="border-t border-slate-200"
						>
							<tr v-for="(bed, index) in group.beds" :key="bed.key">
								<th
									scope="row"
									class="sticky left-0 z-20 bg-white px-3 py-1 text-left font-normal sm:px-5"
								>
									<span class="block truncate font-semibold text-slate-900"
										>{{ bed.room.room_number }}
										<span class="font-normal text-slate-500"
											>· Bed {{ bed.number }}</span
										></span
									><span
										v-if="index === 0"
										class="block truncate text-slate-500"
										>{{ bed.room.property }}</span
									>
								</th>
								<td
									v-for="segment in bed.segments"
									:key="segment.start"
									:colspan="segment.span"
									class="px-0.5 py-1"
								>
									<div
										class="relative z-10 flex h-9 items-center gap-1 overflow-hidden rounded-lg px-2 font-medium"
										:class="segment.tone"
										:title="describe(segment)"
									>
										<LogOut
											v-if="segment.notice"
											class="size-3.5 shrink-0"
											aria-hidden="true"
										/>
										<RouterLink
											v-if="segment.tenant"
											:to="`/tenants/${segment.tenant}`"
											class="truncate hover:underline"
											:class="
												segment.span === 1 && segment.notice
													? 'sr-only'
													: ''
											"
											>{{ segment.label }}</RouterLink
										><span v-else class="truncate">{{
											segment.span > 1 || length <= 14 ? segment.label : ""
										}}</span
										><span v-if="segment.notice" class="sr-only"
											>Expected move-out</span
										>
									</div>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
			<p v-if="!loading && !rooms.length" class="p-8 text-center text-slate-500">
				No rooms match. Add rooms in Setup or choose another building.
			</p>
			<p v-else-if="!loading && !visibleRooms.length" class="p-8 text-center text-slate-500">
				No beds with this status in these dates.
			</p>
		</div>
		<p class="mt-3 text-sm text-slate-500">
			A notice date is an expected departure, not guaranteed availability. Bookings below
			hold capacity without a bed assignment. This view does not create or move bookings.
		</p>
		<section v-if="data && !error" class="card mt-6 p-6">
			<h2 class="text-lg font-semibold">Open gaps in these dates</h2>
			<p class="mt-1 text-sm text-slate-500">
				Beds with no stay, gaps between two stays first. Booked arrivals can still take
				these beds, because beds are assigned at move-in.
			</p>
			<ul class="mt-4 divide-y divide-slate-100">
				<li v-for="gap in gaps.slice(0, 10)" :key="gap.key">
					<button
						type="button"
						class="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left text-sm hover:bg-slate-50"
						@click="openDay(gap.start)"
					>
						<span class="min-w-0">
							<span class="font-semibold text-slate-900"
								>{{ gap.bed.room.room_number }}
								<span class="font-normal text-slate-500"
									>· Bed {{ gap.bed.number }} · {{ gap.bed.room.property }}</span
								></span
							>
							<span class="block text-xs text-slate-500"
								>{{ shortDate(gap.start) }} to {{ shortDate(gap.end) }}</span
							>
						</span>
						<span class="flex items-center gap-2">
							<span class="text-xs text-slate-500">{{ gapPlaces[gap.place] }}</span>
							<span
								class="rounded-full px-2.5 py-1 text-xs font-medium"
								:class="
									gap.place === 'between'
										? 'bg-amber-100 text-amber-900'
										: 'bg-emerald-50 text-emerald-800'
								"
								>{{ gap.days }} day{{ gap.days === 1 ? "" : "s" }}</span
							>
						</span>
					</button>
				</li>
			</ul>
			<p v-if="gaps.length > 10" class="mt-3 text-xs text-slate-500">
				Showing 10 of {{ gaps.length }} gaps.
			</p>
			<p v-if="!gaps.length" class="mt-4 text-sm text-slate-500">
				No open gaps in these dates.
			</p>
		</section>
		<section class="card mt-6 p-6">
			<h2 class="text-lg font-semibold">Booked arrivals · capacity held</h2>
			<p class="mt-1 text-sm text-slate-500">
				All open bookings for the selected building, including arrivals outside this date
				range. Beds are assigned at move-in.
			</p>
			<ul class="mt-4 divide-y divide-slate-100">
				<li
					v-for="b in data?.bookings || []"
					:key="b.name"
					class="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
				>
					<span
						>{{ b.lead_name }} · {{ b.property }} ·
						{{ b.room || b.room_type || "Room not assigned" }}</span
					><RouterLink
						to="/leads"
						class="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
						>{{ b.move_in_date || "Arrival date pending" }} →</RouterLink
					>
				</li>
			</ul>
			<p v-if="data && !data.bookings.length" class="mt-4 text-sm text-slate-500">
				No open bookings.
			</p>
		</section>
		<Drawer :open="dayOpen" @close="selected = null">
			<div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
				<div>
					<p class="text-xs font-medium text-slate-500">Beds on this day</p>
					<h2 class="font-semibold">{{ dayTitle }}</h2>
				</div>
				<button
					type="button"
					class="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
					aria-label="Close"
					@click="selected = null"
				>
					<X class="size-5" />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto px-5 py-4">
				<div class="flex flex-wrap gap-2">
					<button
						v-for="option in dayFilters"
						:key="option.key"
						type="button"
						class="rounded-full px-3 py-1.5 text-xs font-medium"
						:class="
							dayFilter === option.key
								? 'bg-brand-600 text-white'
								: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
						"
						:aria-pressed="dayFilter === option.key"
						@click="dayFilter = option.key"
					>
						{{ option.label }} · {{ option.count }}
					</button>
				</div>
				<ul class="mt-4 divide-y divide-slate-100">
					<li
						v-for="row in dayList"
						:key="row.key"
						class="flex items-center justify-between gap-3 py-3 text-sm"
					>
						<div class="min-w-0">
							<p class="truncate font-semibold text-slate-900">
								{{ row.room.room_number }}
								<span class="font-normal text-slate-500"
									>· Bed {{ row.number }}</span
								>
							</p>
							<p class="truncate text-xs text-slate-500">{{ row.room.property }}</p>
						</div>
						<div class="shrink-0 text-right">
							<RouterLink
								v-if="row.cell.tenant"
								:to="`/tenants/${row.cell.tenant}`"
								class="block font-medium text-slate-900 hover:underline"
								>{{ row.cell.label }}</RouterLink
							>
							<span
								class="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium"
								:class="row.cell.tone"
								>{{ row.status }}</span
							>
						</div>
					</li>
				</ul>
				<p v-if="!dayList.length" class="py-8 text-center text-sm text-slate-500">
					No beds with this status on this day.
				</p>
				<section v-if="dayBookings.length" class="mt-6 border-t border-slate-100 pt-4">
					<h3 class="text-sm font-semibold">Booked arrivals · capacity held</h3>
					<ul class="mt-2 space-y-2 text-sm text-slate-600">
						<li v-for="b in dayBookings" :key="b.name">
							{{ b.lead_name }} · {{ b.property }} ·
							{{ b.room || b.room_type || "Room not assigned" }}
						</li>
					</ul>
				</section>
			</div>
		</Drawer>
	</div>
</template>
<script setup>
import { BedDouble, DoorOpen, LogOut, TriangleAlert, X } from "lucide-vue-next";
import { computed, ref, watch } from "vue";
import { get } from "@/api";
import Button from "@/components/Button.vue";
import Drawer from "@/components/Drawer.vue";
import Field from "@/components/Field.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatCard from "@/components/StatCard.vue";
import { boot, scope } from "@/store";
import { useResource } from "@/useResource";
import {
	addDate,
	bedGaps,
	dayBeds,
	dayOccupancy,
	dayParts,
	occupancyCell,
	occupancySegments,
} from "@/occupancy";
const legend = [
	{ key: "occupied", kinds: ["occupied", "notice"], label: "Occupied", tone: "bg-brand-100" },
	{ key: "notice", kinds: ["notice"], label: "Expected move-out", tone: "bg-amber-300" },
	{
		key: "free",
		kinds: ["free"],
		label: "Unallotted",
		tone: "bg-emerald-50 ring-1 ring-inset ring-emerald-200",
	},
	{ key: "blocked", kinds: ["blocked"], label: "Reserved or renovation", tone: "bg-slate-200" },
	{ key: "conflict", kinds: ["conflict"], label: "Conflict", tone: "bg-rose-600" },
];
const gapPlaces = {
	between: "Between stays",
	after: "After a stay",
	before: "Before a stay",
	whole: "All these dates",
};
const start = ref(boot.today),
	length = ref(14),
	search = ref(""),
	roomType = ref(""),
	statusFilter = ref("all"),
	selected = ref(null),
	dayFilter = ref("all");
const end = computed(() => addDate(start.value, length.value - 1));
const days = computed(() =>
	start.value ? Array.from({ length: length.value }, (_, i) => addDate(start.value, i)) : []
);
const columns = computed(() => days.value.map((day) => ({ day, ...dayParts(day) })));
const { data, loading, error, reload } = useResource(() =>
	get("get_occupancy_calendar", { start_date: start.value, end_date: end.value, ...scope() })
);
watch([start, length], () => {
	if (start.value) reload();
});
const stays = computed(() => {
	const groups = {};
	for (const s of data.value?.stays || []) (groups[`${s.room}:${s.bed_no}`] ||= []).push(s);
	return groups;
});
const rooms = computed(() =>
	(data.value?.rooms || [])
		.filter(
			(r) =>
				(!roomType.value || r.room_type === roomType.value) &&
				`${r.room_number} ${r.property}`.toLowerCase().includes(search.value.toLowerCase())
		)
		.map((room) => ({
			room,
			beds: Array.from({ length: Math.max(1, room.capacity || 1) }, (_, i) => {
				const bed = { key: `${room.name}:${i + 1}`, room, number: i + 1 };
				return {
					...bed,
					segments: occupancySegments(bed, days.value, stays.value[bed.key] || []),
				};
			}),
		}))
);
const roomTypes = computed(() =>
	[...new Set((data.value?.rooms || []).map((r) => r.room_type).filter(Boolean))].sort()
);
const allBeds = computed(() => rooms.value.flatMap((group) => group.beds));
const hasKind = (bed, kinds) => bed.segments.some((s) => kinds.includes(s.kind));
const statusFilters = computed(() => [
	{ key: "all", label: "All beds", count: allBeds.value.length },
	...legend.map((item) => ({
		...item,
		count: allBeds.value.filter((bed) => hasKind(bed, item.kinds)).length,
	})),
]);
const visibleRooms = computed(() => {
	const option = statusFilters.value.find((o) => o.key === statusFilter.value);
	if (!option?.kinds) return rooms.value;
	return rooms.value
		.map((group) => ({
			...group,
			beds: group.beds.filter((bed) => hasKind(bed, option.kinds)),
		}))
		.filter((group) => group.beds.length);
});
const occupancyByDay = computed(() => dayOccupancy(allBeds.value, days.value));
const gaps = computed(() => bedGaps(allBeds.value));
const visibleBookings = computed(() =>
	(data.value?.bookings || []).filter(
		(b) =>
			(!roomType.value || b.room_type === roomType.value) &&
			`${b.room || ""} ${b.property}`.toLowerCase().includes(search.value.toLowerCase())
	)
);
const arrivals = computed(() => {
	const byDay = {};
	for (const b of visibleBookings.value)
		if (days.value.includes(b.move_in_date)) (byDay[b.move_in_date] ||= []).push(b.lead_name);
	return byDay;
});
const arrivalsInView = computed(() => Object.keys(arrivals.value).length > 0);
function percentTone(percent) {
	if (percent >= 85) return "text-emerald-600";
	return percent >= 60 ? "text-slate-500" : "text-amber-600";
}
function shortDate(day) {
	const { date, month } = dayParts(day);
	return `${date} ${month}`;
}
const dayOpen = computed(() => days.value.includes(selected.value));
const focusDay = computed(() => {
	if (days.value.includes(selected.value)) return selected.value;
	return days.value.includes(boot.today) ? boot.today : days.value[0];
});
const focusLabel = computed(() => {
	if (focusDay.value === boot.today) return "today";
	const { date, month } = dayParts(focusDay.value);
	return `on ${date} ${month}`;
});
const summary = computed(() => {
	const beds = rooms.value.flatMap((group) => group.beds);
	const kinds = beds.map(
		(bed) => occupancyCell(bed, focusDay.value, stays.value[bed.key] || []).kind
	);
	const count = (...wanted) => kinds.filter((kind) => wanted.includes(kind)).length;
	const occupied = count("occupied", "notice");
	const shown = new Set(beds.map((bed) => bed.room.name));
	return {
		beds: beds.length,
		occupied,
		percent: beds.length ? Math.round((occupied / beds.length) * 100) : 0,
		free: count("free"),
		moveOuts: dayOpen.value
			? count("notice")
			: (data.value?.stays || []).filter(
					(s) =>
						s.status === "Active" &&
						shown.has(s.room) &&
						days.value.includes(s.expected_vacate_date)
			  ).length,
		conflicts: dayOpen.value
			? count("conflict")
			: beds.filter((bed) => bed.segments.some((s) => s.kind === "conflict")).length,
	};
});
const dayTitle = computed(() => {
	if (!dayOpen.value) return "";
	const { weekday, date, month } = dayParts(selected.value);
	return `${weekday}, ${date} ${month}`;
});
const dayRows = computed(() =>
	dayOpen.value
		? dayBeds(
				rooms.value.flatMap((group) => group.beds),
				selected.value,
				stays.value
		  )
		: []
);
const dayFilters = computed(() => {
	const options = [
		{ key: "occupied", label: "Occupied", kinds: ["occupied", "notice"] },
		{ key: "notice", label: "Expected move-out", kinds: ["notice"] },
		{ key: "free", label: "Unallotted", kinds: ["free"] },
		{ key: "blocked", label: "Reserved or renovation", kinds: ["blocked"] },
		{ key: "conflict", label: "Conflict", kinds: ["conflict"] },
	].map((option) => ({
		...option,
		count: dayRows.value.filter((row) => option.kinds.includes(row.cell.kind)).length,
	}));
	return [
		{ key: "all", label: "All", count: dayRows.value.length },
		...options.filter((option) => option.count),
	];
});
const dayList = computed(() => {
	const option = dayFilters.value.find((o) => o.key === dayFilter.value);
	return dayRows.value.filter((row) => !option?.kinds || option.kinds.includes(row.cell.kind));
});
const dayBookings = computed(() =>
	visibleBookings.value.filter((b) => b.move_in_date === selected.value)
);
function openDay(day) {
	selected.value = day;
	dayFilter.value = "all";
}
function describe(segment) {
	const dates =
		segment.start === segment.end ? segment.start : `${segment.start} to ${segment.end}`;
	return `${segment.notice ? `Expected move-out: ${segment.label}` : segment.label}, ${dates}`;
}
function shift(n) {
	start.value = addDate(start.value, n);
}
</script>
