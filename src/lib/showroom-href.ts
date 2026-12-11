export function showroomHref(href: string) {
  const [pathname] = href.split(/(?=[?#])/, 2);
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.endsWith("/")) return href;
  return pathname + "/" + href.slice(pathname.length);
}
