const apiEndpoint =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8080/api";

export const appConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "Cinezo Cinema",
  apiEndpoint,
  imageBaseUrl: (process.env.NEXT_PUBLIC_IMAGE_URL || apiEndpoint.replace(/\/api\/?$/, "")).replace(
    /\/+$/,
    "",
  ),

  pageSizeOptions: [10, 20, 50, 100],
  defaultPageSize: 10,

  defaultDateWithoutSeparators: "YYYYMMDD",
  defaultDateFormat: "YYYY-MM-DD",
  defaultDateMonth: "MM/DD",
  defaultTimeFormat: "HH:mm",
  defaultMonthFormatForReport: "YYYYMM",
  defaultMonthFormat: "MM/YYYY",
  defaultDateTimeFormat: "YYYY-MM-DD HH:mm",
  defaultDateTimeFormatA: "YYYY-MM-DD HH:mm A",
  defaultStringifyFormat: "YYYY-MM-DDTHH:mm:ss",
  dateMonthYearFormat: "YYYY-MM-DD",

  defaultListParams: { page: 1, perPage: 10 },
} as const;
