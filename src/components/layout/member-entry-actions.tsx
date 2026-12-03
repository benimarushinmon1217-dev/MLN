export function MemberEntryActions({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`member-actions${compact ? " member-actions--compact" : ""}`}>
      <EntryPoint label="Member Login" variant="secondary" />
      <EntryPoint label="Sign Up" variant="primary" />
      <p className="member-actions__note">Membership portal under development. Login and sign-up will open when MLN IT enables the official portal.</p>
    </div>
  );
}

function EntryPoint({
  label,
  variant,
}: {
  label: string;
  variant: "primary" | "secondary";
}) {
  const className = `button button--${variant} member-actions__button`;
  return (
      <button aria-disabled="true" className={`${className} member-actions__button--pending`} disabled>
      {label}
      </button>
  );
}
