"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardMedia from "@mui/material/CardMedia";
import CardContent from "@mui/material/CardContent";
import Link from "next/link";
import AppButton from "./AppButton";
import AppStatusBadge from "./AppStatusBadge";
import ConfirmationNumberIcon from "@mui/icons-material/ConfirmationNumber";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

export interface MovieCardProps {
  id: number | string;
  title: string;
  posterUrl?: string | null;
  genre?: string | null;
  durationMinutes?: number | null;
  status?: string | null;
  ageRating?: string | null;
  onBookClick?: (id: number | string) => void;
  className?: string;
}

export default function MovieCard({
  id,
  title,
  posterUrl,
  genre,
  durationMinutes,
  status = "NOW_SHOWING",
  ageRating,
  onBookClick,
  className = "",
}: MovieCardProps) {
  const IMAGE_BASE = (
    process.env.NEXT_PUBLIC_IMAGE_URL ?? "http://localhost:8080"
  ).replace(/\/+$/, "");

  const resolvePosterUrl = (url?: string | null) => {
    if (!url || !url.trim()) return "/poster/placeholder.jpg";
    const raw = url.trim();
    if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
    if (raw.startsWith("/")) return `${IMAGE_BASE}${raw}`;
    return `${IMAGE_BASE}/${raw}`;
  };

  const normalizeStatus = (s?: string | null) =>
    String(s ?? "").trim().toUpperCase().replace(/-/g, "_");

  const normalizedStatus = normalizeStatus(status);
  const isNowShowing = normalizedStatus === "NOW_SHOWING";

  return (
    <Card
      className={className}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRadius: "12px",
        overflow: "hidden",
        position: "relative",
        transition: "transform 0.25s ease-in-out, box-shadow 0.25s ease-in-out",
        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow: (theme) =>
            theme.palette.mode === "dark"
              ? "0 12px 24px -4px rgba(0, 0, 0, 0.6), 0 0 16px rgba(99, 102, 241, 0.2)"
              : "0 12px 24px -4px rgba(0, 0, 0, 0.12)",
        },
      }}
    >
      <Box sx={{ position: "relative", paddingTop: "140%", overflow: "hidden" }}>
        <CardMedia
          component="img"
          image={resolvePosterUrl(posterUrl)}
          alt={title}
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transition: "transform 0.3s ease-in-out",
            "&:hover": {
              transform: "scale(1.04)",
            },
          }}
        />

        <Box
          sx={{
            position: "absolute",
            top: 10,
            left: 10,
            right: 10,
            display: "flex",
            justify: "space-between",
            alignItems: "center",
            zIndex: 2,
          }}
        >
          <AppStatusBadge
            status={isNowShowing ? "success" : "warning"}
            label={isNowShowing ? "Đang chiếu" : "Sắp chiếu"}
          />
          {ageRating && (
            <Box
              sx={{
                bgcolor: "rgba(0,0,0,0.75)",
                color: "#ffffff",
                fontSize: "0.75rem",
                fontWeight: 700,
                px: 1,
                py: 0.25,
                borderRadius: "4px",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              {ageRating}
            </Box>
          )}
        </Box>

        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)",
            opacity: 0,
            transition: "opacity 0.25s ease-in-out",
            display: "flex",
            alignItems: "flex-end",
            p: 2,
            "&:hover": {
              opacity: 1,
            },
          }}
        >
          {isNowShowing && onBookClick ? (
            <AppButton
              variantType="danger"
              fullWidth
              size="small"
              startIcon={<ConfirmationNumberIcon />}
              onClick={() => onBookClick(id)}
            >
              Đặt vé ngay
            </AppButton>
          ) : (
            <Link href={`/movies/${id}`} style={{ width: "100%", textDecoration: "none" }}>
              <AppButton variantType="primary" fullWidth size="small" startIcon={<InfoOutlinedIcon />}>
                Xem chi tiết
              </AppButton>
            </Link>
          )}
        </Box>
      </Box>

      <CardContent sx={{ p: 2, flexGrow: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
        <Link href={`/movies/${id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <Typography
            variant="h6"
            component="h3"
            sx={{
              fontWeight: 700,
              fontSize: "1rem",
              lineHeight: 1.3,
              display: "-webkit-box",
              WebkitLineClamp: 1,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              "&:hover": { color: "primary.main" },
            }}
          >
            {title}
          </Typography>
        </Link>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: "0.8125rem" }}>
          {genre || "Chưa rõ thể loại"} {durationMinutes ? `• ${durationMinutes} phút` : ""}
        </Typography>
      </CardContent>
    </Card>
  );
}
