import { Link, useLocation, type Location } from "react-router";
import {
  X,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Folder,
  Inbox,
  ListTodo,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Timer,
  LayoutDashboard,
  CalendarRange,
  Brain,
  Search,
  Trash2,
} from "lucide-react";
import { useProjects } from "@/hooks/data";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui/primitives";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { planningMessages } from "@/features/planning/messages";
import { useSettings } from "@/hooks/use-settings";
import { DEFAULT_SETTINGS } from "@/domain/types";
import tree from "@/assets/christmas/tree.webp";
import gift from "@/assets/christmas/gift.webp";

const messages = defineMessages({
  en: {
    nav: "Main navigation",
    expand: "Expand sidebar",
    collapse: "Collapse sidebar",
    close: "Close menu",
    myTasks: "My Tasks",
    projectsHeading: "Projects",
    items: {
      dashboard: "Dashboard",
      inbox: "Inbox",
      today: "Today",
      upcoming: "Upcoming",
      all: "All Tasks",
      completed: "Completed",
      calendar: "Calendar",
      planning: "Smart planning",
      day: "Day View",
      week: "Week View",
      month: "Month View",
      projects: "Projects",
      focus: "Focus",
      statistics: "Statistics",
      settings: "Settings",
      trash: "Trash",
    },
  },
  vi: {
    nav: "Điều hướng chính",
    expand: "Mở rộng thanh bên",
    collapse: "Thu gọn thanh bên",
    close: "Đóng menu",
    myTasks: "Công việc của tôi",
    projectsHeading: "Dự án",
    items: {
      dashboard: "Tổng quan",
      inbox: "Hộp thư",
      today: "Hôm nay",
      upcoming: "Sắp tới",
      all: "Tất cả công việc",
      completed: "Đã hoàn thành",
      calendar: "Lịch",
      planning: "Lập kế hoạch thông minh",
      day: "Xem theo ngày",
      week: "Xem theo tuần",
      month: "Xem theo tháng",
      projects: "Dự án",
      focus: "Tập trung",
      statistics: "Thống kê",
      settings: "Cài đặt",
      trash: "Thùng rác",
    },
  },
  zh: {
    nav: "主导航",
    expand: "展开侧边栏",
    collapse: "收起侧边栏",
    close: "关闭菜单",
    myTasks: "我的任务",
    projectsHeading: "项目",
    items: {
      dashboard: "概览",
      inbox: "收件箱",
      today: "今天",
      upcoming: "即将到来",
      all: "全部任务",
      completed: "已完成",
      calendar: "日历",
      planning: "智能规划",
      day: "日视图",
      week: "周视图",
      month: "月视图",
      projects: "项目",
      focus: "专注",
      statistics: "统计",
      settings: "设置",
      trash: "回收站",
    },
  },
});

type ItemKey = keyof (typeof messages)["en"]["items"];

interface NavItem {
  to: string;
  label: ItemKey;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  /** Decides whether the item is the current page. Defaults to a path-prefix match. */
  match?: (location: Location) => boolean;
  indent?: boolean;
}

const pathIs = (path: string) => (l: Location) => l.pathname === path;
const pathStartsWith = (path: string) => (l: Location) =>
  l.pathname === path || l.pathname.startsWith(`${path}/`);

/** The calendar view being shown; the page itself falls back to "month" when none is given. */
function calendarView(l: Location): string {
  const view = new URLSearchParams(l.search).get("view");
  return view === "day" || view === "week" || view === "month" ? view : "month";
}
const calendarViewIs = (view: string) => (l: Location) =>
  l.pathname === "/calendar" && calendarView(l) === view;

const MAIN: NavItem[] = [
  { to: "/", label: "dashboard", icon: LayoutDashboard, match: pathIs("/") },
];

const MY_TASKS: NavItem[] = [
  { to: "/my-tasks/inbox", label: "inbox", icon: Inbox },
  { to: "/my-tasks/today", label: "today", icon: Sun },
  { to: "/my-tasks/upcoming", label: "upcoming", icon: CalendarDays },
  { to: "/my-tasks/all", label: "all", icon: ListTodo },
  { to: "/my-tasks/completed", label: "completed", icon: CheckCircle2 },
];

const CALENDAR_ROOT: NavItem = {
  to: "/calendar",
  label: "calendar",
  icon: CalendarDays,
  match: pathIs("/calendar"),
};

const CALENDAR_VIEWS: NavItem[] = [
  {
    to: "/calendar?view=day",
    label: "day",
    icon: CalendarRange,
    indent: true,
    match: calendarViewIs("day"),
  },
  {
    to: "/calendar?view=week",
    label: "week",
    icon: CalendarRange,
    indent: true,
    match: calendarViewIs("week"),
  },
  {
    to: "/calendar?view=month",
    label: "month",
    icon: CalendarRange,
    indent: true,
    match: calendarViewIs("month"),
  },
];

const TAIL: NavItem[] = [
  { to: "/planning", label: "planning", icon: Brain },
  // Project detail pages have their own links below, so "Projects" only matches the list.
  { to: "/projects", label: "projects", icon: Folder, match: pathIs("/projects") },
  { to: "/focus", label: "focus", icon: Timer },
  { to: "/statistics", label: "statistics", icon: BarChart3 },
  { to: "/settings", label: "settings", icon: Settings },
  { to: "/trash", label: "trash", icon: Trash2 },
];

