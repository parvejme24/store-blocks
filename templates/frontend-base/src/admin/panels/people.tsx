"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, ChevronDown, Crown, Mail, MapPin, Phone, RefreshCw, ShieldCheck, SlidersHorizontal, UserPlus, Users } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { MEMBERSHIP_OPTIONS, ROLE_OPTIONS, customerSchema, fromMinor, newId, toInt, toMinor, useEntityForm, PAYMENT_METHOD_LABEL } from "../demo/schemas";
import {
  DEFAULT_MEMBERSHIP_RULES,
  customerMetrics,
  evaluateMembershipTier,
  loadMembershipRules,
  saveMembershipRules,
  type MembershipRule,
  type MembershipRuleMatch
} from "../demo/membership-rules";
import { OrderTimeline } from "@/components/store/OrderTimeline";
import { orderTimelineSteps } from "@/lib/order-timeline";
import { formatDisplayDate } from "@/lib/dates";
import { ORDER_TONE, PAYMENT_TONE } from "./sales";
import type { DemoCustomer, DemoDataset, DemoUpdate, MembershipTier, UserRole } from "../demo/dataset";
import { BUTTON, ConfirmDialog, EmptyRow, EmptyState, Field, INPUT, Panel, Pill, RowActions, Sheet, SheetFooter, StatCard, Table, Td, TEXTAREA, Toolbar, Tr, Toggle, type Tone } from "../ui/primitives";
import { formatPrice } from "@/lib/format";


const ROLE_TONE: Record<UserRole, Tone> = { customer: "neutral", manager: "info", staff: "warn" };

const MEMBERSHIP_BADGE_CLASS: Record<MembershipTier, string> = {
  standard: "border-border bg-muted/60 text-muted-foreground hover:bg-muted",
  silver: "border-slate-400/40 bg-slate-500/12 text-slate-700 hover:bg-slate-500/20 dark:text-slate-300",
  gold: "border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-400",
  premium: "border-violet-500/40 bg-violet-500/15 text-violet-700 hover:bg-violet-500/25 dark:text-violet-300",
  elite: "border-rose-500/40 bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:text-rose-300"
};

const MEMBERSHIP_DOT_CLASS: Record<MembershipTier, string> = {
  standard: "bg-muted-foreground",
  silver: "bg-slate-400",
  gold: "bg-amber-500",
  premium: "bg-violet-500",
  elite: "bg-rose-500"
};

type UserValues = {
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  role: UserRole;
  membership: MembershipTier;
  active: boolean;
};

function UserForm({
  existing,
  data,
  onSave,
  onCancel
}: {
  existing?: DemoCustomer;
  data: DemoDataset;
  onSave: (user: DemoCustomer) => void;
  onCancel: () => void;
}) {
  const form = useEntityForm<UserValues>(
    {
      name: existing?.name ?? "",
      email: existing?.email ?? "",
      phone: existing?.phone ?? "",
      city: existing?.city ?? "",
      address: existing?.address ?? "",
      role: existing?.role ?? "customer",
      membership: existing?.membership ?? "standard",
      active: existing?.active ?? true
    },
    customerSchema
  );
  const { values, errors, set, fail } = form;
  const submit = form.submit((v) => {
    const email = v.email.trim().toLowerCase();
    if (data.customers.some((c) => c.email === email && c.id !== existing?.id)) return fail("email", "Another user already has this email.");
    onSave({
      id: existing?.id ?? newId("user"),
      name: v.name.trim(),
      email,
      phone: v.phone.trim(),
      city: v.city.trim(),
      address: v.address.trim(),
      role: v.role,
      membership: v.membership,
      active: v.active,
      currency: existing?.currency ?? data.settings.currency,
      joined: existing?.joined ?? new Date().toISOString().slice(0, 10)
    });
  });

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-6 px-6 py-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name} className="sm:col-span-2">
            <input value={values.name} onChange={(e) => set("name", e.target.value)} className={INPUT} aria-invalid={!!errors.name} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input type="email" value={values.email} onChange={(e) => set("email", e.target.value)} className={INPUT} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input inputMode="tel" value={values.phone} onChange={(e) => set("phone", e.target.value)} className={INPUT} aria-invalid={!!errors.phone} />
          </Field>
          <Field label="City" error={errors.city}>
            <input value={values.city} onChange={(e) => set("city", e.target.value)} className={INPUT} aria-invalid={!!errors.city} />
          </Field>
          <Field label="Delivery address" error={errors.address} className="sm:col-span-2">
            <textarea value={values.address} onChange={(e) => set("address", e.target.value)} rows={2} className={TEXTAREA} aria-invalid={!!errors.address} />
          </Field>
          <Field control>
            <Select<UserRole>
              label="Role"
              value={values.role}
              options={ROLE_OPTIONS.map((r) => ({ value: r.value as UserRole, label: r.label, description: r.description }))}
              onChange={(v) => set("role", v)}
            />
          </Field>
          <Field control>
            <Select<MembershipTier>
              label="Membership tier"
              value={values.membership}
              options={MEMBERSHIP_OPTIONS.map((m) => ({ value: m.value as MembershipTier, label: m.label, description: m.description }))}
              onChange={(v) => set("membership", v)}
            />
          </Field>
        </div>
        <Toggle
          checked={values.active}
          onChange={(v) => set("active", v)}
          label="Account active"
          description="Suspended users cannot sign in or place orders."
        />
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>{existing ? "Save user" : "Create user"}</button>
      </SheetFooter>
    </form>
  );
}

