"use client";

import { useState } from "react";

type FormType = "Partner Application" | "Rider Application" | "Customer Feedback" | "Contact Message";
type FormFilter = "All forms" | FormType;
type SubmissionStatus = "Active" | "Inactive";
type IconName = "document" | "handshake" | "motorcycle" | "message" | "mail" | "search" | "download" | "eye" | "chevron-left" | "chevron-right" | "close" | "pin" | "calendar" | "phone" | "building" | "user";

type Submission = {
	id: string;
	code: string;
	type: FormType;
	name: string;
	phone: string;
	status: SubmissionStatus;
	created: string;
	businessType: string;
	secondaryPhone: string;
	location: string;
	businessEmail: string;
	role: string;
	contactEmail: string;
	details: string;
	modified: string;
};

const iconPaths: Record<IconName, React.ReactNode> = {
	document: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
	handshake: <><path d="m11 17 2 2a2 2 0 0 0 3-2l2 1a2 2 0 0 0 3-2l-8-8-4 1-3-2-5 5 5 5 3-1" /><path d="m2 12 4 4M14 8l-3-3-5 2M18 10l4 4M8 14l4 4" /></>,
	motorcycle: <><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><path d="M15 6h2l2 4h-5l-3 5H8l-3-4h5l2 4M11 7h3M4 10l2 1" /></>,
	message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
	mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
	search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
	download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></>,
	eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
	"chevron-left": <path d="m15 18-6-6 6-6" />,
	"chevron-right": <path d="m9 18 6-6-6-6" />,
	close: <path d="m18 6-12 12M6 6l12 12" />,
	pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
	calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
	phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2.1Z" />,
	building: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4M8 7h1M15 7h1M8 11h1M15 11h1" /></>,
	user: <><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
};

function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
	return (
		<svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
			{iconPaths[name]}
		</svg>
	);
}

