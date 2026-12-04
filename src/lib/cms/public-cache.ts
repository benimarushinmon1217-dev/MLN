import { revalidatePath } from "next/cache";

type PublicContentType = "product" | "bulletin";

export function revalidatePublicContent(type?: PublicContentType) {
  revalidatePath("/", "page");

  if (!type || type === "product") {
    revalidatePath("/products", "page");
    revalidatePath("/products/[slug]", "page");
  }

  if (!type || type === "bulletin") {
    revalidatePath("/bulletin", "page");
    revalidatePath("/bulletin/[slug]", "page");
  }
}
