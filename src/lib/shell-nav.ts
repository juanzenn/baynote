import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

export type ShellNavItem = { href: string; label: string };

/** Primary app nav links. Role is decided on the server before passing items down. */
export function buildPrimaryNav(isOwner: boolean): ShellNavItem[] {
  const items: ShellNavItem[] = [
    { href: routes.home, label: copy.nav.home },
    { href: routes.customers, label: copy.nav.customers },
    { href: routes.vehicles, label: copy.nav.vehicles },
    { href: routes.works, label: copy.nav.jobs },
  ];
  if (isOwner) {
    items.push({
      href: routes.liquidations,
      label: copy.nav.liquidations,
    });
  }
  items.push({ href: routes.settings, label: copy.nav.settings });
  return items;
}
