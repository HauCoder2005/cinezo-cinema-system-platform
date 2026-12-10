import { createTheme, ThemeOptions } from "@mui/material/styles";

type ThemeMode = "light" | "dark";

const getThemeOptions = (mode: ThemeMode): ThemeOptions => {
  const isDark = mode === "dark";

  const backgroundDefault = isDark ? "#09090B" : "#F8F9FB";
  const backgroundPaper = isDark ? "#121215" : "#FFFFFF";
  const surfaceElevated = isDark ? "#1A1A1F" : "#F3F6FA";

  const textPrimary = isDark ? "#FAFAFA" : "#1E293B";
  const textSecondary = isDark ? "#A1A1AA" : "#526277";
  const textDisabled = isDark ? "#71717A" : "#94A3B8";

  const primaryMain = isDark ? "#FF4D5E" : "#FF4D5E";
  const primaryLight = isDark ? "#FF7583" : "#FF7583";
  const primaryDark = isDark ? "#E6394B" : "#E03144";

  const secondaryMain = isDark ? "#38BDF8" : "#015198";
  const secondaryLight = isDark ? "#7DD3FC" : "#258DCF";
  const secondaryDark = isDark ? "#0284C7" : "#013D75";

  const divider = isDark ? "#27272A" : "#D8E2EE";
  const borderStrong = isDark ? "#3F3F46" : "#B8C8DC";

  const hoverBackground = isDark
    ? "rgba(255, 255, 255, 0.05)"
    : "rgba(15, 23, 42, 0.04)";

  const selectedBackground = isDark
    ? "rgba(255, 82, 96, 0.14)"
    : "rgba(255, 77, 90, 0.10)";

  return {
    palette: {
      mode,
      primary: {
        main: primaryMain,
        light: primaryLight,
        dark: primaryDark,
        contrastText: "#FFFFFF",
      },
      secondary: {
        main: secondaryMain,
        light: secondaryLight,
        dark: secondaryDark,
        contrastText: "#FFFFFF",
      },
      error: {
        main: isDark ? "#EF4444" : "#DC2626",
        light: "#F87171",
        dark: "#B91C1C",
      },
      warning: {
        main: isDark ? "#F59E0B" : "#D97706",
        light: "#FBBF24",
        dark: "#B45309",
      },
      info: {
        main: isDark ? "#38BDF8" : "#0369A1",
        light: "#7DD3FC",
        dark: "#075985",
      },
      success: {
        main: isDark ? "#22C55E" : "#15803D",
        light: "#4ADE80",
        dark: "#166534",
      },
      background: {
        default: backgroundDefault,
        paper: backgroundPaper,
      },
      text: {
        primary: textPrimary,
        secondary: textSecondary,
        disabled: textDisabled,
      },
      divider,
      action: {
        active: textSecondary,
        hover: hoverBackground,
        selected: selectedBackground,
        disabled: textDisabled,
        disabledBackground: isDark
          ? "rgba(255, 255, 255, 0.05)"
          : "rgba(15, 23, 42, 0.04)",
      },
    },

    typography: {
      fontFamily: [
        "var(--next-font-admin-inter)",
        "var(--next-font-admin-roboto)",
        '"Inter"',
        '"Roboto"',
        "-apple-system",
        "BlinkMacSystemFont",
        '"Segoe UI"',
        "sans-serif",
      ].join(","),
      h1: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700, letterSpacing: "-0.02em" },
      h2: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700, letterSpacing: "-0.015em" },
      h3: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700, letterSpacing: "-0.015em" },
      h4: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700, letterSpacing: "-0.015em" },
      h5: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700 },
      h6: { fontFamily: 'var(--next-font-admin-inter), var(--next-font-admin-roboto), "Inter", "Roboto", sans-serif', fontWeight: 700 },
      subtitle1: { fontWeight: 600 },
      subtitle2: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },

    shape: {
      borderRadius: 6,
    },

    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: backgroundDefault,
            color: textPrimary,
            minHeight: "100vh",
          },
        },
      },

      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
            borderRadius: "8px",
            borderColor: divider,
          },
        },
      },

      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: "8px",
            backgroundImage: "none",
            boxShadow: "none",
            border: `1px solid ${divider}`,
          },
        },
      },

      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: "6px",
            textTransform: "none",
            fontWeight: 600,
            boxShadow: "none",
            "&:hover": {
              boxShadow: "none",
            },
          },
        },
      },

      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: "6px",
          },
        },
      },

      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: "6px",
            backgroundColor: surfaceElevated,
            "& fieldset": {
              borderColor: borderStrong,
            },
            "&:hover fieldset": {
              borderColor: isDark ? "#52525B" : "#8FA3BD",
            },
          },
        },
      },

      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: "10px",
            backgroundImage: "none",
            border: `1px solid ${divider}`,
          },
        },
      },

      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: "4px",
            fontWeight: 600,
          },
        },
      },

      MuiTableCell: {
        styleOverrides: {
          root: {
            borderColor: divider,
            padding: "12px 16px",
          },
          head: {
            fontWeight: 600,
            fontSize: "0.8125rem",
            backgroundColor: surfaceElevated,
            color: textSecondary,
          },
        },
      },
    },
  };
};

export const createAppTheme = (mode: ThemeMode) => createTheme(getThemeOptions(mode));

export const lightTheme = createAppTheme("light");
export const darkTheme = createAppTheme("dark");