const initialSubmissions: Submission[] = [
	{
		id: "SUB-2026-0318", code: "PRT-00842", type: "Partner Application", name: "Werka Coffee", phone: "+251 911 246 810", status: "Active", created: "2026-12-12", businessType: "Coffee shop & roastery", secondaryPhone: "+251 911 246 811", location: "Bole, Addis Ababa", businessEmail: "hello@werkacoffee.com", role: "Owner / Managing Partner", contactEmail: "mimi@werkacoffee.com", details: "Locally roasted specialty coffee with three neighborhood locations. Interested in expanding delivery partnerships and digital ordering.", modified: "2026-12-13",
	},
	{
		id: "SUB-2026-0317", code: "RDR-01429", type: "Rider Application", name: "Yonas Tadesse", phone: "+251 912 508 264", status: "Active", created: "2026-12-12", businessType: "Independent rider", secondaryPhone: "Not provided", location: "Kazanchis, Addis Ababa", businessEmail: "yonas.tadesse@mail.com", role: "Delivery rider", contactEmail: "yonas.tadesse@mail.com", details: "Motorcycle delivery rider with four years of city delivery experience and a valid commercial driving license.", modified: "2026-12-12",
	},
	{
		id: "SUB-2026-0316", code: "FDB-00631", type: "Customer Feedback", name: "Hana Bekele", phone: "+251 911 730 241", status: "Active", created: "2026-12-11", businessType: "Order feedback", secondaryPhone: "Not provided", location: "Sar Bet, Addis Ababa", businessEmail: "Not provided", role: "Customer", contactEmail: "hana.bekele@mail.com", details: "The order arrived on time and the packaging was excellent. It would be helpful to include a decaf option in the menu.", modified: "2026-12-11",
	},
	{
		id: "SUB-2026-0315", code: "MSG-00284", type: "Contact Message", name: "Dawit Mekonnen", phone: "+251 913 405 772", status: "Active", created: "2026-12-10", businessType: "General inquiry", secondaryPhone: "Not provided", location: "Addis Ababa", businessEmail: "Not provided", role: "Customer", contactEmail: "dawit.mekonnen@mail.com", details: "Would like to learn more about partnering with HuluBeje for a community pop-up event next month.", modified: "2026-12-10",
	},
	{
		id: "SUB-2026-0314", code: "PRT-00841", type: "Partner Application", name: "Blue Nile Bakery", phone: "+251 911 882 417", status: "Active", created: "2026-12-09", businessType: "Bakery & cafe", secondaryPhone: "+251 911 882 418", location: "Kazanchis, Addis Ababa", businessEmail: "team@bluenilebakery.et", role: "General Manager", contactEmail: "sara@bluenilebakery.et", details: "Artisan bakery seeking a delivery partner for fresh bread and pastries across central Addis Ababa.", modified: "2026-12-10",
	},
	{
		id: "SUB-2026-0313", code: "RDR-01428", type: "Rider Application", name: "Selamawit Girma", phone: "+251 912 338 906", status: "Active", created: "2026-12-08", businessType: "Independent rider", secondaryPhone: "Not provided", location: "Megenagna, Addis Ababa", businessEmail: "Not provided", role: "Delivery rider", contactEmail: "selam.girma@mail.com", details: "Experienced courier with own motorbike and flexible availability, including evenings and weekends.", modified: "2026-12-09",
	},
	{
		id: "SUB-2026-0312", code: "FDB-00630", type: "Customer Feedback", name: "Nahom Alemu", phone: "+251 913 162 558", status: "Active", created: "2026-12-06", businessType: "Service feedback", secondaryPhone: "Not provided", location: "CMC, Addis Ababa", businessEmail: "Not provided", role: "Customer", contactEmail: "nahom.alemu@mail.com", details: "Friendly service and a smooth checkout. Please add clearer delivery updates after an order is dispatched.", modified: "2026-12-07",
	},
	{
		id: "SUB-2026-0311", code: "MSG-00283", type: "Contact Message", name: "Martha Tesfaye", phone: "+251 911 675 034", status: "Active", created: "2026-12-04", businessType: "Partnership inquiry", secondaryPhone: "Not provided", location: "Addis Ababa", businessEmail: "Not provided", role: "Business contact", contactEmail: "martha.tesfaye@mail.com", details: "Please send the latest information pack and onboarding requirements for merchant partners.", modified: "2026-12-05",
	},
];

const formTypes: FormType[] = ["Partner Application", "Rider Application", "Customer Feedback", "Contact Message"];
const typeIcon: Record<FormType, IconName> = {
	"Partner Application": "handshake",
	"Rider Application": "motorcycle",
	"Customer Feedback": "message",
	"Contact Message": "mail",
};
const typeTone: Record<FormType, string> = {
	"Partner Application": "border-[#f2c4c8] bg-[#fff4f4] text-[#b7192a]",
	"Rider Application": "border-[#f3d9bd] bg-[#fff8ef] text-[#a76320]",
	"Customer Feedback": "border-[#d7d2ef] bg-[#f7f5ff] text-[#6557a0]",
	"Contact Message": "border-[#c8e6e3] bg-[#f0faf8] text-[#317d76]",
};

const summary = [
	{ type: "Partner Application" as const, label: "Partner applications", count: "128", change: "+12.8%", note: "vs. last month" },
	{ type: "Rider Application" as const, label: "Rider applications", count: "84", change: "+8.2%", note: "vs. last month" },
	{ type: "Customer Feedback" as const, label: "Customer feedback", count: "216", change: "+4.6%", note: "vs. last month" },
	{ type: "Contact Message" as const, label: "Contact messages", count: "67", change: "+2.1%", note: "vs. last month" },
];

