const corporatePaths = ["/", "/about/", "/contact/", "/services/", "/products/", "/bulletin/", "/resources/"];
const excludedPaths = ["/products/compare/", "/products/finder/", "/products/shortlist/"];

export function socialCardFile(path: string) {
  if (path === "/") return "company.png";
  if (excludedPaths.includes(path)) return undefined;
  if (corporatePaths.includes(path) || /^\/(?:products|bulletin|resources)\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(path)) {
    return `${path.slice(1, -1).replaceAll("/", "--")}.png`;
  }
}
