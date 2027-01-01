import { type MouseEvent } from "react";
import { useHref, useLocation, useNavigate } from "react-router-dom";

const legacyPaths = new Map([
  ["/events", "/calendar"],
  ["/contacts", "/contact"],
  ["/contact-form", "/contact?form=general"],
  ["/language-tandem", "/tandem"],
]);

function destination(href: string, current: string) {
  if (href.startsWith("#")) return current + href;
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  const [path] = href.split(/[?#]/);
  const target = legacyPaths.get(path) ?? path;
  const suffix = href.slice(path.length);
  return target + (target.includes("?") ? suffix.replace(/^\?/, "&") : suffix);
}

// Input is server-sanitized HTML. Rewrite the actual anchors, not just clicks:
// the browser also uses href for copying, middle clicks and context menus.
export function AuthoredContent({ html, className = "site-content" }: { html: string; className?: string }) {
  const root = useHref("/");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const template = document.createElement("template");
  template.innerHTML = html;
  const routes = new Map<string, string>();
  for (const anchor of template.content.querySelectorAll("a[href]")) {
    const target = destination(anchor.getAttribute("href")!, pathname + search);
    if (!target) continue;
    const href = root + target.slice(1);
    anchor.setAttribute("href", href);
    routes.set(href, target);
  }

  function follow(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest("a");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const target = routes.get(link.getAttribute("href") ?? "");
    if (target) {
      event.preventDefault();
      navigate(target);
    }
  }

  return <div className={className} onClick={follow} dangerouslySetInnerHTML={{ __html: template.innerHTML }} />;
}
