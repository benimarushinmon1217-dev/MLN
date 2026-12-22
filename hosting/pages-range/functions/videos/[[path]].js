import { handleVideoRange } from "../../range.mjs";

export const onRequest = (context) =>
  handleVideoRange(context.request, context.env.ASSETS, (promise) => context.waitUntil(promise), undefined, context.env.VIDEO_R2);
