export function canAcceptInquiryForm(input: {
  active: boolean;
  hasApprovedPrivacyNotice: boolean;
  sending: boolean;
}): boolean {
  return input.active && input.hasApprovedPrivacyNotice && !input.sending;
}
