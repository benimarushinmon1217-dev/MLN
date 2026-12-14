import { existsSync } from "node:fs";
import path from "node:path";

export type HeroPackshotAssets = {
  cartonReferenceSrc: string;
  windowUnitSrc: string;
};

const ownerCartonReference = "images/voltshield-carton-reference.png";
const fallbackCartonReference = "images/voltshield-front-face-hd.webp";

const ownerWindowUnit = "images/voltshield-package-window-unit.webp";
const fallbackWindowUnit = "images/voltshield-product-cutout.webp";

/**
 * Resolves hero 3D package textures while keeping committed builds independent
 * of uncommitted owner-controlled artwork files in `public/images/`.
 */
export function resolveHeroPackshotAssets(root = process.cwd()): HeroPackshotAssets {
  const publicDir = path.join(root, "public");
  const hasCarton = existsSync(path.join(publicDir, ownerCartonReference));
  const hasWindowUnit = existsSync(path.join(publicDir, ownerWindowUnit));

  return {
    cartonReferenceSrc: `/${hasCarton ? ownerCartonReference : fallbackCartonReference}`,
    windowUnitSrc: `/${hasWindowUnit ? ownerWindowUnit : fallbackWindowUnit}`,
  };
}
