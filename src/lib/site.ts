export { siteNavigation } from "@/content/navigation";

export type MemberEntryDestinations = {
  loginUrl?: string;
  signUpUrl?: string;
};

function getMemberDestination(name: string, value: string | undefined): string | undefined {
  const configuredValue = value?.trim();

  if (!configuredValue) {
    return undefined;
  }

  let destination: URL;

  try {
    destination = new URL(configuredValue);
  } catch {
    throw new Error(`${name} must be an absolute HTTPS URL supplied by MLN IT.`);
  }

  if (
    destination.protocol !== "https:" ||
    destination.username ||
    destination.password
  ) {
    throw new Error(`${name} must be an absolute HTTPS URL without embedded credentials.`);
  }

  return destination.toString();
}

export function getMemberEntryDestinations(): MemberEntryDestinations {
  return {
    loginUrl: getMemberDestination(
      "NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL",
      process.env.NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL,
    ),
    signUpUrl: getMemberDestination(
      "NEXT_PUBLIC_MLN_SIGNUP_URL",
      process.env.NEXT_PUBLIC_MLN_SIGNUP_URL,
    ),
  };
}
