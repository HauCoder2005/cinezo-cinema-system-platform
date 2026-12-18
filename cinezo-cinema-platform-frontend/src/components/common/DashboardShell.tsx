"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Drawer from "@mui/material/Drawer";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Avatar from "@mui/material/Avatar";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import Tooltip from "@mui/material/Tooltip";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import Chip from "@mui/material/Chip";
import InputBase from "@mui/material/InputBase";
import {
  IconChevronDown,
  IconChevronRight,
  IconClose,
  IconLogout,
  IconMenu,
  IconQrCode,
  IconSearch,
  IconSidebarToggle,
  IconStorefront,
} from "@/components/icons/CinezoIcons";
import { useAuth } from "@/contexts/AuthContext";
import { useStaffTicketSellingAccess } from "@/hooks/useStaffTicketSellingAccess";
import ThemeToggle from "@/components/common/ThemeToggle";
import CinezoLogo from "@/components/common/CinezoLogo";
import AdminNotificationBell from "@/components/layout/admin/AdminNotificationBell";
import AssistantChat from "@/features/assistant/AssistantChat";
import {
  findActiveMenuTrail,
  getMenuForRole,
  type DashboardMenuItem,
} from "@/config/dashboard-menu";
import { getRoleLabel, UserRole } from "@/types/role";
import { notify } from "@/lib/notifications";

