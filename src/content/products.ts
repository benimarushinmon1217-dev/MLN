import approved from "./approved.json";
import type { Product } from "@/types/content";

export const products = approved.products as Product[];
