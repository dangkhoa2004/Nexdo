import { lazy } from "react";
import { createBrowserRouter, createMemoryRouter, Navigate, type RouteObject } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { TaskListPage, type TaskView } from "@/features/tasks/TaskListPage";
import { EmptyState } from "@/components/ui/primitives";
import { Compass } from "lucide-react";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

const notFoundMessages = defineMessages({
  en: { title: "Page not found", description: "The page you asked for does not exist." },
  vi: { title: "Không tìm thấy trang", description: "Trang bạn yêu cầu không tồn tại." },
  zh: { title: "找不到页面", description: "你访问的页面不存在。" },
});

function NotFound() {
  const t = useMessages(notFoundMessages);
  return (
    <div className="px-8 py-7">
      <EmptyState icon={<Compass size={20} />} title={t.title} description={t.description} />
    </div>
  );
}

// Heavier or less frequently visited pages are loaded on demand to keep startup fast.
const DashboardPage = lazy(() =>
  import("@/features/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const MyDayPage = lazy(() =>
  import("@/features/my-day/MyDayPage").then((m) => ({ default: m.MyDayPage })),
);
const CalendarPage = lazy(() =>
  import("@/features/calendar/CalendarPage").then((m) => ({ default: m.CalendarPage })),
);
const ProjectsPage = lazy(() =>
  import("@/features/projects/ProjectsPage").then((m) => ({ default: m.ProjectsPage })),
);
const ProjectDetailPage = lazy(() =>
  import("@/features/projects/ProjectsPage").then((m) => ({ default: m.ProjectDetailPage })),
);
const FocusPage = lazy(() =>
  import("@/features/focus/FocusPage").then((m) => ({ default: m.FocusPage })),
);
const StatisticsPage = lazy(() =>
  import("@/features/statistics/StatisticsPage").then((m) => ({ default: m.StatisticsPage })),
);
const SettingsPage = lazy(() =>
  import("@/features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const PlanningPage = lazy(() =>
  import("@/features/planning/PlanningPage").then((m) => ({ default: m.PlanningPage })),
);
const WorkloadPage = lazy(() =>
  import("@/features/planning/WorkloadPage").then((m) => ({ default: m.WorkloadPage })),
);
const FocusReportsPage = lazy(() =>
  import("@/features/planning/FocusReport").then((m) => ({ default: m.FocusReportsPage })),
);
const TrashPage = lazy(() =>
  import("@/features/tasks/TrashPage").then((m) => ({ default: m.TrashPage })),
);

const view = (v: TaskView) => <TaskListPage view={v} />;

/** Route table. Deep links: /my-tasks/all?task=<id>, /projects/<id>, /calendar?view=week&date=YYYY-MM-DD. */
export const appRoutes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/my-tasks", element: <Navigate to="/my-tasks/today" replace /> },
      { path: "/my-tasks/inbox", element: view({ kind: "inbox" }) },
      { path: "/my-tasks/today", element: <MyDayPage /> },
      { path: "/my-tasks/upcoming", element: view({ kind: "upcoming" }) },
      { path: "/my-tasks/all", element: view({ kind: "all" }) },
      { path: "/my-tasks/completed", element: view({ kind: "completed" }) },
      { path: "/trash", element: <TrashPage /> },
      { path: "/calendar", element: <CalendarPage /> },
      { path: "/planning", element: <PlanningPage /> },
      { path: "/workload", element: <WorkloadPage /> },
      { path: "/focus-report", element: <FocusReportsPage /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:projectId", element: <ProjectDetailPage /> },
      { path: "/focus", element: <FocusPage /> },
      { path: "/statistics", element: <StatisticsPage /> },
      { path: "/settings", element: <SettingsPage /> },
      {
        path: "*",
        element: <NotFound />,
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}

/** Router for tests: starts at a given path with in-memory history. */
export function createTestRouter(initialEntries: string[] = ["/"]) {
  return createMemoryRouter(appRoutes, { initialEntries });
}
