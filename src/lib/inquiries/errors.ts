export class NotificationDeliveryUncertainError extends Error {
  constructor(cause?: unknown) {
    super("Delivery could not be confirmed. The email may have arrived; verify the mailbox before retrying to avoid a duplicate.", { cause });
    this.name = "NotificationDeliveryUncertainError";
  }
}