function formatDate(value: string) {
	return new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function csvCell(value: string) {
	return `"${value.replaceAll('"', '""')}"`;
}

export default function HBWebsite() {
	const submissions = initialSubmissions;
	const [formFilter, setFormFilter] = useState<FormFilter>("All forms");
	const [dateFilter, setDateFilter] = useState("Any time");
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const pageSize = 5;

	const filteredSubmissions = submissions.filter((submission) => {
		if (formFilter !== "All forms" && submission.type !== formFilter) return false;
		if (dateFilter !== "Any time") {
			const days = Number(dateFilter);
			const cutoff = new Date();
			cutoff.setDate(cutoff.getDate() - days);
			if (new Date(`${submission.created}T23:59:59`) < cutoff) return false;
		}
		const query = search.trim().toLowerCase();
		return !query || [submission.name, submission.phone, submission.code, submission.id, submission.type].some((value) => value.toLowerCase().includes(query));
	});
	const pageCount = Math.max(1, Math.ceil(filteredSubmissions.length / pageSize));
	const visibleSubmissions = filteredSubmissions.slice((page - 1) * pageSize, page * pageSize);
	const selectedSubmission = submissions.find((submission) => submission.id === selectedId) ?? null;

	const exportSubmissions = () => {
		const headers = ["Date", "Form Type", "Name / Business", "Phone", "Status", "Code"];
		const lines = filteredSubmissions.map((submission) => [submission.created, submission.type, submission.name, submission.phone, submission.status, submission.code]);
		const content = [headers, ...lines].map((row) => row.map(csvCell).join(",")).join("\r\n");
		const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.download = "hulubeje-submitted-forms.csv";
		anchor.click();
		URL.revokeObjectURL(url);
	};

	const updateFormFilter = (value: FormFilter) => {
		setFormFilter(value);
		setPage(1);
	};

	return (
		<main className="ml-60 min-h-screen bg-[#fffafb] pt-[76px] text-[#272326]">
			<div className="mx-auto w-full max-w-[1720px] px-5 pb-12 pt-8 sm:px-8 lg:px-12 lg:pt-10">
				<header className="mb-8 flex flex-wrap items-center justify-between gap-5">
					<div className="flex items-start gap-4">
						<div className="mt-1 grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[#fff0f1] text-[#d90012] ring-1 ring-[#f7d8db]">
							<Icon name="document" size={25} />
						</div>
						<div>
							<p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#b85c65]">HuluBeje · Public forms</p>
							<h1 className="text-[30px] font-bold leading-tight tracking-[-0.035em] text-[#262124] sm:text-[34px]">Submitted Forms</h1>
							<p className="mt-1.5 text-[14px] text-[#80767a]">View and manage form submissions from all public forms.</p>
						</div>
					</div>
					<div className="flex items-center gap-2 rounded-full border border-[#f1e2e4] bg-white px-3.5 py-2 text-[12px] font-medium text-[#71676a] shadow-[0_2px_8px_rgba(80,24,34,0.04)]">
						<span className="h-2 w-2 rounded-full bg-[#29a36a] ring-4 ring-[#e8f7ef]" />
						Forms inbox <span className="text-[#c7b9bc]">/</span> All submissions
					</div>
				</header>

				<section aria-label="Submission totals" className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
					{summary.map((item) => {
						const active = formFilter === item.type;
						return (
							<button
								key={item.type}
								type="button"
								onClick={() => updateFormFilter(active ? "All forms" : item.type)}
								aria-pressed={active}
								className={`group relative overflow-hidden rounded-[12px] border bg-white p-4 text-left shadow-[0_3px_12px_rgba(79,20,31,0.035)] transition hover:-translate-y-0.5 hover:border-[#edb9bf] hover:shadow-[0_7px_18px_rgba(79,20,31,0.08)] ${active ? "border-[#d90012] ring-1 ring-[#d90012]" : "border-[#f0e2e4]"}`}
							>
								<div className="flex items-start justify-between">
									<div className={`grid h-10 w-10 place-items-center rounded-[10px] border ${typeTone[item.type]}`}>
										<Icon name={typeIcon[item.type]} size={20} />
									</div>
									<span className="rounded-full bg-[#effaf4] px-2.5 py-1 text-[11px] font-semibold text-[#218253]">{item.change}</span>
								</div>
								<div className="mt-4 flex items-end justify-between gap-3">
									<div>
										<p className="text-[12px] font-medium text-[#756a6e]">{item.label}</p>
										<p className="mt-1 text-[27px] font-bold leading-none tracking-[-0.04em] text-[#282326]">{item.count}</p>
									</div>
									<span className="mb-0.5 text-[10px] text-[#a89a9e]">{item.note}</span>
								</div>
							</button>
						);
					})}
				</section>

				<section className="overflow-hidden rounded-[13px] border border-[#f0e2e4] bg-white shadow-[0_7px_24px_rgba(79,20,31,0.045)]">
					<div className="flex flex-wrap items-end gap-3 border-b border-[#f1e7e8] bg-white px-4 py-4 sm:px-5 lg:flex-nowrap">
						<label className="flex min-w-[170px] flex-col gap-1.5">
							<span className="text-[10px] font-bold uppercase tracking-[0.11em] text-[#84777b]">Form type</span>
							<select value={formFilter} onChange={(event) => updateFormFilter(event.target.value as FormFilter)} className="h-[40px] rounded-[7px] border border-[#eadde0] bg-white px-3 text-[12px] font-medium text-[#433b3e] outline-none transition focus:border-[#d90012] focus:ring-2 focus:ring-[#d90012]/10">
								<option>All forms</option>
								{formTypes.map((type) => <option key={type}>{type}</option>)}
							</select>
						</label>
						<label className="flex min-w-[145px] flex-col gap-1.5">
							<span className="text-[10px] font-bold uppercase tracking-[0.11em] text-[#84777b]">Date range</span>
							<select value={dateFilter} onChange={(event) => { setDateFilter(event.target.value); setPage(1); }} className="h-[40px] rounded-[7px] border border-[#eadde0] bg-white px-3 text-[12px] font-medium text-[#433b3e] outline-none transition focus:border-[#d90012] focus:ring-2 focus:ring-[#d90012]/10">
								<option value="Any time">Any time</option>
								<option value="7">Last 7 days</option>
								<option value="30">Last 30 days</option>
								<option value="90">Last 90 days</option>
							</select>
						</label>
						<label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
							<span className="text-[10px] font-bold uppercase tracking-[0.11em] text-[#84777b]">Search submissions</span>
							<span className="flex h-[40px] items-center gap-2 rounded-[7px] border border-[#eadde0] px-3 text-[#a89a9e] transition focus-within:border-[#d90012] focus-within:ring-2 focus-within:ring-[#d90012]/10">
								<Icon name="search" size={16} />
								<input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name, phone, or code..." className="w-full bg-transparent text-[12px] text-[#433b3e] outline-none placeholder:text-[#b4a8ab]" />
							</span>
						</label>
						<button type="button" onClick={exportSubmissions} className="inline-flex h-[40px] shrink-0 items-center justify-center gap-2 rounded-[7px] bg-[#d90012] px-4 text-[12px] font-semibold text-white shadow-[0_3px_7px_rgba(217,0,18,0.16)] transition hover:bg-[#bd0010] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d90012]">
							<Icon name="download" size={15} /> Export
						</button>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
						<div>
							<h2 className="text-[15px] font-bold text-[#2c2629]">All submissions <span className="ml-1.5 rounded-full bg-[#fff0f1] px-2 py-0.5 text-[10px] font-bold text-[#bf2635]">{filteredSubmissions.length}</span></h2>
							<p className="mt-1 text-[11px] text-[#998c90]">Latest responses from your public forms</p>
						</div>
						<div className="flex items-center gap-2 text-[11px] text-[#8a7e82]">
							<Icon name="calendar" size={14} className="text-[#bd777e]" />
							Updated just now
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full min-w-[850px] border-collapse text-left">
							<thead>
								<tr className="border-y border-[#f2e9ea] bg-[#fffafb]">
									{(["Date", "Form type", "Name / business", "Phone", "Status", "Actions"] as const).map((heading) => (
										<th key={heading} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-[#95888c]">{heading}</th>
									))}
								</tr>
							</thead>
							<tbody>
								{visibleSubmissions.map((submission) => (
									<tr key={submission.id} className="group border-b border-[#f4eeee] transition-colors last:border-b-0 hover:bg-[#fffafb]">
										<td className="whitespace-nowrap px-5 py-3.5 text-[12px] font-medium text-[#574d51]">{formatDate(submission.created)}</td>
										<td className="px-5 py-3.5">
											<span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-semibold ${typeTone[submission.type]}`}>
												<Icon name={typeIcon[submission.type]} size={13} />{submission.type}
											</span>
										</td>
										<td className="px-5 py-3.5">
											<div className="font-semibold text-[12px] text-[#352d31]">{submission.name}</div>
											<div className="mt-0.5 font-mono text-[10px] text-[#a39599]">{submission.code}</div>
										</td>
										<td className="whitespace-nowrap px-5 py-3.5 text-[12px] text-[#685e62]">{submission.phone}</td>
										<td className="px-5 py-3.5">
											<span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${submission.status === "Active" ? "text-[#258052]" : "text-[#a64a50]"}`}>
												<span className={`h-1.5 w-1.5 rounded-full ${submission.status === "Active" ? "bg-[#2eaa6b]" : "bg-[#d90012]"}`} />{submission.status}
											</span>
										</td>
										<td className="px-5 py-3.5">
											<button type="button" onClick={() => setSelectedId(submission.id)} className="inline-flex h-[31px] items-center gap-1.5 rounded-[6px] border border-[#efc5c9] bg-white px-2.5 text-[11px] font-semibold text-[#c41b2b] transition hover:border-[#d90012] hover:bg-[#fff4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d90012]">
												<Icon name="eye" size={14} /> View
											</button>
										</td>
									</tr>
								))}
								{visibleSubmissions.length === 0 && (
									<tr><td colSpan={6} className="px-5 py-16 text-center text-[13px] text-[#8b7f83]">No submissions match these filters.</td></tr>
								)}
							</tbody>
						</table>
					</div>

					<footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f2e9ea] px-5 py-3.5">
						<p className="text-[11px] text-[#93868a]">Showing <span className="font-semibold text-[#51484b]">{filteredSubmissions.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredSubmissions.length)}</span> of <span className="font-semibold text-[#51484b]">{filteredSubmissions.length}</span> submissions</p>
						<div className="flex items-center gap-1.5">
							<button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid h-8 w-8 place-items-center rounded-[6px] border border-[#ebdfe1] bg-white text-[#766a6e] transition hover:bg-[#fff4f4] disabled:cursor-not-allowed disabled:opacity-40"><Icon name="chevron-left" size={16} /></button>
							{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
								<button key={number} type="button" aria-current={page === number ? "page" : undefined} onClick={() => setPage(number)} className={`grid h-8 min-w-8 place-items-center rounded-[6px] px-2 text-[11px] font-semibold transition ${page === number ? "bg-[#d90012] text-white shadow-[0_2px_5px_rgba(217,0,18,0.17)]" : "border border-[#ebdfe1] bg-white text-[#766a6e] hover:bg-[#fff4f4]"}`}>{number}</button>
							))}
							<button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="grid h-8 w-8 place-items-center rounded-[6px] border border-[#ebdfe1] bg-white text-[#766a6e] transition hover:bg-[#fff4f4] disabled:cursor-not-allowed disabled:opacity-40"><Icon name="chevron-right" size={16} /></button>
						</div>
					</footer>
				</section>
			</div>

			{selectedSubmission && (
				<div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#29171a]/35 p-4 backdrop-blur-[2px] sm:p-8" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }}>
					<section role="dialog" aria-modal="true" aria-labelledby="submission-modal-title" className="my-auto w-full max-w-[790px] overflow-hidden rounded-[13px] bg-white shadow-[0_22px_75px_rgba(37,13,17,0.27)]">
						<header className="flex items-start justify-between gap-4 bg-[#c90012] px-6 py-5 text-white sm:px-8">
							<div>
								<div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-white/70"><Icon name="handshake" size={15} /> Partner application</div>
								<h2 id="submission-modal-title" className="text-[20px] font-bold leading-tight">Partner Application Details</h2>
								<p className="mt-1 text-[11px] text-white/75">Review the submitted business information</p>
							</div>
							<button type="button" onClick={() => setSelectedId(null)} aria-label="Close details" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white"><Icon name="close" size={18} /></button>
						</header>

						<div className="max-h-[calc(100vh-220px)] overflow-y-auto px-6 py-5 sm:px-8 sm:py-6">
							<div className="mb-5 flex flex-wrap items-center justify-between gap-3">
								<div>
									<p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#a29498]">Business name</p>
									<h3 className="mt-1 text-[19px] font-bold text-[#30282c]">{selectedSubmission.name}</h3>
								</div>
								<span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${selectedSubmission.status === "Active" ? "bg-[#edf9f2] text-[#237e50]" : "bg-[#fff0f1] text-[#b62634]"}`}><span className={`h-1.5 w-1.5 rounded-full ${selectedSubmission.status === "Active" ? "bg-[#2eaa6b]" : "bg-[#d90012]"}`} />{selectedSubmission.status}</span>
							</div>

							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<Detail label="Submission ID" value={selectedSubmission.id} mono />
								<Detail label="Application code" value={selectedSubmission.code} mono />
								<Detail label="Primary phone" value={selectedSubmission.phone} icon="phone" />
								<Detail label="Business type" value={selectedSubmission.businessType} icon="building" />
								<Detail label="Secondary phone" value={selectedSubmission.secondaryPhone} icon="phone" />
								<Detail label="Business location" value={selectedSubmission.location} icon="pin" />
								<Detail label="Business email" value={selectedSubmission.businessEmail} />
								<Detail label="Role" value={selectedSubmission.role} icon="user" />
								<Detail label="Contact email" value={selectedSubmission.contactEmail} />
								<Detail label="Created date" value={formatDate(selectedSubmission.created)} icon="calendar" />
								<Detail label="Last modified" value={formatDate(selectedSubmission.modified)} icon="calendar" />
								<div className="rounded-[8px] border border-[#f0e4e6] bg-[#fffafb] px-3.5 py-3 sm:col-span-2">
									<p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#a29498]">Business details</p>
									<p className="mt-1.5 text-[12px] leading-5 text-[#554b4f]">{selectedSubmission.details}</p>
								</div>
							</div>
						</div>

						<footer className="flex flex-col-reverse gap-2 border-t border-[#f0e7e8] bg-[#fffdfd] px-6 py-4 sm:flex-row sm:justify-end sm:px-8">
							<button type="button" onClick={() => setSelectedId(null)} className="h-10 rounded-[7px] border border-[#e7dadd] bg-white px-4 text-[12px] font-semibold text-[#62575b] transition hover:bg-[#fff6f6]">Close</button>
						</footer>
					</section>
				</div>
			)}
		</main>
	);
}

function Detail({ label, value, icon, mono = false }: { label: string; value: string; icon?: IconName; mono?: boolean }) {
	return (
		<div className="min-w-0 rounded-[8px] border border-[#f0e4e6] bg-white px-3.5 py-3">
			<p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#a29498]">{label}</p>
			<p className={`mt-1.5 flex min-w-0 items-center gap-1.5 break-words text-[12px] font-medium text-[#494044] ${mono ? "font-mono text-[11px]" : ""}`}>
				{icon && <Icon name={icon} size={13} className="shrink-0 text-[#bd727b]" />}
				{value}
			</p>
		</div>
	);
}