function MembershipRulesSheet({
  initialRules,
  currency,
  onSave,
  onSaveAndApply,
  onClose
}: {
  initialRules: MembershipRule[];
  currency: string;
  onSave: (rules: MembershipRule[]) => void;
  onSaveAndApply: (rules: MembershipRule[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<MembershipRule[]>(initialRules);

  function patch(tier: MembershipTier, change: Partial<MembershipRule>) {
    setDraft((cur) => cur.map((r) => (r.tier === tier ? { ...r, ...change } : r)));
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-4 px-4 py-6 sm:px-6">
        <p className="rounded-xl border border-border/80 bg-muted/40 p-3.5 text-xs leading-relaxed text-muted-foreground">
          Rules are evaluated from <strong className="text-foreground">highest tier (Elite)</strong> down to <strong className="text-foreground">Standard</strong> using each customer&apos;s non-cancelled orders. Choose <strong className="text-foreground">Any (OR)</strong> if meeting one threshold qualifies, or <strong className="text-foreground">All (AND)</strong> to require every active threshold.
        </p>

        {draft
          .filter((r) => r.tier !== "standard")
          .map((rule) => (
            <div key={rule.tier} className="space-y-3 rounded-xl border border-border/80 bg-background/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${MEMBERSHIP_BADGE_CLASS[rule.tier]}`}>
                  <span className={`h-2 w-2 rounded-full ${MEMBERSHIP_DOT_CLASS[rule.tier]}`} aria-hidden="true" />
                  {rule.label}
                </span>
                <Toggle
                  checked={rule.enabled}
                  onChange={(enabled) => patch(rule.tier, { enabled })}
                  label={rule.enabled ? "Auto-rule active" : "Disabled"}
                />
              </div>

              <div className={`grid gap-3 sm:grid-cols-4 ${rule.enabled ? "" : "opacity-50"}`}>
                <Field label={`Min spent (${currency})`}>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    disabled={!rule.enabled}
                    value={Math.round(Number(fromMinor(rule.minSpentMinor)))}
                    onChange={(e) => patch(rule.tier, { minSpentMinor: Math.max(0, toMinor(e.target.value)) })}
                    className={INPUT}
                  />
                </Field>
                <Field label="Min orders">
                  <input
                    type="number"
                    min={0}
                    step="1"
                    disabled={!rule.enabled}
                    value={rule.minOrders}
                    onChange={(e) => patch(rule.tier, { minOrders: Math.max(0, toInt(e.target.value)) })}
                    className={INPUT}
                  />
                </Field>
                <Field label="Min item qty">
                  <input
                    type="number"
                    min={0}
                    step="1"
                    disabled={!rule.enabled}
                    value={rule.minItems}
                    onChange={(e) => patch(rule.tier, { minItems: Math.max(0, toInt(e.target.value)) })}
                    className={INPUT}
                  />
                </Field>
                <Field control>
                  <Select<MembershipRuleMatch>
                    label="Match rule"
                    value={rule.match}
                    options={[
                      { value: "any", label: "Any (OR)" },
                      { value: "all", label: "All (AND)" }
                    ]}
                    onChange={(match) => patch(rule.tier, { match })}
                  />
                </Field>
                <Field label="Tier benefit / note" className="sm:col-span-4">
                  <input
                    value={rule.perkNote}
                    onChange={(e) => patch(rule.tier, { perkNote: e.target.value })}
                    placeholder="e.g. Free delivery or priority support"
                    className={INPUT}
                  />
                </Field>
              </div>
            </div>
          ))}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_MEMBERSHIP_RULES)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Reset to default rules
          </button>
        </div>
      </div>

      <SheetFooter>
        <button type="button" onClick={onClose} className={BUTTON.secondary}>Cancel</button>
        <button type="button" onClick={() => onSave(draft)} className={BUTTON.secondary}>
          Save rules
        </button>
        <button type="button" onClick={() => onSaveAndApply(draft)} className={BUTTON.primary}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Save & apply to all
        </button>
      </SheetFooter>
    </div>
  );
}

export function PeoplePanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [tier, setTier] = useState<"all" | MembershipTier>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkTier, setBulkTier] = useState<MembershipTier>("gold");
  const [rules, setRules] = useState<MembershipRule[]>(DEFAULT_MEMBERSHIP_RULES);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesNotice, setRulesNotice] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ mode: "new" } | { mode: "edit"; id: string } | null>(null);
  const [pending, setPending] = useState<DemoCustomer | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = data.customers.find((c) => c.id === detailId);

  useEffect(() => {
    setRules(loadMembershipRules());
  }, []);

  function handleSaveRules(nextRules: MembershipRule[]) {
    setRules(nextRules);
    saveMembershipRules(nextRules);
    setRulesOpen(false);
    setRulesNotice("Membership rules saved for future sessions.");
  }

  function handleSaveAndApplyRules(nextRules: MembershipRule[]) {
    setRules(nextRules);
    saveMembershipRules(nextRules);
    let updatedCount = 0;
    update((d) => ({
      ...d,
      customers: d.customers.map((c) => {
        const metrics = customerMetrics(c.id, d.orders);
        const nextTier = evaluateMembershipTier(metrics, nextRules);
        if (nextTier !== c.membership) updatedCount += 1;
        return { ...c, membership: nextTier };
      })
    }));
    setRulesOpen(false);
    setRulesNotice(`Rules saved & applied to all customers (${updatedCount} ${updatedCount === 1 ? "tier" : "tiers"} updated).`);
  }

  // Order figures are computed from the orders, so they stay right after edits.
  const stats = (id: string) => {
    const mine = data.orders.filter((o) => o.customerId === id);
    return { count: mine.length, spent: mine.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.totalMinor, 0) };
  };

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.customers
      .filter((c) => role === "all" || c.role === role)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q));
  }, [data.customers, role, query]);

  const tierCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseFiltered.length };
    for (const m of MEMBERSHIP_OPTIONS) counts[m.value] = 0;
    for (const c of baseFiltered) counts[c.membership] = (counts[c.membership] ?? 0) + 1;
    return counts;
  }, [baseFiltered]);

  const visible = baseFiltered.filter((c) => tier === "all" || c.membership === tier);
  const visibleIds = visible.map((c) => c.id);
  const selectedVisible = selected.filter((id) => visibleIds.includes(id));
  const allChecked = visible.length > 0 && selectedVisible.length === visible.length;
  const someChecked = selectedVisible.length > 0 && !allChecked;
  const toggleAll = () => setSelected(allChecked ? [] : visibleIds);
  const toggleOne = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  function setMembership(ids: string[], next: MembershipTier) {
    const setIds = new Set(ids);
    update((d) => ({
      ...d,
      customers: d.customers.map((c) => (setIds.has(c.id) ? { ...c, membership: next } : c))
    }));
  }

  const editing = sheet?.mode === "edit" ? data.customers.find((c) => c.id === sheet.id) : undefined;
  const active = data.customers.filter((c) => c.active).length;
  const vipCount = data.customers.filter((c) => c.membership === "elite" || c.membership === "premium" || c.membership === "gold").length;

  function save(user: DemoCustomer) {
    update((d) => ({
      ...d,
      customers: d.customers.some((c) => c.id === user.id) ? d.customers.map((c) => (c.id === user.id ? user : c)) : [user, ...d.customers],
      // Keep order records in step with the customer's name and contact details.
      orders: d.orders.map((o) => (o.customerId === user.id ? { ...o, customer: user.name, email: user.email, phone: user.phone, city: user.city } : o))
    }));
    setSheet(null);
  }

  const blocked = pending && stats(pending.id).count > 0 ? "This user has orders. Suspend the account instead, so order history stays intact." : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Users" value={String(data.customers.length)} icon={Users} />
        <StatCard label="Active" value={String(active)} hint={`${data.customers.length - active} suspended`} />
        <StatCard label="VIP Members" value={String(vipCount)} hint="Gold, Premium & Elite" icon={Crown} />
        <StatCard label="Team" value={String(data.customers.filter((c) => c.role !== "customer").length)} hint="Managers and staff" icon={ShieldCheck} />
      </div>

      <Panel
        title="Users & Memberships"
        description="Separate customers into Standard, Silver, Gold, Premium, and Elite tiers manually, in bulk, or with saved auto-rules."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setRulesOpen(true)} className={BUTTON.secondary}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Membership rules
            </button>
            <button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              New user
            </button>
          </div>
        }
      >
        {rulesNotice && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <span>{rulesNotice}</span>
            <button type="button" onClick={() => setRulesNotice(null)} className="underline">Dismiss</button>
          </div>
        )}
        {/* Membership tier tabs */}
        <div role="tablist" aria-label="Membership tier" className="flex w-full gap-1.5 overflow-x-auto pb-1">
          {[{ value: "all" as const, label: "All members" }, ...MEMBERSHIP_OPTIONS.map((m) => ({ value: m.value as MembershipTier, label: m.label }))].map((tab) => {
            const activeTab = tier === tab.value;
            const count = tierCounts[tab.value] ?? 0;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={activeTab}
                onClick={() => setTier(tab.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border/80 bg-background/40 text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                {tab.value !== "all" && <span className={`h-2 w-2 rounded-full ${activeTab ? "bg-primary-foreground" : MEMBERSHIP_DOT_CLASS[tab.value]}`} aria-hidden="true" />}
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                    activeTab ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <Toolbar search={query} onSearch={setQuery} placeholder="Search name, email, or phone">
          <div className="w-44">
            <Select<string>
              label="Role filter"
              value={role}
              options={[{ value: "all", label: "All roles" }, ...ROLE_OPTIONS.map((r) => ({ value: r.value, label: r.label }))]}
              onChange={setRole}
            />
          </div>
        </Toolbar>

        {/* Bulk membership bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/40 px-4 py-2.5 text-sm">
          <label className="flex cursor-pointer items-center gap-3">
            <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} aria-label="Select all shown users" />
            <span className="text-muted-foreground">
              {selectedVisible.length > 0 ? `${selectedVisible.length} selected` : `${visible.length} ${visible.length === 1 ? "user" : "users"} shown`}
            </span>
          </label>
          {selectedVisible.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-36">
                <Select<MembershipTier>
                  label="Set membership"
                  value={bulkTier}
                  options={MEMBERSHIP_OPTIONS.map((m) => ({ value: m.value as MembershipTier, label: m.label }))}
                  onChange={setBulkTier}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setMembership(selectedVisible, bulkTier);
                  setSelected([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Assign {bulkTier}
              </button>
              <button type="button" onClick={() => setSelected([])} className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                Clear
              </button>
            </div>
          )}
        </div>

        {data.customers.length === 0 ? (
          <EmptyState icon={Users} title="No users yet" body="Users appear here after they create an account or place an order." />
        ) : (
          <Table head={["User", "Location", "Orders", "Spent", "Membership", "Role", "Status", ""]}>
            {visible.length === 0 && <EmptyRow colSpan={8}>No users match these filters.</EmptyRow>}
            {visible.map((c) => {
              const s = stats(c.id);
              return (
                <Tr key={c.id}>
                  <Td className="lg:whitespace-nowrap">
                    <label className="flex cursor-pointer items-center gap-3">
                      <Checkbox checked={selected.includes(c.id)} onCheckedChange={() => toggleOne(c.id)} aria-label={`Select ${c.name}`} />
                      <span className="min-w-0">
                        <span className="block font-medium">{c.name}</span>
                        <span className="block text-xs text-muted-foreground">{c.email}</span>
                      </span>
                    </label>
                  </Td>
                  <Td label="Location" className="lg:whitespace-nowrap">
                    <span className="flex flex-col items-end text-right lg:items-start lg:text-left">
                      <span className="block text-sm">{c.city}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{c.phone}</span>
                    </span>
                  </Td>
                  <Td label="Orders" className="tabular-nums lg:whitespace-nowrap">{s.count}</Td>
                  <Td label="Spent" className="tabular-nums font-medium lg:whitespace-nowrap">{formatPrice(s.spent, c.currency)}</Td>
                  <Td label="Membership" className="lg:whitespace-nowrap">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Change membership tier for ${c.name}`}
                          className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${MEMBERSHIP_BADGE_CLASS[c.membership]}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${MEMBERSHIP_DOT_CLASS[c.membership]}`} aria-hidden="true" />
                          <span>{c.membership}</span>
                          <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-40">
                        {MEMBERSHIP_OPTIONS.map((m) => (
                          <DropdownMenuItem
                            key={m.value}
                            onSelect={() => setMembership([c.id], m.value as MembershipTier)}
                            className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium"
                          >
                            <span className="flex items-center gap-2">
                              <span className={`h-2 w-2 rounded-full ${MEMBERSHIP_DOT_CLASS[m.value as MembershipTier]}`} aria-hidden="true" />
                              {m.label}
                            </span>
                            {c.membership === m.value && <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </Td>
                  <Td label="Role" className="lg:whitespace-nowrap">
                    <Pill tone={ROLE_TONE[c.role]}>{c.role}</Pill>
                  </Td>
                  <Td label="Status" className="lg:whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => update((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)) }))}
                      aria-label={`${c.active ? "Suspend" : "Reactivate"} ${c.name}`}
                      className="transition-opacity hover:opacity-80"
                    >
                      <Pill tone={c.active ? "good" : "bad"}>{c.active ? "Active" : "Suspended"}</Pill>
                    </button>
                  </Td>
                  <Td className="w-20 lg:whitespace-nowrap">
                    <RowActions name={c.name} onView={() => setDetailId(c.id)} onEdit={() => setSheet({ mode: "edit", id: c.id })} onDelete={() => setPending(c)} />
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Sheet open={rulesOpen} title="Membership tier rules" description="Set spend, order count, and item quantity rules. Saved in your browser for future use." onClose={() => setRulesOpen(false)} width="max-w-3xl">
        {rulesOpen && (
          <MembershipRulesSheet
            initialRules={rules}
            currency={data.settings.currency}
            onSave={handleSaveRules}
            onSaveAndApply={handleSaveAndApplyRules}
            onClose={() => setRulesOpen(false)}
          />
        )}
      </Sheet>

      <Sheet open={sheet !== null && (sheet.mode === "new" || !!editing)} title={editing ? `Edit ${editing.name}` : "New user"} onClose={() => setSheet(null)} width="max-w-xl">
        {sheet !== null && <UserForm key={sheet.mode === "edit" ? sheet.id : "new"} existing={editing} data={data} onSave={save} onCancel={() => setSheet(null)} />}
      </Sheet>

      <Sheet open={!!detail} title={detail ? detail.name : "Customer"} description={detail ? `Customer since ${formatDisplayDate(detail.joined)}` : undefined} onClose={() => setDetailId(null)} width="max-w-2xl">
        {detail && <CustomerDetail customer={detail} data={data} onEdit={() => { setDetailId(null); setSheet({ mode: "edit", id: detail.id }); }} />}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending?.name ?? "user"}?`}
        body="The account is removed. Users with order history cannot be deleted."
        confirmLabel="Delete user"
        blockedReason={blocked}
        onConfirm={() => {
          if (pending) update((d) => ({ ...d, customers: d.customers.filter((c) => c.id !== pending.id) }));
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/* ============================ Customer detail ============================ */

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Everything the store owner needs about one customer: contact details, every
 * delivery address they have used, lifetime figures, and each order with its timeline.
 */
export function CustomerDetail({ customer, data, onEdit }: { customer: DemoCustomer; data: DemoDataset; onEdit: () => void }) {
  const orders = data.orders.filter((o) => o.customerId === customer.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  const paid = orders.filter((o) => o.status !== "cancelled");
  const spent = paid.reduce((sum, o) => sum + o.totalMinor, 0);
  const addresses = Array.from(
    new Map(
      [{ address: customer.address, city: customer.city, isDefault: true }, ...orders.map((o) => ({ address: o.address, city: o.city, isDefault: false }))].map((a) => [
        `${a.address}|${a.city}`,
        a
      ])
    ).values()
  ).map((a) => ({ ...a, used: orders.filter((o) => o.address === a.address && o.city === a.city).length }));

  return (
    <div className="space-y-8 px-4 py-6 sm:px-6">
      <header className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-lg font-bold text-primary-foreground shadow-lg shadow-primary/25">
          {initials(customer.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{customer.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold capitalize ${MEMBERSHIP_BADGE_CLASS[customer.membership]}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${MEMBERSHIP_DOT_CLASS[customer.membership]}`} aria-hidden="true" />
              {customer.membership}
            </span>
            <Pill tone={ROLE_TONE[customer.role]}>{customer.role}</Pill>
            <Pill tone={customer.active ? "good" : "bad"}>{customer.active ? "Active" : "Suspended"}</Pill>
          </div>
        </div>
        <button type="button" onClick={onEdit} className={BUTTON.secondary}>Edit</button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Contact">
        <a href={`mailto:${customer.email}`} className="flex items-center gap-3 rounded-xl border border-border/80 p-4 text-sm transition-colors hover:bg-accent/40">
          <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 truncate">{customer.email}</span>
        </a>
        <a href={`tel:${customer.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 rounded-xl border border-border/80 p-4 text-sm transition-colors hover:bg-accent/40">
          <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="tabular-nums">{customer.phone}</span>
        </a>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Lifetime figures">
        <StatCard label="Orders" value={String(orders.length)} />
        <StatCard label="Lifetime spend" value={formatPrice(spent, customer.currency)} hint="Excludes cancelled" />
        <StatCard label="Average order" value={formatPrice(paid.length ? Math.round(spent / paid.length) : 0, customer.currency)} />
        <StatCard label="Last order" value={orders[0] ? formatDisplayDate(orders[0].createdAt) : "None"} />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Shipping details</h3>
        <ul className="space-y-2">
          {addresses.map((a) => (
            <li key={`${a.address}|${a.city}`} className="flex items-start gap-3 rounded-xl border border-border/80 p-4 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.address}</p>
                <p className="text-xs text-muted-foreground">
                  {a.city}
                  {a.used > 0 ? ` · used on ${a.used} ${a.used === 1 ? "order" : "orders"}` : ""}
                </p>
              </div>
              {a.isDefault && <Pill tone="info">Default</Pill>}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Orders</h3>
        {orders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <ul className="space-y-2">
            {orders.map((o) => (
              <li key={o.id}>
                <details className="group rounded-xl border border-border/80 open:bg-background/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm marker:hidden">
                    <span className="min-w-0">
                      <span className="block font-semibold">{o.orderNumber}</span>
                      <span className="block text-xs text-muted-foreground">{formatDisplayDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} items · {PAYMENT_METHOD_LABEL[o.paymentMethod]}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="tabular-nums font-medium">{formatPrice(o.totalMinor, o.currency)}</span>
                      <Pill tone={ORDER_TONE[o.status]}>{o.status}</Pill>
                      <Pill tone={PAYMENT_TONE[o.paymentStatus]}>{o.paymentStatus}</Pill>
                    </span>
                  </summary>
                  <div className="space-y-4 border-t border-border/70 p-4">
                    <ul className="space-y-1 text-sm">
                      {o.items.map((item) => (
                        <li key={item.productId} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate text-muted-foreground">{item.quantity}× {item.name}</span>
                          <span className="shrink-0 tabular-nums">{formatPrice(item.unitMinor * item.quantity, o.currency)}</span>
                        </li>
                      ))}
                    </ul>
                    <OrderTimeline steps={orderTimelineSteps(o.status, o.events)} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

