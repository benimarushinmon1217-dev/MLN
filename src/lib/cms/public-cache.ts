import { revalidatePath } from "next/cache";

type PublicContentType = "product" | "bulletin";
type PathInvalidator = (path: string, type?: "page" | "layout") => void;

export function createPublicContentRevalidator(invalidatePath: PathInvalidator = revalidatePath) {
  return function revalidatePublicContent(type?: PublicContentType) {
    invalidatePath("/", "page");

    if (!type || type === "product") {
      invalidatePath("/products", "page");
      invalidatePath("/products/[slug]", "page");
    }

    if (!type || type === "bulletin") {
      invalidatePath("/bulletin", "page");
      invalidatePath("/bulletin/[slug]", "page");
    }
  };
}

export const revalidatePublicContent = createPublicContentRevalidator();
