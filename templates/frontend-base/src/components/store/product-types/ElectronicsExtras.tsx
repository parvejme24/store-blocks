import { ShieldCheck } from "lucide-react";

export function WarrantyBadge({ months = 12 }: { months?: number }) {
  const label = months >= 12 ? `${months / 12}-year official warranty` : `${months}-month official warranty`;
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SpecComparisonTable({
  specs
}: {
  specs: Array<{ label: string; values: string[] }>;
}) {
  if (specs.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[420px] text-left text-sm">
        <tbody className="divide-y divide-border/70">
          {specs.map((spec) => (
            <tr key={spec.label}>
              <th className="w-40 bg-muted/40 px-4 py-3 text-xs font-semibold text-muted-foreground">
                {spec.label}
              </th>
              {spec.values.map((val, i) => (
                <td key={`${spec.label}-${i}`} className="px-4 py-3">
                  {val}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
