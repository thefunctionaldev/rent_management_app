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
			{{ summary.occupied }}/{{ summary.beds }} occupied · {{ summary.free }} unallotted ·
			{{ summary.moveOuts }} move-out{{ summary.moveOuts === 1 ? "" : "s"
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
				hint="In the dates shown"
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
			<Field label="Find a room"
				><input v-model="search" class="input" placeholder="Room or building"
			/></Field>
		</div>
		<p v-if="error" role="alert" class="mb-4 text-rose-700">{{ error }}</p>
		<p v-if="loading" role="status" class="mb-3 text-sm">Loading occupancy…</p>
		<div v-if="!error" class="card overflow-hidden">
			<ul class="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-100 px-5 py-3 text-xs">
				<li v-for="item in legend" :key="item.label" class="flex items-center gap-2">
					<span class="size-3 rounded" :class="item.tone" />
					<span class="text-slate-600">{{ item.label }}</span>
				</li>
			</ul>
			<div class="overflow-x-auto" tabindex="0" aria-label="Occupancy timeline, scroll horizontally">
				<div
					class="relative [--label:7.5rem] sm:[--label:12rem]"
					:class="length > 14 ? '[--day:2.5rem]' : '[--day:3.25rem]'"
					:style="{ width: `max(100%, calc(var(--label) + var(--day) * ${length}))` }"
				>
					<div class="absolute inset-y-0 right-0 flex" style="left: var(--label)" aria-hidden="true">
						<div
							v-for="column in columns"
							:key="column.day"
							class="flex-1 border-l border-slate-100"
							:class="
								column.day === boot.today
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
									<span class="block text-[10px] uppercase text-slate-400">{{
										length > 14 ? column.weekday[0] : column.weekday
									}}</span>
									<span
										class="mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-sm font-semibold"
										:class="
											column.day === boot.today
												? 'bg-brand-600 text-white'
												: 'text-slate-700'
										"
										>{{ column.date }}</span
									>
									<span
										v-if="column.date === 1 || column.day === start"
										class="block text-[10px] font-medium text-slate-500"
										>{{ column.month }}</span
									>
								</th>
							</tr>
						</thead>
						<tbody
							v-for="group in rooms"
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
									><span v-if="index === 0" class="block truncate text-slate-500">{{
										bed.room.property
									}}</span>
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
											:class="segment.span === 1 && segment.notice ? 'sr-only' : ''"
											>{{ segment.label }}</RouterLink
										><span v-else class="truncate">{{
											segment.span > 1 || length <= 14 ? segment.label : ""
										}}</span
										><span
											v-if="segment.notice"
											class="sr-only"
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
		</div>
		<p class="mt-3 text-sm text-slate-500">
			A notice date is an expected departure, not guaranteed availability. Bookings below
			hold capacity without a bed assignment. This view does not create or move bookings.
		</p>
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
	</div>
</template>
<script setup>
import { BedDouble, DoorOpen, LogOut, TriangleAlert } from "lucide-vue-next";
import { computed, ref, watch } from "vue";
import { get } from "@/api";
import Button from "@/components/Button.vue";
import Field from "@/components/Field.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatCard from "@/components/StatCard.vue";
import { boot, scope } from "@/store";
import { useResource } from "@/useResource";
import { addDate, dayParts, occupancyCell, occupancySegments } from "@/occupancy";
const legend = [
	{ label: "Occupied", tone: "bg-brand-100" },
	{ label: "Expected move-out", tone: "bg-amber-300" },
	{ label: "Unallotted", tone: "bg-emerald-50 ring-1 ring-inset ring-emerald-200" },
	{ label: "Reserved or renovation", tone: "bg-slate-200" },
	{ label: "Conflict", tone: "bg-rose-600" },
];
const start = ref(boot.today),
	length = ref(14),
	search = ref("");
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
		.filter((r) =>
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
const focusDay = computed(() =>
	days.value.includes(boot.today) ? boot.today : days.value[0]
);
const focusLabel = computed(() =>
	focusDay.value === boot.today ? "today" : `on ${focusDay.value}`
);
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
		moveOuts: (data.value?.stays || []).filter(
			(s) =>
				s.status === "Active" &&
				shown.has(s.room) &&
				days.value.includes(s.expected_vacate_date)
		).length,
		conflicts: beds.filter((bed) => bed.segments.some((s) => s.kind === "conflict")).length,
	};
});
function describe(segment) {
	const dates =
		segment.start === segment.end ? segment.start : `${segment.start} to ${segment.end}`;
	return `${segment.notice ? `Expected move-out: ${segment.label}` : segment.label}, ${dates}`;
}
function shift(n) {
	start.value = addDate(start.value, n);
}
</script>
