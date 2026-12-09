import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { IconAlertTriangle, IconCheck, IconDownload, IconFileSpreadsheet, IconTableImport, IconUpload } from "@tabler/icons-react";
import { IMPORT_ENTITIES, IMPORT_ENTITY_KEYS, type ImportEntity, type ImportField } from "@shared/domain";
import { api } from "@/lib/api";
import { downloadCsv, parseCsv, type CsvTable } from "@/lib/csv";
import { useBranch } from "@/lib/hooks";
import { useOrg } from "@/lib/session";
import { toast } from "@/lib/store";
import { Badge, Button, Card, Field, PageHeader, Progress, Select } from "@/components/ui";

interface Issue {
  row: number;
  kind: "skipped" | "error";
  message: string;
}
interface Result {
  created: number;
  skipped: number;
  failed: number;
  issues: Issue[];
  dryRun: boolean;
}

const BATCH = 100;
const MAX_ROWS = 20_000;

/** One realistic example row per import, used for the downloadable template. */
const SAMPLE: Record<ImportEntity, Record<string, string>> = {
  customers: { name: "Ananya Krishnan", phone: "9876543210", email: "ananya@example.com", city: "Karaikal", type: "Individual", source: "Referral", tags: "wedding, repeat", notes: "Prefers WhatsApp" },
  leads: { name: "Rohan Mehta", phone: "9812345678", email: "", eventType: "Wedding", eventDate: "13.03.2027", location: "Karaikal", budget: "175000", source: "Instagram", status: "Quotation sent", priority: "High", createdAt: "22.10.2026", notes: "Wedding and reception" },
  bookings: { customerName: "Sundramoorthy", phone: "9843012345", email: "", title: "Sundramoorthy Wedding", eventType: "Wedding", eventDate: "13.03.2025", eventEndDate: "14.03.2025", venue: "Karaikal", city: "Karaikal", totalAmount: "175000", amountPaid: "175000", paymentDate: "14.03.2025", paymentMethod: "UPI", status: "Completed", bookingNumber: "", notes: "Traditional + candid, drone" },
  expenses: { date: "05.01.2025", amount: "12500", category: "Travel", description: "Cab to Chidambaram shoot", vendor: "Sri Travels" },
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Match each field to a spreadsheet column by its heading. */
function autoMap(fields: readonly ImportField[], headers: string[]) {
  const map: Record<string, number> = {};
  const taken = new Set<number>();
  for (const f of fields) {
    const names = [norm(f.label), norm(f.key), ...f.aliases.map(norm)];
    const idx = headers.findIndex((h, i) => !taken.has(i) && names.includes(norm(h)));
    if (idx >= 0) {
      map[f.key] = idx;
      taken.add(idx);
    }
  }
  return map;
}

export default function ImportData() {
  const { branches } = useOrg();
  const current = useBranch();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [entity, setEntity] = useState<ImportEntity>("customers");
  const [branchId, setBranchId] = useState(current ?? branches[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; table: CsvTable } | null>(null);
  const [map, setMap] = useState<Record<string, number>>({});
  const [check, setCheck] = useState<Result | null>(null);
  const [done, setDone] = useState<Result | null>(null);
  const [progress, setProgress] = useState<{ mode: "check" | "import"; at: number } | null>(null);
  const [drag, setDrag] = useState(false);

  const spec = IMPORT_ENTITIES[entity];
  const fields: readonly ImportField[] = spec.fields;
  const total = file?.table.rows.length ?? 0;
  const missing = fields.filter((f) => f.required && map[f.key] === undefined);
  const stale = () => { setCheck(null); setDone(null); };

  const load = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.(csv|tsv|txt)$/i.test(f.name)) return toast.error("That isn't a CSV file", "In Excel or Google Sheets use File → Save as / Download → CSV, then choose that file.");
    const table = parseCsv(await f.text());
    if (!table.headers.length || !table.rows.length) return toast.error("The file looks empty", "It needs a heading row and at least one row of data.");
    if (table.rows.length > MAX_ROWS) return toast.error("That file is too large", `Import up to ${MAX_ROWS.toLocaleString("en-IN")} rows at a time.`);
    setFile({ name: f.name, table });
    setMap(autoMap(fields, table.headers));
    stale();
  };

  const pickEntity = (e: ImportEntity) => {
    setEntity(e);
    if (file) setMap(autoMap(IMPORT_ENTITIES[e].fields, file.table.headers));
    stale();
  };

  const rowsAsObjects = useMemo(() => {
    if (!file) return [];
    return file.table.rows.map((r) => Object.fromEntries(Object.entries(map).map(([key, idx]) => [key, (r[idx] ?? "").trim()])));
  }, [file, map]);

  const run = async (dryRun: boolean) => {
    const sum: Result = { created: 0, skipped: 0, failed: 0, issues: [], dryRun };
    setProgress({ mode: dryRun ? "check" : "import", at: 0 });
    try {
      for (let offset = 0; offset < rowsAsObjects.length; offset += BATCH) {
        const r = await api.post<{ data: Result }>(`/import/${entity}`, { branchId, dryRun, offset, rows: rowsAsObjects.slice(offset, offset + BATCH) });
        sum.created += r.data.created;
        sum.skipped += r.data.skipped;
        sum.failed += r.data.failed;
        sum.issues.push(...r.data.issues);
        setProgress({ mode: dryRun ? "check" : "import", at: Math.min(rowsAsObjects.length, offset + BATCH) });
      }
      if (dryRun) setCheck(sum);
      else {
        setDone(sum);
        setCheck(null);
        qc.invalidateQueries();
        toast.success(`${sum.created.toLocaleString("en-IN")} ${spec.label.toLowerCase()} imported`);
      }
    } catch (e) {
      // Rows before the failure are already saved; re-running skips them as duplicates.
      toast.error(dryRun ? "Couldn't check the file" : "The import stopped part-way", `${(e as Error).message}. ${dryRun ? "" : `${sum.created} rows were saved — run it again to continue; rows already imported are skipped.`}`);
      if (!dryRun && sum.created) qc.invalidateQueries();
    } finally {
      setProgress(null);
    }
  };

  const result = done ?? check;
  const issuesCsv = () => result && downloadCsv(`import-issues-${entity}.csv`, ["Row", "Result", "Reason"], result.issues.map((i) => [String(i.row), i.kind === "error" ? "Not imported" : "Skipped", i.message]));
  const template = () => downloadCsv(`${entity}-template.csv`, fields.map((f) => f.label), [fields.map((f) => SAMPLE[entity][f.key] ?? "")]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader icon={<IconTableImport />} title="Import data" description="Bring in records from a spreadsheet — including past years. Nothing is saved until you have checked the file." />
      <div className="space-y-6">
        <Card title="1 · What are you importing?">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Type of data">
            {IMPORT_ENTITY_KEYS.map((key) => (
              <button key={key} type="button" role="radio" aria-checked={entity === key} onClick={() => pickEntity(key)} className={clsx("rounded-xl border p-3.5 text-left transition", entity === key ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-ink-200 hover:border-ink-300")}>
                <p className="text-sm font-semibold text-ink-900">{IMPORT_ENTITIES[key].label}</p>
                <p className="mt-1 text-[12.5px] leading-snug text-ink-500">{IMPORT_ENTITIES[key].description}</p>
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Add to branch">
              <Select value={branchId} onChange={(e) => { setBranchId(e.target.value); stale(); }}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-end"><Button icon={<IconDownload size={16} />} onClick={template}>Download a template</Button></div>
          </div>
        </Card>

        <Card title="2 · Choose your file" description="CSV from Excel, Google Sheets or your old software. Dates like 22.10.2026 and amounts like Rs 1,25,000/- are understood.">
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files[0]); }}
            className={clsx("flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition", drag ? "border-brand-500 bg-brand-50" : "border-ink-200 hover:border-ink-300")}
          >
            {file ? <IconFileSpreadsheet size={28} className="text-brand-600" /> : <IconUpload size={28} className="text-ink-400" />}
            {file ? (
              <><p className="text-sm font-medium text-ink-900">{file.name}</p><p className="text-[12.5px] text-ink-500">{total.toLocaleString("en-IN")} rows · {file.table.headers.length} columns · click to choose a different file</p></>
            ) : (
              <><p className="text-sm font-medium text-ink-900">Drop a CSV here or click to browse</p><p className="text-[12.5px] text-ink-500">The first row must be the column headings.</p></>
            )}
          </button>
        </Card>

        {file && (
          <Card title="3 · Match your columns" description="We matched what we could from the headings. Fix anything that is wrong; unmatched columns are ignored." bodyClassName="p-0">
            <ul className="divide-y divide-ink-100">
              {fields.map((f) => {
                const idx = map[f.key];
                const sample = idx === undefined ? "" : file.table.rows.find((r) => (r[idx] ?? "").trim())?.[idx] ?? "";
                return (
                  <li key={f.key} className="grid items-center gap-x-4 gap-y-1.5 px-5 py-3 max-md:px-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)_minmax(0,1fr)]">
                    <div>
                      <p className="text-sm font-medium text-ink-900">{f.label}{f.required && <span className="text-rose-500"> *</span>}</p>
                      {f.hint && <p className="text-[11.5px] text-ink-400">{f.hint}</p>}
                    </div>
                    <Select aria-label={`Column for ${f.label}`} value={idx === undefined ? "" : String(idx)} onChange={(e) => { const next = { ...map }; if (e.target.value === "") delete next[f.key]; else next[f.key] = Number(e.target.value); setMap(next); stale(); }}>
                      <option value="">— not in my file —</option>
                      {file.table.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                    </Select>
                    <p className="truncate text-[12.5px] text-ink-500">{sample ? <>e.g. <span className="text-ink-700">{sample}</span></> : idx === undefined ? "" : "(empty in the first rows)"}</p>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {file && (
          <Card title="4 · Check, then import">
            {missing.length > 0 && <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-800"><IconAlertTriangle size={16} className="mt-0.5 shrink-0" /> Match a column for {missing.map((m) => m.label).join(" and ")} to continue.</p>}
            {progress && (
              <div className="mb-4">
                <p className="mb-1.5 text-[13px] text-ink-600">{progress.mode === "check" ? "Checking" : "Importing"} row {progress.at.toLocaleString("en-IN")} of {total.toLocaleString("en-IN")}…</p>
                <Progress value={(progress.at / Math.max(1, total)) * 100} />
              </div>
            )}
            {result && !progress && (
              <div className="mb-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-emerald-50 p-3"><p className="text-[11.5px] font-medium uppercase tracking-wide text-emerald-700">{done ? "Imported" : "Ready to import"}</p><p className="mt-0.5 font-display text-2xl font-semibold tabular-nums text-emerald-800">{result.created.toLocaleString("en-IN")}</p></div>
                  <div className="rounded-xl bg-ink-50 p-3"><p className="text-[11.5px] font-medium uppercase tracking-wide text-ink-500">Already there</p><p className="mt-0.5 font-display text-2xl font-semibold tabular-nums text-ink-800">{result.skipped.toLocaleString("en-IN")}</p></div>
                  <div className={clsx("rounded-xl p-3", result.failed ? "bg-rose-50" : "bg-ink-50")}><p className={clsx("text-[11.5px] font-medium uppercase tracking-wide", result.failed ? "text-rose-700" : "text-ink-500")}>Need fixing</p><p className={clsx("mt-0.5 font-display text-2xl font-semibold tabular-nums", result.failed ? "text-rose-800" : "text-ink-800")}>{result.failed.toLocaleString("en-IN")}</p></div>
                </div>
                {result.issues.length > 0 && (
                  <div className="mt-3 overflow-hidden rounded-xl border border-ink-200">
                    <div className="flex items-center justify-between gap-3 border-b border-ink-100 bg-ink-50/60 px-3.5 py-2">
                      <p className="text-[12.5px] font-medium text-ink-700">{result.issues.length.toLocaleString("en-IN")} rows {done ? "were not imported" : "will not be imported"}</p>
                      <Button size="sm" variant="ghost" icon={<IconDownload size={14} />} onClick={issuesCsv}>Download list</Button>
                    </div>
                    <ul className="max-h-64 divide-y divide-ink-100 overflow-y-auto scrollbar-thin text-[13px]">
                      {result.issues.slice(0, 200).map((i, k) => (
                        <li key={k} className="flex items-start gap-3 px-3.5 py-2">
                          <span className="w-16 shrink-0 tabular-nums text-ink-400">Row {i.row}</span>
                          <span className="min-w-0 flex-1 text-ink-700">{i.message}</span>
                          <Badge tone={i.kind === "error" ? "red" : "gray"}>{i.kind === "error" ? "Fix" : "Skipped"}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {done && <p className="mt-3 flex items-center gap-2 text-[13px] text-emerald-700"><IconCheck size={16} /> Import finished. Fix the rows listed above in your file and import it again — rows already saved are skipped.</p>}
              </div>
            )}
            <div className="flex flex-wrap gap-2.5">
              <Button variant={check ? "secondary" : "primary"} disabled={!!missing.length || !!progress || !branchId} loading={progress?.mode === "check"} onClick={() => run(true)}>{check ? "Check again" : `Check ${total.toLocaleString("en-IN")} rows`}</Button>
              {check && !done && <Button variant="primary" disabled={!check.created || !!progress} loading={progress?.mode === "import"} onClick={() => run(false)}>Import {check.created.toLocaleString("en-IN")} rows</Button>}
            </div>
            <p className="mt-3 text-[12.5px] text-ink-500">Checking saves nothing. Imported records create no tasks and send no messages to clients.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