const SIDEBAR_WIDTH_EXPANDED = 264;
const SIDEBAR_WIDTH_COLLAPSED = 74;
const HEADER_HEIGHT = 64;

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function matchesSearchQuery(item: DashboardMenuItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  if (normalizeSearchText(item.label).includes(normalizedQuery)) return true;
  if (item.keywords?.some((kw) => normalizeSearchText(kw).includes(normalizedQuery))) {
    return true;
  }
  return false;
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const normalizedRole = String(user?.role || "").toUpperCase();
  const isStaff = normalizedRole === UserRole.STAFF;
  const canUseBusinessAssistant =
    isAuthenticated &&
    (normalizedRole === UserRole.ADMIN || normalizedRole === UserRole.MANAGER);
  const { canAccessTicketSelling } = useStaffTicketSellingAccess({
    enabled: isStaff,
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupToggle, setGroupToggle] = useState<{
    routeParentId: string | null;
    openId: string | null;
  }>({ routeParentId: null, openId: null });
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [scanDialogOpen, setScanDialogOpen] = useState(false);

  // Floating popover for parent groups when desktop sidebar is collapsed
  const [railPopover, setRailPopover] = useState<{
    anchorEl: HTMLElement;
    group: DashboardMenuItem;
  } | null>(null);

  const roleMenu = useMemo(
    () =>
      getMenuForRole(user?.role, {
        canAccessTicketSelling: isStaff ? canAccessTicketSelling : true,
      }),
    [user?.role, isStaff, canAccessTicketSelling],
  );

  const activeTrail = useMemo(
    () => findActiveMenuTrail(roleMenu, pathname),
    [roleMenu, pathname],
  );

  // Derive active expanded group cleanly without useEffect cascading renders
  const activeParentId = activeTrail.parent?.id ?? null;
  const openGroupId =
    groupToggle.routeParentId === activeParentId
      ? groupToggle.openId
      : activeParentId;

  const normalizedQuery = useMemo(
    () => normalizeSearchText(searchQuery),
    [searchQuery],
  );

  const filteredMenu = useMemo(() => {
    if (!normalizedQuery) return roleMenu;

    const results: DashboardMenuItem[] = [];
    for (const group of roleMenu) {
      if (group.children && group.children.length > 0) {
        const parentMatched = matchesSearchQuery(group, normalizedQuery);
        const matchingChildren = parentMatched
          ? group.children
          : group.children.filter((child) => matchesSearchQuery(child, normalizedQuery));

        if (matchingChildren.length > 0) {
          results.push({ ...group, children: matchingChildren });
        }
      } else if (matchesSearchQuery(group, normalizedQuery)) {
        results.push(group);
      }
    }
    return results;
  }, [roleMenu, normalizedQuery]);

  const currentSidebarWidth = sidebarCollapsed
    ? SIDEBAR_WIDTH_COLLAPSED
    : SIDEBAR_WIDTH_EXPANDED;

  const navigateTo = useCallback(
    (href: string) => {
      router.push(href);
      setMobileOpen(false);
      setRailPopover(null);
    },
    [router],
  );

  const handleToggleGroup = useCallback(
    (groupId: string) => {
      setGroupToggle((prev) => {
        const currentOpen =
          prev.routeParentId === activeParentId ? prev.openId : activeParentId;
        return {
          routeParentId: activeParentId,
          openId: currentOpen === groupId ? null : groupId,
        };
      });
    },
    [activeParentId],
  );

  const handleLogout = async () => {
    setAnchorEl(null);
    await logout();
    notify.success("Đăng xuất thành công!");
    router.push("/login");
  };

  const getInitials = (name?: string) => {
    if (!name) return "A";
    return name.trim().charAt(0).toUpperCase();
  };

  const roleDisplayLabel = useMemo(
    () => getRoleLabel(user?.role || UserRole.ADMIN),
    [user?.role],
  );

  const renderSidebarContent = (isMini: boolean) => (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
        userSelect: "none",
      }}
    >
      {/* Brand Header */}
      <Box
        sx={{
          height: HEADER_HEIGHT,
          boxSizing: "border-box",
          px: isMini ? 1.5 : 2,
          display: "flex",
          alignItems: "center",
          justifyContent: isMini ? "center" : "space-between",
          borderBottom: "1px solid",
          borderColor: "divider",
          gap: 1,
        }}
      >
        {isMini ? (
          <Tooltip title="Mở rộng thanh điều hướng" placement="right">
            <IconButton
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Mở rộng thanh điều hướng"
              sx={{
                p: 0.75,
                borderRadius: "8px",
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              <CinezoLogo variant="icon" className="h-8 w-8" />
            </IconButton>
          </Tooltip>
        ) : (
          <>
            <Link
              href={isStaff ? "/admin/staff-schedules/my" : "/admin"}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                textDecoration: "none",
                minWidth: 0,
              }}
            >
              <CinezoLogo className="h-8 w-auto" />
            </Link>

            <Tooltip title="Thu gọn thanh điều hướng" placement="right">
              <IconButton
                size="small"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Thu gọn thanh điều hướng"
                sx={{
                  display: { xs: "none", md: "inline-flex" },
                  width: 32,
                  height: 32,
                  borderRadius: "6px",
                  color: "text.secondary",
                  "&:hover": { bgcolor: "action.hover", color: "text.primary" },
                }}
              >
                <IconSidebarToggle size={17} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>

      {/* Compact Quick Filter (Expanded Only) */}
      {!isMini && (
        <Box sx={{ px: 1.75, pt: 1.75, pb: 0.75 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              px: 1.25,
              height: 36,
              borderRadius: "7px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.default",
              transition: "border-color 150ms ease",
              "&:focus-within": {
                borderColor: "var(--cz-brand-blue)",
              },
            }}
          >
            <Box sx={{ color: "text.secondary", display: "flex", alignItems: "center" }}>
              <IconSearch size={15} />
            </Box>
            <InputBase
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm nhanh mục..."
              inputProps={{ "aria-label": "Tìm nhanh mục điều hướng" }}
              sx={{
                flex: 1,
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "text.primary",
                "& input::placeholder": {
                  color: "text.secondary",
                  opacity: 0.8,
                },
              }}
            />
            {searchQuery && (
              <IconButton
                size="small"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa từ khóa lọc"
                sx={{ p: 0.25, color: "text.secondary" }}
              >
                <IconClose size={14} />
              </IconButton>
            )}
          </Box>
        </Box>
      )}

      {/* Clean Parent-Child Accordion Navigation (No Rainbow Boxes) */}
      <Box
        sx={{
          flexGrow: 1,
          py: 1.25,
          px: isMini ? 1.25 : 1.5,
          overflowY: "auto",
          scrollbarWidth: "thin",
        }}
      >
        {filteredMenu.length === 0 ? (
          !isMini && (
            <Box sx={{ px: 1.5, py: 4, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                Không tìm thấy mục phù hợp
              </Typography>
              <Typography
                component="button"
                type="button"
                variant="caption"
                onClick={() => setSearchQuery("")}
                sx={{
                  mt: 0.75,
                  color: "var(--cz-brand-blue)",
                  fontWeight: 700,
                  border: 0,
                  bgcolor: "transparent",
                  cursor: "pointer",
                  "&:hover": { textDecoration: "underline" },
                }}
              >
                Xóa tìm kiếm
              </Typography>
            </Box>
          )
        ) : (
          <List
            component="nav"
            aria-label="Điều hướng quản trị"
            disablePadding
            sx={{ display: "flex", flexDirection: "column", gap: 0.35 }}
          >
            {filteredMenu.map((group) => {
              const hasChildren = Boolean(group.children && group.children.length > 0);
              const GroupIcon = group.icon;

              // Direct leaf item
              if (!hasChildren && group.href) {
                const isActive = activeTrail.item?.id === group.id;
                const button = (
                  <ListItemButton
                    key={group.id}
                    onClick={() => navigateTo(group.href!)}
                    aria-current={isActive ? "page" : undefined}
                    sx={{
                      position: "relative",
                      borderRadius: "8px",
                      py: 1.05,
                      px: isMini ? 0 : 1.25,
                      justifyContent: isMini ? "center" : "flex-start",
                      gap: isMini ? 0 : 1.5,
                      bgcolor: isActive ? "var(--cz-elevated)" : "transparent",
                      border: "1px solid",
                      borderColor: isActive ? "var(--cz-border)" : "transparent",
                      color: isActive ? "text.primary" : "text.secondary",
                      transition: "background-color 140ms ease, color 140ms ease, border-color 140ms ease",
                      "&:hover": {
                        bgcolor: isActive ? "var(--cz-elevated)" : "action.hover",
                        color: "text.primary",
                      },
                    }}
                  >
                    {isActive && !isMini && (
                      <Box
                        sx={{
                          position: "absolute",
                          left: 0,
                          top: 8,
                          bottom: 8,
                          width: 3,
                          borderRadius: "0 3px 3px 0",
                          bgcolor: "var(--cz-accent)",
                        }}
                      />
                    )}
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        color: isActive ? "var(--cz-accent)" : "inherit",
                      }}
                    >
                      <GroupIcon size={20} />
                    </Box>
                    {!isMini && (
                      <ListItemText
                        primary={group.label}
                        primaryTypographyProps={{
                          fontSize: "0.875rem",
                          fontWeight: isActive ? 700 : 600,
                          noWrap: true,
                        }}
                      />
                    )}
                  </ListItemButton>
                );

                return isMini ? (
                  <Tooltip key={group.id} title={group.label} placement="right" arrow>
                    {button}
                  </Tooltip>
                ) : (
                  button
                );
              }

              // Parent item containing child items
              const hasActiveChild = activeTrail.parent?.id === group.id;
              const isExpanded = Boolean(normalizedQuery) || openGroupId === group.id;

              if (isMini) {
                return (
                  <Tooltip key={group.id} title={group.label} placement="right" arrow>
                    <ListItemButton
                      onClick={(e) =>
                        setRailPopover({ anchorEl: e.currentTarget, group })
                      }
                      aria-haspopup="menu"
                      aria-expanded={railPopover?.group.id === group.id}
                      sx={{
                        borderRadius: "8px",
                        py: 1.05,
                        px: 0,
                        justifyContent: "center",
                        position: "relative",
                        bgcolor: hasActiveChild ? "var(--cz-elevated)" : "transparent",
                        border: "1px solid",
                        borderColor: hasActiveChild ? "var(--cz-border)" : "transparent",
                        "&:hover": {
                          bgcolor: hasActiveChild ? "var(--cz-elevated)" : "action.hover",
                        },
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: hasActiveChild ? "var(--cz-accent)" : "text.secondary",
                        }}
                      >
                        <GroupIcon size={20} />
                      </Box>
                      {hasActiveChild && (
                        <Box
                          sx={{
                            position: "absolute",
                            right: 3,
                            top: "50%",
                            transform: "translateY(-50%)",
                            width: 3,
                            height: 16,
                            borderRadius: "3px",
                            bgcolor: "var(--cz-accent)",
                          }}
                        />
                      )}
                    </ListItemButton>
                  </Tooltip>
                );
              }

              return (
                <Box key={group.id}>
                  <ListItemButton
                    onClick={() => handleToggleGroup(group.id)}
                    aria-expanded={isExpanded}
                    sx={{
                      position: "relative",
                      borderRadius: "8px",
                      py: 1.05,
                      px: 1.25,
                      gap: 1.5,
                      bgcolor:
                        hasActiveChild && !isExpanded
                          ? "var(--cz-elevated)"
                          : "transparent",
                      border: "1px solid",
                      borderColor:
                        hasActiveChild && !isExpanded
                          ? "var(--cz-border)"
                          : "transparent",
                      color: hasActiveChild || isExpanded ? "text.primary" : "text.secondary",
                      transition: "background-color 140ms ease, color 140ms ease",
                      "&:hover": {
                        bgcolor:
                          hasActiveChild && !isExpanded
                            ? "var(--cz-elevated)"
                            : "action.hover",
                        color: "text.primary",
                      },
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        color: hasActiveChild ? "var(--cz-accent)" : "inherit",
                      }}
                    >
                      <GroupIcon size={20} />
                    </Box>

                    <ListItemText
                      primary={group.label}
                      primaryTypographyProps={{
                        fontSize: "0.875rem",
                        fontWeight: hasActiveChild || isExpanded ? 700 : 600,
                        noWrap: true,
                      }}
                    />

                    {hasActiveChild && !isExpanded && (
                      <Box
                        sx={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          bgcolor: "var(--cz-accent)",
                          flexShrink: 0,
                        }}
                      />
                    )}

                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        color: "text.secondary",
                        transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 180ms ease",
                      }}
                    >
                      <IconChevronDown size={15} />
                    </Box>
                  </ListItemButton>

                  <Collapse in={isExpanded} timeout={180} unmountOnExit>
                    <List
                      component="div"
                      disablePadding
                      sx={{
                        mt: 0.35,
                        mb: 0.65,
                        ml: 2.6,
                        pl: 1.25,
                        borderLeft: "1.5px solid",
                        borderColor: "divider",
                        display: "flex",
                        flexDirection: "column",
                        gap: 0.25,
                      }}
                    >
                      {group.children?.map((child) => {
                        const ChildIcon = child.icon;
                        const isChildActive = activeTrail.item?.id === child.id;
                        return (
                          <ListItemButton
                            key={child.id}
                            onClick={() => child.href && navigateTo(child.href)}
                            aria-current={isChildActive ? "page" : undefined}
                            sx={{
                              position: "relative",
                              borderRadius: "7px",
                              py: 0.75,
                              px: 1.25,
                              gap: 1.25,
                              bgcolor: isChildActive ? "var(--cz-elevated)" : "transparent",
                              color: isChildActive ? "text.primary" : "text.secondary",
                              transition: "background-color 140ms ease, color 140ms ease",
                              "&:hover": {
                                bgcolor: isChildActive ? "var(--cz-elevated)" : "action.hover",
                                color: "text.primary",
                              },
                            }}
                          >
                            {isChildActive && (
                              <Box
                                sx={{
                                  position: "absolute",
                                  left: 0,
                                  top: 7,
                                  bottom: 7,
                                  width: 2.5,
                                  borderRadius: "0 3px 3px 0",
                                  bgcolor: "var(--cz-accent)",
                                }}
                              />
                            )}
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                flexShrink: 0,
                                color: isChildActive ? "var(--cz-accent)" : "inherit",
                                opacity: isChildActive ? 1 : 0.85,
                              }}
                            >
                              <ChildIcon size={17} />
                            </Box>
                            <ListItemText
                              primary={child.label}
                              primaryTypographyProps={{
                                fontSize: "0.8125rem",
                                fontWeight: isChildActive ? 700 : 600,
                                noWrap: true,
                              }}
                            />
                          </ListItemButton>
                        );
                      })}
                    </List>
                  </Collapse>
                </Box>
              );
            })}
          </List>
        )}
      </Box>

      {/* Compact Footer: Storefront Shortcut + Role Badge */}
      <Box
        sx={{
          p: isMini ? 1.25 : 1.5,
          borderTop: "1px solid",
          borderColor: "divider",
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
      >
        {isMini ? (
          <Tooltip title="Về trang đặt vé" placement="right" arrow>
            <IconButton
              component={Link}
              href="/"
              aria-label="Về trang đặt vé"
              sx={{
                mx: "auto",
                width: 40,
                height: 40,
                borderRadius: "8px",
                border: "1px solid",
                borderColor: "divider",
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              <IconStorefront size={20} />
            </IconButton>
          </Tooltip>
        ) : (
          <>
            <ListItemButton
              component={Link}
              href="/"
              sx={{
                borderRadius: "7px",
                py: 0.9,
                px: 1.25,
                gap: 1.35,
                border: "1px solid",
                borderColor: "divider",
                color: "text.primary",
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              <IconStorefront size={20} />
              <ListItemText
                primary="Về trang đặt vé"
                primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 700 }}
              />
            </ListItemButton>

            <Box
              sx={{
                px: 0.75,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                Vai trò
              </Typography>
              <Chip
                label={roleDisplayLabel}
                size="small"
                variant="outlined"
                sx={{
                  height: 22,
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  borderRadius: "6px",
                  borderColor: "divider",
                  color: "text.primary",
                }}
              />
            </Box>
          </>
        )}
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
        color: "text.primary",
      }}
    >
      {/* Top Header Bar */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${currentSidebarWidth}px)` },
          ml: { md: `${currentSidebarWidth}px` },
          bgcolor: "background.paper",
          color: "text.primary",
          borderBottom: "1px solid",
          borderColor: "divider",
          height: HEADER_HEIGHT,
          borderRadius: 0,
          justifyContent: "center",
          transition: "width 200ms ease, margin-left 200ms ease",
        }}
      >
        <Toolbar sx={{ justifyContent: "space-between", px: { xs: 2, sm: 3 }, minHeight: HEADER_HEIGHT }}>
          {/* Left: Mobile Drawer Trigger + Clean Breadcrumb */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
            <IconButton
              edge="start"
              onClick={() => setMobileOpen(!mobileOpen)}
              sx={{ display: { md: "none" } }}
              aria-label="Mở menu quản trị"
            >
              <IconMenu size={21} />
            </IconButton>

            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
              {activeTrail.parent && (
                <>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: { xs: "none", sm: "block" },
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {activeTrail.parent.label}
                  </Typography>
                  <Box
                    sx={{
                      display: { xs: "none", sm: "flex" },
                      alignItems: "center",
                      color: "text.disabled",
                    }}
                  >
                    <IconChevronRight size={14} />
                  </Box>
                </>
              )}
              <Typography
                variant="subtitle1"
                noWrap
                sx={{
                  fontWeight: 700,
                  fontFamily: "var(--next-font-heading)",
                  fontSize: { xs: "1rem", sm: "1.125rem" },
                  lineHeight: 1.25,
                }}
              >
                {activeTrail.item?.label || "Tổng quan"}
              </Typography>
            </Box>
          </Box>

          {/* Right: Essential Utility Actions */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <Tooltip title="Quét vé QR Check-in" arrow>
              <IconButton
                onClick={() => setScanDialogOpen(true)}
                aria-label="Quét vé QR Check-in"
                size="small"
                sx={{
                  border: "1px solid var(--cz-border-strong)",
                  bgcolor: "var(--cz-elevated)",
                  color: "text.secondary",
                  width: 38,
                  height: 38,
                  borderRadius: "6px",
                  "&:hover": {
                    borderColor: "var(--cz-brand-blue)",
                    color: "var(--cz-brand-blue)",
                  },
                }}
              >
                <IconQrCode size={19} />
              </IconButton>
            </Tooltip>

            <ThemeToggle size="small" />
            <AdminNotificationBell role={user?.role} />

            <IconButton
              onClick={(e) => setAnchorEl(e.currentTarget)}
              title={user?.fullName || "Tài khoản quản trị"}
              aria-label="Mở menu tài khoản quản trị"
              sx={{
                p: 0,
                width: 38,
                height: 38,
                borderRadius: "7px",
                overflow: "hidden",
                border: "1px solid var(--cz-border-strong)",
              }}
            >
              <Avatar
                variant="square"
                sx={{
                  bgcolor: "secondary.main",
                  width: "100%",
                  height: "100%",
                  fontSize: "0.875rem",
                  fontWeight: 800,
                }}
              >
                {getInitials(user?.fullName)}
              </Avatar>
            </IconButton>

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              PaperProps={{
                elevation: 2,
                sx: {
                  mt: 1,
                  minWidth: 216,
                  borderRadius: "8px",
                  border: "1px solid var(--cz-border-strong)",
                  bgcolor: "background.paper",
                },
              }}
            >
              <Box
                sx={{
                  px: 2,
                  py: 1.25,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  mb: 0.5,
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3 }} noWrap>
                  {user?.fullName || "Quản trị viên"}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {roleDisplayLabel}
                </Typography>
              </Box>
              <MenuItem
                onClick={() => {
                  setAnchorEl(null);
                  router.push("/");
                }}
                sx={{ gap: 1.5, borderRadius: "6px", mx: 0.5 }}
              >
                <IconStorefront size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Trang khách hàng
                </Typography>
              </MenuItem>
              <MenuItem
                onClick={handleLogout}
                sx={{ gap: 1.5, color: "error.main", borderRadius: "6px", mx: 0.5 }}
              >
                <IconLogout size={17} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Đăng xuất
                </Typography>
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Sidebar Drawers */}
      <Box
        component="nav"
        sx={{
          width: { md: currentSidebarWidth },
          flexShrink: { md: 0 },
          transition: "width 200ms ease",
        }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": {
              width: SIDEBAR_WIDTH_EXPANDED,
              boxSizing: "border-box",
              borderRadius: 0,
            },
          }}
        >
          {renderSidebarContent(false)}
        </Drawer>

        <Drawer
          variant="permanent"
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              width: currentSidebarWidth,
              boxSizing: "border-box",
              borderRight: "1px solid",
              borderColor: "divider",
              borderRadius: 0,
              overflowX: "hidden",
              transition: "width 200ms ease",
            },
          }}
          open
        >
          {renderSidebarContent(sidebarCollapsed)}
        </Drawer>
      </Box>

      {/* Collapsed Rail Popover for Parent Group Children */}
      <Popover
        open={Boolean(railPopover)}
        anchorEl={railPopover?.anchorEl}
        onClose={() => setRailPopover(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        PaperProps={{
          elevation: 3,
          sx: {
            ml: 1,
            minWidth: 224,
            p: 1,
            borderRadius: "8px",
            border: "1px solid var(--cz-border-strong)",
            bgcolor: "background.paper",
          },
        }}
      >
        {railPopover && (
          <Box>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "block",
                px: 1.25,
                py: 0.75,
                fontWeight: 700,
                borderBottom: "1px solid",
                borderColor: "divider",
                mb: 0.5,
              }}
            >
              {railPopover.group.label}
            </Typography>
            <List disablePadding sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
              {railPopover.group.children?.map((child) => {
                const ChildIcon = child.icon;
                const isChildActive = activeTrail.item?.id === child.id;
                return (
                  <ListItemButton
                    key={child.id}
                    onClick={() => child.href && navigateTo(child.href)}
                    sx={{
                      borderRadius: "6px",
                      py: 0.75,
                      px: 1.25,
                      gap: 1.25,
                      bgcolor: isChildActive ? "var(--cz-elevated)" : "transparent",
                      color: isChildActive ? "text.primary" : "text.secondary",
                      "&:hover": {
                        bgcolor: isChildActive ? "var(--cz-elevated)" : "action.hover",
                        color: "text.primary",
                      },
                    }}
                  >
                    <ChildIcon size={17} />
                    <ListItemText
                      primary={child.label}
                      primaryTypographyProps={{
                        fontSize: "0.8125rem",
                        fontWeight: isChildActive ? 700 : 600,
                      }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        )}
      </Popover>

      {/* Main Content Area */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${currentSidebarWidth}px)` },
          mt: `${HEADER_HEIGHT}px`,
          minHeight: `calc(100vh - ${HEADER_HEIGHT}px)`,
          px: { xs: 2, sm: 3 },
          pt: { xs: 2, sm: 3 },
          pb: canUseBusinessAssistant ? { xs: 11, sm: 12 } : { xs: 2, sm: 3 },
          bgcolor: "background.default",
          transition: "width 200ms ease",
        }}
      >
        {children}
      </Box>

      {/* QR Ticket Scan Dialog */}
      <Dialog
        open={scanDialogOpen}
        onClose={() => setScanDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "10px",
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
          },
        }}
      >
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography component="span" variant="h6" sx={{ fontWeight: 700 }}>
            Quét vé QR Check-in
          </Typography>
          <IconButton onClick={() => setScanDialogOpen(false)} size="small" aria-label="Đóng">
            <IconClose size={19} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary">
            Sử dụng máy quét mã QR để kiểm tra tính hợp lệ của vé tại quầy soát vé Cinezo.
          </Typography>
        </DialogContent>
      </Dialog>

      {canUseBusinessAssistant && (
        <AssistantChat
          key={`business-${user?.id || user?.email || normalizedRole}`}
          variant="business"
          role={user?.role}
        />
      )}
    </Box>
  );
}
