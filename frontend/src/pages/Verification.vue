<template>
	<div>
		<PageHeader
			title="Police verification"
			subtitle="Every tenant's verification form, submitted to the police and cleared"
		/>

		<div
			v-if="data && !data.enabled"
			class="card mb-6 flex flex-wrap items-center justify-between gap-3 p-5"
		>
			<p class="text-sm text-slate-600">
				Turn on tracking and every new tenant starts as "to submit", with a reminder when
				it's due.
			</p>
			<Button variant="primary" :loading="enabling" @click="enable"
				>Track police verification</Button
			>
		</div>

		<div v-if="!data" class="space-y-4">
			<Skeleton class="h-24" />
			<Skeleton class="h-48" />
		</div>
		<template v-else>
			<div v-if="progress" class="card mb-6 p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 class="font-semibold">
						{{ progress.verified }} of {{ progress.total }} current tenants verified
					</h2>
					<span class="tabular text-sm font-medium text-slate-500"
						>{{ progress.percent }}%</span
					>
				</div>
				<div
					class="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100"
					aria-hidden="true"
				>
					<div
						v-for="part in progress.parts"
						:key="part.key"
						:class="part.tone"
						:style="{ width: `${part.share}%` }"
					/>
				</div>
				<ul class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
					<li
						v-for="part in progress.parts"
						:key="part.key"
						class="flex items-center gap-2"
					>
						<span class="size-2.5 rounded-full" :class="part.tone" />
						{{ part.label }} · {{ part.count }}
					</li>
				</ul>
			</div>
			<div
				class="mb-6 grid grid-cols-2 gap-3 sm:gap-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-2 lg:grid-cols-4"
			>
				<StatCard
					label="Overdue"
					:value="data.overdue.length"
					:hint="`Not submitted ${data.due_days} days after moving in`"
					:icon="AlarmClock"
					tone="rose"
				/>
				<StatCard
					label="To submit"
					:value="data.pending.length"
					hint="Still within the days"
					:icon="FileText"
					tone="amber"
				/>
				<StatCard
					label="With the police"
					:value="data.submitted.length"
					hint="Submitted, not cleared yet"
					:icon="Clock"
					tone="sky"
				/>
				<StatCard
					label="Verified"
					:value="data.done.filter((d) => d.police_verification === 'Verified').length"
					hint="Recently"
					:icon="ShieldCheck"
					tone="green"
				/>
			</div>

			<p v-if="data.untracked" class="mb-4 text-sm text-slate-500">
				{{ data.untracked }} current
				{{ data.untracked === 1 ? "tenant" : "tenants" }} moved in before tracking started:
				open their profile to track theirs too.
			</p>

			<div v-if="hasRows" class="mb-4 flex flex-wrap items-center gap-3">
				<SearchInput
					v-model="search"
					class="w-full sm:w-80"
					placeholder="Tenant, room, station or acknowledgement no."
				/>
				<div class="flex flex-wrap gap-2">
					<button
						v-for="option in filters"
						:key="option.key"
						type="button"
						class="rounded-full px-3 py-1.5 text-xs font-medium"
						:class="
							filter === option.key
								? 'bg-brand-600 text-white'
								: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
						"
						:aria-pressed="filter === option.key"
						@click="filter = option.key"
					>
						{{ option.label }} · {{ option.count }}
					</button>
				</div>
			</div>

			<section v-for="group in shownGroups" :key="group.key" class="mb-6">
				<template v-if="group.rows.length">
					<h3 class="mb-2 text-sm font-semibold text-slate-700">{{ group.label }}</h3>
					<ul class="card divide-y divide-slate-100">
						<li
							v-for="s in group.rows"
							:key="s.name"
							class="flex flex-wrap items-center gap-3 px-5 py-3"
						>
							<div class="min-w-48 flex-1">
								<RouterLink
									:to="`/tenants/${s.tenant}`"
									class="font-medium hover:underline"
									>{{ s.tenant_name }}</RouterLink
								>
								<span
									class="ml-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium"
									:class="urgency(s, group.key, boot.today).tone"
									>{{ urgency(s, group.key, boot.today).label }}</span
								>
								<p class="text-xs text-slate-500">
									{{ $t("Room") }} {{ s.room }} · {{ s.property }} · moved in
									{{ shortDate(s.allotment_date) }}
									<template
										v-if="group.key === 'overdue' || group.key === 'pending'"
									>
										· due {{ shortDate(s.due_on) }}</template
									>
								</p>
								<p
									v-if="facts(s, group.key).length || hasProof(s)"
									class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500"
								>
									<span v-for="fact in facts(s, group.key)" :key="fact">{{
										fact
									}}</span>
									<a
										v-if="s.verification_acknowledgement"
										:href="s.verification_acknowledgement"
										target="_blank"
										class="font-medium text-brand-600 hover:underline"
										>Acknowledgement</a
									>
									<a
										v-if="s.verification_copy"
										:href="s.verification_copy"
										target="_blank"
										class="font-medium text-brand-600 hover:underline"
										>Stamped copy</a
									>
								</p>
								<p
									v-if="s.verification_note"
									class="mt-0.5 text-xs italic text-slate-500"
								>
									{{ s.verification_note }}
								</p>
							</div>
							<Button
								v-if="group.key === 'overdue' || group.key === 'pending'"
								size="sm"
								variant="ghost"
								:icon="Printer"
								:href="formUrl(s)"
								target="_blank"
								>Form</Button
							>
							<Button
								size="sm"
								:variant="group.key === 'done' ? 'ghost' : 'primary'"
								@click="openDialog('verification', { stay: s })"
								>{{
									group.key === "submitted"
										? "Mark verified"
										: group.key === "done"
										? "Change"
										: "Mark submitted"
								}}</Button
							>
						</li>
					</ul>
				</template>
			</section>
			<p
				v-if="hasRows && !shownGroups.some((g) => g.rows.length)"
				class="card p-8 text-center text-sm text-slate-500"
			>
				No tenants match.
			</p>
			<EmptyState
				v-if="data.enabled && !hasRows"
				:icon="ShieldCheck"
				title="Nothing to verify yet"
				description="New tenants show up here when they move in."
			/>
		</template>
	</div>
