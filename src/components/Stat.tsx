/** A small labelled number, e.g. "Trend · 81.4 kg". */
export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

/** "+0.4" / "-1.2" / "0.0" */
export const signed = (value: number, digits = 1) => (value > 0 ? '+' : '') + value.toFixed(digits)
