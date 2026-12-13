export function showroomHref(href: string) {
  const [pathname] = href.split(/(?=[?#])/, 2);
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.endsWith("/") ||
      pathname.split("/").at(-1)?.includes(".")) return href;
  return pathname + "/" + href.slice(pathname.length);
}
