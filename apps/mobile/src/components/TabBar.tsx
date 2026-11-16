import { Bookmark, Compass, Home, Library, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useSession } from "@serialanime/app-core";

const TABS = [
  { to: "/", label: "Ana", icon: Home, end: true },
  { to: "/kesfet", label: "Keşfet", icon: Compass, end: false },
  { to: "/kitaplik", label: "Kitaplık", icon: Library, end: false },
  { to: "/topluluk", label: "Topluluk", icon: Users, end: false },
  { to: "/profil", label: "Profil", icon: Bookmark, end: false },
];

/** Alt sekme çubuğu. Okunmamış bildirim sayısı Profil sekmesinde nokta olarak görünür. */
export function TabBar() {
  const { unreadCount } = useSession();
  return (
    <nav className="tabbar" aria-label="Ana gezinme">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? "tabbar__item is-active" : "tabbar__item")}>
          <span className="tabbar__icon">
            <Icon size={21} strokeWidth={2} />
            {to === "/profil" && unreadCount > 0 ? <span className="tabbar__dot" aria-label={`${unreadCount} okunmamış bildirim`} /> : null}
          </span>
          <span className="tabbar__label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
