import { CalendarDays, Compass, House, LibraryBig, Search, Settings2 } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useSession } from "@serialanime/app-core";

const ITEMS = [
  { to: "/", label: "Ana Sayfa", Icon: House },
  { to: "/kesfet", label: "Keşfet", Icon: Compass },
  { to: "/takvim", label: "Takvim", Icon: CalendarDays },
  { to: "/kitaplik", label: "Kitaplık", Icon: LibraryBig },
  { to: "/ara", label: "Ara", Icon: Search },
  { to: "/ayarlar", label: "Ayarlar", Icon: Settings2 },
] as const;

/** Sol ray: kumandayla odaklandığında genişler, seçili bölüm vurgulanır. */
export function SideNav() {
  const { user, unreadCount } = useSession();
  return (
    <nav className="tv-nav" aria-label="Ana gezinme">
      <div className="tv-nav__brand">
        <span className="tv-nav__mark" aria-hidden="true">SA</span>
        <span className="tv-nav__word">SerialAnime</span>
      </div>
      <ul className="tv-nav__list">
        {ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === "/"}
              data-focusable
              data-autofocus={to === "/" ? "" : undefined}
              className={({ isActive }) => ["tv-nav__item", isActive ? "is-active" : ""].join(" ")}
            >
              <Icon size={22} aria-hidden="true" />
              <span>{label}</span>
              {to === "/" && unreadCount > 0 ? <span className="tv-nav__badge">{unreadCount}</span> : null}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="tv-nav__foot">
        <span>{user?.username ? `@${user.username}` : "SerialAnime"}</span>
      </div>
    </nav>
  );
}
