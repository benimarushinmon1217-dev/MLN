"use client";

import { useState } from "react";
import Link from "next/link";
import { appliances, estimateLoad, matchingCapacitance, parseMonthlyKwh, type LoadEntry } from "@/lib/load-calculator";
import type { ProductChoice } from "@/lib/product-discovery";

type Row = LoadEntry & { id: number };
const format = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

export function LoadCalculator({ choices }: { choices: ProductChoice[] }) {
  const [mode, setMode] = useState<"appliances" | "bill">("appliances");
  const [rows, setRows] = useState<Row[]>([{ id: 0, quantity: "1", watts: String(appliances[0].watts), hours: "" }]);
  const [next, setNext] = useState(1);
  const [bill, setBill] = useState("");
  const [target, setTarget] = useState("");
  const [result, setResult] = useState<{ monthlyKwh: number; dailyKwh?: number; connectedWatts?: number } | null>(null);
  const [error, setError] = useState("");
  const available = appliances.map((item, id) => ({ ...item, id })).filter((item) => !rows.some((row) => row.id === item.id));
  const matches = matchingCapacitance(choices, target);

  function clearResult() { setResult(null); setError(""); }
  function updateRow(id: number, field: keyof LoadEntry, value: string) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value } : row));
    clearResult();
  }
  function calculate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const estimate = mode === "appliances" ? estimateLoad(rows) : null;
    const monthlyKwh = mode === "bill" ? parseMonthlyKwh(bill) : null;
    if (mode === "appliances" ? !estimate : monthlyKwh === null) {
      setResult(null);
      setError("Enter valid quantities, watts and hours, or a valid monthly kWh value.");
      return;
    }
    setError("");
    setResult(estimate ?? { monthlyKwh: monthlyKwh! });
  }
  return <section className="load-calculator silva-panel" aria-labelledby="load-calculator-title">
    <p className="silva-meta">Customer tools</p>
    <h2 id="load-calculator-title">Home electricity calculator</h2>
    <p>Estimate monthly appliance use or enter the kWh shown on your electricity bill. Use the result to prepare a product discussion with MLN.</p>
    <form onSubmit={calculate}>
      <fieldset className="load-mode"><legend>Choose an input method</legend>
        <label><input type="radio" name="load-mode" checked={mode === "appliances"} onChange={() => { setMode("appliances"); clearResult(); }} /> Appliance estimate</label>
        <label><input type="radio" name="load-mode" checked={mode === "bill"} onChange={() => { setMode("bill"); clearResult(); }} /> Monthly bill</label>
      </fieldset>
      {mode === "appliances" ? <>
        <p className="silva-meta">Default wattages are examples. Replace them with the values on your appliance labels. Hours are per day.</p>
        <div className="load-rows">{rows.map((row) => <fieldset className="load-row" key={row.id}>
          <legend>{appliances[row.id].name}</legend>
          {([["quantity", "Quantity", 1, 999, 1], ["watts", "Watts each", 0, 1000000, "any"], ["hours", "Hours per day", 0, 24, "any"]] as const).map(([field, label, min, max, step]) =>
            <label className="silva-field" key={field}>{label}
              <input className="silva-input" type="number" min={min} max={max} step={step} required value={row[field]} onChange={(event) => updateRow(row.id, field, event.target.value)} />
            </label>)}
          <button type="button" className="silva-button" aria-label={"Remove " + appliances[row.id].name} onClick={() => { setRows((current) => current.filter((item) => item.id !== row.id)); clearResult(); }}>Remove</button>
        </fieldset>)}</div>
        {available.length > 0 && <div className="load-add">
          <label className="silva-field">Add an appliance
            <select className="silva-input" value={available.some((item) => item.id === next) ? next : available[0].id} onChange={(event) => setNext(Number(event.target.value))}>
              {available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button className="silva-button" type="button" onClick={() => {
            const item = available.find((candidate) => candidate.id === next) ?? available[0];
            setRows((current) => [...current, { id: item.id, quantity: "1", watts: String(item.watts), hours: "" }]);
            clearResult();
          }}>Add appliance</button>
        </div>}
      </> : <label className="silva-field load-bill">Monthly consumption (kWh)
        <input className="silva-input" type="number" min="0" max="1000000000" step="any" required value={bill} onChange={(event) => { setBill(event.target.value); clearResult(); }} />
      </label>}
      <button className="silva-button" type="submit" disabled={mode === "appliances" && !rows.length}>Calculate usage</button>
      {error && <p role="alert">{error}</p>}
    </form>
    <div aria-live="polite">
      {result && <div className="load-result">
        <h3>Estimated monthly use</h3>
        <p><strong>{format.format(result.monthlyKwh)} kWh</strong></p>
        {result.dailyKwh !== undefined && <p>{format.format(result.dailyKwh)} kWh per day · {format.format(result.connectedWatts!)} W connected load. Monthly estimate uses 30 days.</p>}
      </div>}
    </div>
    <div className="load-selection">
      <h3>Find a documented capacitance</h3>
      <p>Monthly kWh alone cannot determine a safe capacitor size. Ask a qualified electrician to assess your load, power factor, voltage and installation. If they specify a capacitance, enter it to find a catalog match.</p>
      <label className="silva-field load-bill">Electrician-specified capacitance (µF)
        <input className="silva-input" type="number" min="0.000001" max="1000000" step="any" value={target} onChange={(event) => setTarget(event.target.value)} />
      </label>
      <div aria-live="polite">{target && (matches.length ? <ul>{matches.map((choice) => <li key={choice.id}><a href={choice.href}>{choice.title}</a></li>)}</ul> : <p>No exact documented match. Ask MLN to confirm suitable options.</p>)}</div>
      <p className="silva-meta">A matching capacitance alone does not confirm voltage, phase, frequency or installation suitability. No energy savings are guaranteed.</p>
      <div className="silva-actions"><Link href="/contact/" prefetch={false}>Contact MLN</Link><Link href="/products/compare/" prefetch={false}>Compare products</Link></div>
    </div>
  </section>;
}
