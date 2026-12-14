import { isPublicAssetPath, isSafeContentHref } from "@/content/schema.mjs";
import { showroomHref } from "@/lib/showroom-href";

function inline(text: string) {
  const pieces = text.split(/(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return pieces.map((piece, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(piece);
    if (link && isSafeContentHref(link[2])) {
      return <a href={isPublicAssetPath(link[2]) ? link[2] : showroomHref(link[2])} key={index}>{link[1]}</a>;
    }
    if (piece.startsWith("**") && piece.endsWith("**") && piece.length > 4) return <strong key={index}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith("`") && piece.endsWith("`") && piece.length > 2) return <code key={index}>{piece.slice(1, -1)}</code>;
    return piece;
  });
}

export function ApprovedBody({ body, markdown }: { body?: string; markdown?: boolean }) {
  if (!body) return null;
  return body.split(/\n\s*\n/).map((block, index) => {
    if (!markdown) return <p key={index}>{block}</p>;
    const lines = block.split("\n");
    if (lines.length === 1 && /^#{1,3} /.test(block)) return <h3 key={index}>{inline(block.replace(/^#{1,3} /, ""))}</h3>;
    if (lines.every((line) => /^[-*] /.test(line))) {
      return <ul key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.slice(2))}</li>)}</ul>;
    }
    return <p key={index}>{inline(lines.join(" "))}</p>;
  });
}
