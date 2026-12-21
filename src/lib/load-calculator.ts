export const appliances = [
  { name: "LED lights", watts: 15 }, { name: "LED TV", watts: 100 },
  { name: "Computer / laptop", watts: 200 }, { name: "Refrigerator", watts: 150 },
  { name: "Electric fan", watts: 60 }, { name: "Air conditioner", watts: 1000 },
  { name: "Microwave oven", watts: 1200 }, { name: "Washing machine", watts: 500 },
  { name: "Water pump", watts: 750 }, { name: "Electric kettle", watts: 1500 },
  { name: "Rice cooker", watts: 700 }, { name: "Iron", watts: 1000 },
  { name: "Oven toaster", watts: 1000 },
] as const;

export type LoadEntry = { quantity: string; watts: string; hours: string };

function numberInRange(value: string, min: number, max: number) {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

export function estimateLoad(entries: LoadEntry[]) {
  if (!entries.length) return null;
  let connectedWatts = 0;
  let dailyKwh = 0;
  for (const entry of entries) {
    const quantity = numberInRange(entry.quantity, 1, 999);
    const watts = numberInRange(entry.watts, 0, 1000000);
    const hours = numberInRange(entry.hours, 0, 24);
    if (quantity === null || !Number.isInteger(quantity) || watts === null || hours === null) return null;
    connectedWatts += quantity * watts;
    dailyKwh += quantity * watts * hours / 1000;
  }
  return { connectedWatts, dailyKwh, monthlyKwh: dailyKwh * 30 };
}

export function parseMonthlyKwh(value: string) {
  return numberInRange(value, 0, 1000000000);
}

export function matchingCapacitance<T extends { specifications: { capacitance?: number } }>(choices: T[], value: string) {
  const target = numberInRange(value, 0.000001, 1000000);
  return target === null ? [] : choices.filter((choice) => choice.specifications.capacitance === target);
}
