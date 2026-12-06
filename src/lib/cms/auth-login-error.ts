export type CmsAuthLoginErrorResponse = {
  status: 429 | 503;
  error: string;
};

export function mapCmsAuthLoginError(code: string | null | undefined): CmsAuthLoginErrorResponse {
  if (code === "over_email_send_rate_limit") {
    return {
      status: 429,
      error: "Too many sign-in emails were requested. Wait up to one hour before trying again.",
    };
  }

  if (code === "otp_disabled") {
    return {
      status: 503,
      error: "Staff email sign-in is temporarily unavailable. Ask the MLN administrator to check email link sign-in configuration.",
    };
  }

  return {
    status: 503,
    error: "A sign-in link could not be sent. Confirm that this is an invited CMS staff account and try again later.",
  };
}
