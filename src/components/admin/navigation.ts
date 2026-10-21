import {
  Briefcase,
  LayoutTemplate,
  Image,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Package,
  Settings,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type AdminNavModule = {
  label: string;
  to:
    | "/admin"
    | "/admin/builder"
    | "/admin/catalog"
    | "/admin/hero"
    | "/admin/work"
    | "/admin/services"
    | "/admin/socials"
    | "/admin/leads"
    | "/admin/settings"
    | "/admin/users";
  icon: LucideIcon;
  exact?: boolean;
};

export const adminNavGroups: { label: string; modules: AdminNavModule[] }[] = [
  {
    label: "",
    modules: [{ label: "Overview", to: "/admin", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Storefront",
    modules: [
      { label: "Page builder", to: "/admin/builder", icon: LayoutTemplate },
      { label: "Catalog", to: "/admin/catalog", icon: Package },
      { label: "Hero carousel", to: "/admin/hero", icon: Image },
    ],
  },
  {
    label: "Content",
    modules: [
      { label: "Work", to: "/admin/work", icon: Briefcase },
      { label: "Services", to: "/admin/services", icon: Wrench },
      { label: "Social links", to: "/admin/socials", icon: Link2 },
    ],
  },
  {
    label: "Sales",
    modules: [{ label: "Leads", to: "/admin/leads", icon: MessageSquare }],
  },
  {
    label: "Settings",
    modules: [
      { label: "Site settings", to: "/admin/settings", icon: Settings },
      { label: "Users & roles", to: "/admin/users", icon: UsersRound },
    ],
  },
];

export const adminModules: AdminNavModule[] = adminNavGroups.flatMap((group) => group.modules);

/** The four destinations on the phone tab bar; "More" opens the full sheet. */
export const adminMobileTabs: AdminNavModule[] = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Leads", to: "/admin/leads", icon: MessageSquare },
  { label: "Catalog", to: "/admin/catalog", icon: Package },
  { label: "Builder", to: "/admin/builder", icon: LayoutTemplate },
];
