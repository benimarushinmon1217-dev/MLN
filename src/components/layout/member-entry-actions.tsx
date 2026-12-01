import type { MemberEntryDestinations } from "@/lib/site";

type MemberEntryActionsProps = {
  destinations: MemberEntryDestinations;
  compact?: boolean;
};

export function MemberEntryActions({
  destinations,
  compact = false,
}: MemberEntryActionsProps) {
  return (
    <div className={`member-actions${compact ? " member-actions--compact" : ""}`}>
      <EntryPoint label="Member Login" url={destinations.loginUrl} variant="secondary" />
      <EntryPoint label="Sign Up" url={destinations.signUpUrl} variant="primary" />
      {!destinations.loginUrl || !destinations.signUpUrl ? (
        <p className="member-actions__note">
          Login and sign-up destinations are pending confirmation from MLN IT.
        </p>
      ) : null}
    </div>
  );
}

function EntryPoint({
  label,
  url,
  variant,
}: {
  label: string;
  url?: string;
  variant: "primary" | "secondary";
}) {
  const className = `button button--${variant} member-actions__button`;

  if (!url) {
    return (
      <button aria-disabled="true" className={`${className} member-actions__button--pending`} disabled>
        {label}
      </button>
    );
  }

  return (
    <a className={className} href={url}>
      {label}
    </a>
  );
}
