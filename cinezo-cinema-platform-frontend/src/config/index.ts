export { appConfig } from "./app.config";
export {
  ROUTE_CONFIGS,
  getRouteConfig,
  isPublicRoute,
  isGuestRoute,
  requiresAuth,
  getRedirectUrlByRole,
} from "./routes.config";
export type { RouteConfig, RouteGuardType } from "./routes.config";
export {
  DASHBOARD_MENU,
  getMenuForRole,
  collectMenuHrefs,
  findActiveMenuTrail,
} from "./dashboard-menu";
export type {
  DashboardMenuItem,
  MenuAccentTone,
  MenuRoleFilterOptions,
  ActiveMenuTrail,
} from "./dashboard-menu";