</template>

<script setup>
import { AlarmClock, Clock, FileText, Printer, ShieldCheck } from "lucide-vue-next";
import { computed, ref } from "vue";

import { get, post } from "@/api";
import Button from "@/components/Button.vue";
import EmptyState from "@/components/EmptyState.vue";
import PageHeader from "@/components/PageHeader.vue";
import SearchInput from "@/components/SearchInput.vue";
import Skeleton from "@/components/Skeleton.vue";
import StatCard from "@/components/StatCard.vue";
import { openDialog } from "@/dialogs";
import { boot, canUse, scope, toast } from "@/store";
import { useResource } from "@/useResource";
import { shortDate } from "@/utils";
import { urgency, verificationProgress, verificationRows } from "@/verification";

const { data, reload } = useResource(() => get("get_verifications", scope()));
const groups = [
	{ key: "overdue", label: "Overdue" },
	{ key: "pending", label: "To submit" },
	{ key: "submitted", label: "With the police" },
	{ key: "done", label: "Done" },
];
const search = ref(""),
	filter = ref("all");
const hasRows = computed(() => groups.some((g) => data.value[g.key].length));
const found = computed(() =>
	groups.map((g) => ({ ...g, rows: verificationRows(data.value[g.key], g.key, search.value) }))
);
const filters = computed(() => [
	{ key: "all", label: "All", count: found.value.reduce((sum, g) => sum + g.rows.length, 0) },
	...found.value.map((g) => ({ key: g.key, label: g.label, count: g.rows.length })),
]);
const shownGroups = computed(() =>
	found.value.filter((g) => filter.value === "all" || filter.value === g.key)
);
const progress = computed(() => verificationProgress(data.value));
const hasProof = (s) => s.verification_acknowledgement || s.verification_copy;
function facts(s, group) {
	if (group === "overdue" || group === "pending")
		return s.police_station ? [`Submit at ${s.police_station}`] : [];
	return [
		s.verification_submitted_on &&
			`Submitted ${shortDate(s.verification_submitted_on)}` +
				(s.police_station ? ` at ${s.police_station}` : ""),
		s.verified_on && `Verified ${shortDate(s.verified_on)}`,
		s.verification_reference && `Ack. no. ${s.verification_reference}`,
	].filter(Boolean);
}
const formUrl = (s) =>
	`/api/method/rent_management.api.download_verification_form?allotment=${encodeURIComponent(
		s.name
	)}`;

const enabling = ref(false);
async function enable() {
	if (!canUse()) return toast("Ask your manager to turn this on in Settings", "error");
	enabling.value = true;
	try {
		await post("save_settings", { data: { police_verification_enabled: 1 } });
		toast("Tracking is on for new tenants");
		reload();
	} catch (e) {
		toast(e.message, "error");
	} finally {
		enabling.value = false;
	}
}
</script>