export function Sidebar({
  onCommands,
  onClose,
}: {
  onCommands?: () => void;
  /** Set when the sidebar is the phone drawer: it is always expanded and has a close button. */
  onClose?: () => void;
}) {
  const drawer = onClose !== undefined;
  const storedCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const collapsed = drawer ? false : storedCollapsed;
  const { data: settings } = useSettings();
  const christmas = settings?.christmasDecor ?? DEFAULT_SETTINGS.christmasDecor;
  const toggle = useUiStore((s) => s.toggleSidebar);
  const t = useMessages(messages);
  const planning = useMessages(planningMessages);
  const location = useLocation();
  const { data: projects = [] } = useProjects(false);
  const shown = projects.slice(0, 8);

  const isActive = (item: NavItem) => (item.match ?? pathStartsWith(item.to))(location);
  const inCalendar = isActive(CALENDAR_ROOT);

  return (
    <nav
      aria-label={t.nav}
      className={cn(
        "glass scrollbar-none flex h-full shrink-0 flex-col gap-0.5 overflow-y-auto rounded-(--radius-card) py-3",
        "transition-[width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        drawer ? "w-72 max-w-[85vw] px-3" : collapsed ? "w-16 px-2" : "w-64 px-3",
      )}
    >
      <div
        className={cn(
          "mb-2 flex items-center",
          collapsed ? "justify-center" : "justify-between px-2",
        )}
      >
        {!collapsed ? (
          <span className="animate-enter text-sm font-semibold text-text-primary">Nexdo</span>
        ) : null}
        {drawer ? (
          <IconButton label={t.close} onClick={onClose}>
            <X size={18} />
          </IconButton>
        ) : (
          <IconButton
            label={collapsed ? t.expand : t.collapse}
            onClick={toggle}
            aria-expanded={!collapsed}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </IconButton>
        )}
      </div>

      {onCommands && (
        <button
          type="button"
          onClick={onCommands}
          title="Ctrl+K"
          aria-label={planning.palette}
          className={cn(
            "nav-item flex items-center gap-3 rounded-(--radius-control) py-2 text-sm",
            collapsed ? "justify-center" : "px-3",
          )}
        >
          <Search size={16} aria-hidden="true" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{planning.palette}</span>
              <kbd className="hidden text-xs text-text-muted md:inline">Ctrl K</kbd>
            </>
          )}
        </button>
      )}

      {MAIN.map((item) => (
        <Item key={item.to} item={item} collapsed={collapsed} active={isActive(item)} />
      ))}

      <Heading collapsed={collapsed}>{t.myTasks}</Heading>
      {MY_TASKS.map((item) => (
        <Item key={item.to} item={item} collapsed={collapsed} active={isActive(item)} />
      ))}

      <Heading collapsed={collapsed}>{t.items.calendar}</Heading>
      {/* Expanded: the view link carries the highlight and "Calendar" only tints as the section.
          Collapsed: the view links are hidden, so "Calendar" itself is the active item. */}
      <Item
        item={CALENDAR_ROOT}
        collapsed={collapsed}
        active={collapsed && inCalendar}
        sectionActive={!collapsed && inCalendar}
      />
      {!collapsed
        ? CALENDAR_VIEWS.map((item) => (
            <Item key={item.to} item={item} collapsed={false} active={isActive(item)} />
          ))
        : null}

      <div className="mt-3" />
      {TAIL.map((item) => (
        <Item key={item.to} item={item} collapsed={collapsed} active={isActive(item)} />
      ))}

      {!collapsed && shown.length > 0 ? (
        <>
          <Heading collapsed={false}>{t.projectsHeading}</Heading>
          {shown.map((p) => {
            const active = location.pathname === `/projects/${p.id}`;
            return (
              <Link
                key={p.id}
                to={`/projects/${p.id}`}
                aria-current={active ? "page" : undefined}
                data-active={active}
                className="nav-item flex items-center gap-2.5 rounded-(--radius-control) px-3 py-1.5 text-[13px]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: p.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{p.name}</span>
              </Link>
            );
          })}
        </>
      ) : null}
      {!collapsed && christmas ? <SidebarDecor /> : null}
    </nav>
  );
}

function Heading({ children, collapsed }: { children: React.ReactNode; collapsed: boolean }) {
  if (collapsed) return <div className="my-2 h-px bg-border" aria-hidden="true" />;
  return (
    <p className="mt-4 mb-1 px-3 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
      {children}
    </p>
  );
}

function Item({
  item,
  collapsed,
  active,
  sectionActive = false,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  sectionActive?: boolean;
}) {
  const Icon = item.icon;
  const label = useMessages(messages).items[item.label];
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      data-active={active}
      className={cn(
        "nav-item flex items-center gap-3 rounded-(--radius-control) py-2 text-sm",
        collapsed ? "justify-center px-0" : item.indent ? "pr-3 pl-9 text-[13px]" : "px-3",
        sectionActive && "font-medium text-text-primary [&_svg]:text-primary",
      )}
    >
      <Icon size={16} className="shrink-0" aria-hidden="true" />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </Link>
  );
}

/** Small Christmas artwork in the empty space at the foot of the sidebar; decorative only. */
function SidebarDecor() {
  return (
    <div
      aria-hidden
      className="pointer-events-none mt-auto flex items-end justify-center gap-2 pt-6 select-none"
    >
      <img src={tree} alt="" draggable={false} className="christmas-artwork h-16 w-auto" />
      <img src={gift} alt="" draggable={false} className="christmas-artwork h-9 w-auto" />
    </div>
  );
}
