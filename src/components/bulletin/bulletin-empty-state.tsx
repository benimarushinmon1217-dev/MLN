export function BulletinEmptyState() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "clamp(1.25rem, 3vw, 2rem)", minHeight: "14rem", border: "1px solid var(--color-silver-800)", borderRadius: "var(--radius-xl)", background: "radial-gradient(circle at 90% 10%, rgb(104 199 255 / 8%), transparent 20rem), linear-gradient(135deg, var(--color-ink-light), var(--color-ink))", padding: "clamp(2rem, 4vw, 3rem)", boxShadow: "var(--shadow-md)" }}>
      <span aria-hidden="true" style={{ display: "grid", width: "clamp(4rem, 8vw, 6rem)", aspectRatio: "1", flex: "0 0 auto", placeItems: "center", border: "1px solid rgb(104 199 255 / 20%)", borderRadius: "1.25rem", background: "linear-gradient(145deg, var(--color-ink-light), var(--color-ink))", color: "var(--color-electric)", fontFamily: "var(--font-display)", fontSize: "var(--text-lg)", fontWeight: 800, letterSpacing: "0.12em" }}>MLN</span>
      <div>
        <p className="eyebrow" style={{ color: "var(--color-electric)" }}>Company updates</p>
        <h2 style={{ margin: "0.5rem 0 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)", letterSpacing: "-0.03em" }}>No public updates yet</h2>
        <p style={{ marginTop: "0.75rem", color: "var(--color-silver-400)", lineHeight: 1.7 }}>Approved company announcements and updates will appear here when they are available.</p>
      </div>
    </div>
  );
}