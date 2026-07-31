"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";

import { ChevronLeft, ChevronRight, Ticket } from "lucide-react";

import { Banner, IBanner } from "@/types/data/home/banner";

const AUTO_PLAY_DELAY = 6500;

function resolveImageUrl(
  imageBaseUrl: string,
  imagePath: string,
): string {
  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://")
  ) {
    return imagePath;
  }

  if (!imageBaseUrl) {
    return imagePath.startsWith("/")
      ? imagePath
      : `/${imagePath}`;
  }

  return `${imageBaseUrl}/${imagePath.replace(/^\//, "")}`;
}

export default function BannerSlide() {
  const imageBaseUrl =
    process.env.NEXT_PUBLIC_IMAGE_URL?.replace(/\/$/, "") ?? "";

  const bannerQuery = useQuery({
    ...Banner.objects.paginateQueryFactory(),
  });

  // Giữ nguyên cấu trúc response đang được source cũ sử dụng.
  const banners: IBanner[] = bannerQuery.data?.data ?? [];

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const totalBanners = banners.length;

  useEffect(() => {
    if (totalBanners === 0) {
      setActiveIndex(0);
      return;
    }

    setActiveIndex((currentIndex) =>
      currentIndex >= totalBanners ? 0 : currentIndex,
    );
  }, [totalBanners]);

  useEffect(() => {
    if (totalBanners <= 1 || isPaused) {
      return;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex(
        (currentIndex) =>
          (currentIndex + 1) % totalBanners,
      );
    }, AUTO_PLAY_DELAY);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isPaused, totalBanners]);

  const handlePrevious = () => {
    if (totalBanners <= 1) {
      return;
    }

    setActiveIndex(
      (currentIndex) =>
        (currentIndex - 1 + totalBanners) %
        totalBanners,
    );
  };

  const handleNext = () => {
    if (totalBanners <= 1) {
      return;
    }

    setActiveIndex(
      (currentIndex) =>
        (currentIndex + 1) % totalBanners,
    );
  };

  if (bannerQuery.isLoading) {
    return (
      <Box
        component="section"
        sx={{
          width: "100%",
          height: {
            xs: 360,
            sm: 460,
            md: 540,
            lg: 620,
            xl: 680,
          },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.paper",
          borderTop: "1px solid",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <CircularProgress size={38} />
      </Box>
    );
  }

  if (bannerQuery.isError || totalBanners === 0) {
    return (
      <Box
        component="section"
        sx={{
          width: "100%",
          height: {
            xs: 300,
            sm: 380,
            md: 440,
          },
          px: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.paper",
          borderTop: "1px solid",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          textAlign="center"
        >
          Hiện chưa có banner để hiển thị.
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      component="section"
      aria-label="Banner phim nổi bật"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      sx={{
        position: "relative",
        width: "100%",
        overflow: "hidden",
        bgcolor: "#050816",
        borderTop: "1px solid",
        borderBottom: "1px solid",
        borderColor: "divider",
      }}
    >
      {/* Danh sách slide */}
      <Box
        sx={{
          display: "flex",
          transform: `translateX(-${activeIndex * 100}%)`,
          transition:
            "transform 700ms cubic-bezier(0.22, 1, 0.36, 1)",

          "@media (prefers-reduced-motion: reduce)": {
            transition: "none",
          },
        }}
      >
        {banners.map((banner, bannerIndex) => {
          const imageUrl = resolveImageUrl(
            imageBaseUrl,
            banner.imageUrl,
          );

          return (
            <Box
              component="article"
              key={`${banner.imageUrl}-${bannerIndex}`}
              aria-hidden={bannerIndex !== activeIndex}
              sx={{
                position: "relative",
                width: "100%",
                height: {
                  xs: 360,
                  sm: 460,
                  md: 540,
                  lg: 620,
                  xl: 680,
                },
                flexShrink: 0,
                overflow: "hidden",
                bgcolor: "#050816",
              }}
            >
              {/* Ảnh nền mờ để lấp khoảng trống */}
              <Box
                component="img"
                src={imageUrl}
                alt=""
                aria-hidden
                sx={{
                  position: "absolute",
                  inset: "-30px",
                  width: "calc(100% + 60px)",
                  height: "calc(100% + 60px)",
                  objectFit: "cover",
                  objectPosition: "center",
                  opacity: 0.52,
                  filter: "blur(28px)",
                  transform: "scale(1.1)",
                }}
              />

              {/* Lớp nền nhẹ */}
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  bgcolor: "rgba(3, 6, 18, 0.16)",
                }}
              />

              {/* Ảnh chính hiển thị toàn bộ, không bị cắt */}
              <Box
                component="img"
                src={imageUrl}
                alt="Banner phim nổi bật"
                sx={{
                  position: "relative",
                  zIndex: 1,
                  width: "100%",
                  height: "100%",
                  display: "block",
                  objectFit: "contain",
                  objectPosition: "center",
                }}
              />

              {/* Gradient giúp phần chữ dễ đọc */}
              <Box
                sx={{
                  position: "absolute",
                  zIndex: 2,
                  inset: 0,
                  pointerEvents: "none",
                  background: {
                    xs: `
                      linear-gradient(
                        180deg,
                        rgba(3, 6, 18, 0.02) 25%,
                        rgba(3, 6, 18, 0.88) 100%
                      )
                    `,
                    md: `
                      linear-gradient(
                        90deg,
                        rgba(3, 6, 18, 0.9) 0%,
                        rgba(3, 6, 18, 0.54) 30%,
                        rgba(3, 6, 18, 0.06) 67%,
                        rgba(3, 6, 18, 0.18) 100%
                      )
                    `,
                  },
                }}
              />

              {/* Nội dung banner */}
              <Box
                sx={{
                  position: "absolute",
                  zIndex: 3,
                  inset: 0,
                  display: "flex",
                  alignItems: "flex-end",
                }}
              >
                <Container
                  maxWidth="xl"
                  sx={{
                    pb: {
                      xs: 6,
                      sm: 7,
                      md: 9,
                    },
                  }}
                >
                  <Box
                    sx={{
                      maxWidth: {
                        xs: "100%",
                        sm: 600,
                      },
                      pl: {
                        xs: 2,
                        md: 3,
                      },
                      borderLeft: "4px solid",
                      borderColor: "primary.main",
                    }}
                  >
                    <Typography
                      component="p"
                      variant="overline"
                      sx={{
                        mb: 0.75,
                        color: "primary.light",
                        fontWeight: 800,
                        letterSpacing: "0.18em",
                        textShadow:
                          "0 2px 12px rgba(0, 0, 0, 0.85)",
                      }}
                    >
                      PHIM NỔI BẬT
                    </Typography>

                    <Typography
                      component="h2"
                      sx={{
                        mb: 1.5,
                        color: "common.white",
                        fontFamily: "var(--font-heading)",
                        fontSize: {
                          xs: 30,
                          sm: 40,
                          md: 50,
                        },
                        fontWeight: 800,
                        lineHeight: 1.08,
                        textShadow:
                          "0 4px 24px rgba(0, 0, 0, 0.8)",
                      }}
                    >
                      Phim Bom Tấn Của Tuần
                    </Typography>

                    <Typography
                      sx={{
                        maxWidth: 540,
                        mb: 3,
                        color: "rgba(255, 255, 255, 0.84)",
                        fontSize: {
                          xs: 14,
                          md: 16,
                        },
                        lineHeight: 1.7,
                        textShadow:
                          "0 2px 10px rgba(0, 0, 0, 0.75)",
                      }}
                    >
                      Trải nghiệm những thước phim hấp dẫn với
                      chất lượng trình chiếu hiện đại tại hệ
                      thống Cinema.
                    </Typography>

                    {banner.linkUrl && (
                      <Box
                        component="a"
                        href={banner.linkUrl}
                        sx={{
                          minHeight: 48,
                          px: 3,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 1,
                          color: "primary.contrastText",
                          bgcolor: "primary.main",
                          border: "1px solid",
                          borderColor: "primary.main",
                          fontFamily: "var(--font-heading)",
                          fontSize: 14,
                          fontWeight: 700,
                          textDecoration: "none",
                          transition:
                            "transform 180ms ease, background-color 180ms ease",

                          "&:hover": {
                            bgcolor: "primary.dark",
                            transform: "translateY(-2px)",
                          },

                          "@media (prefers-reduced-motion: reduce)": {
                            transition: "none",
                            transform: "none",
                          },
                        }}
                      >
                        <Ticket size={19} />
                        Đặt vé ngay
                      </Box>
                    )}
                  </Box>
                </Container>
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* Nút quay lại */}
      {totalBanners > 1 && (
        <Box
          component="button"
          type="button"
          onClick={handlePrevious}
          aria-label="Xem banner trước"
          sx={{
            position: "absolute",
            zIndex: 10,
            top: "50%",
            left: {
              xs: 12,
              md: 28,
            },
            width: {
              xs: 42,
              md: 48,
            },
            height: {
              xs: 42,
              md: 48,
            },
            p: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "translateY(-50%)",
            color: "common.white",
            bgcolor: "rgba(3, 6, 18, 0.68)",
            border: "1px solid",
            borderColor: "rgba(255, 255, 255, 0.34)",
            borderRadius: 0,
            cursor: "pointer",
            backdropFilter: "blur(8px)",
            transition:
              "background-color 180ms ease, transform 180ms ease",

            "&:hover": {
              bgcolor: "primary.main",
              transform:
                "translateY(-50%) translateX(-2px)",
            },
          }}
        >
          <ChevronLeft size={20} />
        </Box>
      )}

      {/* Nút tiếp theo */}
      {totalBanners > 1 && (
        <Box
          component="button"
          type="button"
          onClick={handleNext}
          aria-label="Xem banner tiếp theo"
          sx={{
            position: "absolute",
            zIndex: 10,
            top: "50%",
            right: {
              xs: 12,
              md: 28,
            },
            width: {
              xs: 42,
              md: 48,
            },
            height: {
              xs: 42,
              md: 48,
            },
            p: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "translateY(-50%)",
            color: "common.white",
            bgcolor: "rgba(3, 6, 18, 0.68)",
            border: "1px solid",
            borderColor: "rgba(255, 255, 255, 0.34)",
            borderRadius: 0,
            cursor: "pointer",
            backdropFilter: "blur(8px)",
            transition:
              "background-color 180ms ease, transform 180ms ease",

            "&:hover": {
              bgcolor: "primary.main",
              transform:
                "translateY(-50%) translateX(2px)",
            },
          }}
        >
          <ChevronRight size={20} />
        </Box>
      )}

      {/* Chỉ báo slide */}
      {totalBanners > 1 && (
        <Box
          sx={{
            position: "absolute",
            zIndex: 10,
            bottom: {
              xs: 18,
              md: 26,
            },
            left: "50%",
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            transform: "translateX(-50%)",
          }}
        >
          {banners.map((banner, bannerIndex) => {
            const isActive =
              bannerIndex === activeIndex;

            return (
              <Box
                component="button"
                type="button"
                key={`indicator-${banner.imageUrl}-${bannerIndex}`}
                onClick={() =>
                  setActiveIndex(bannerIndex)
                }
                aria-label={`Chuyển đến banner ${
                  bannerIndex + 1
                }`}
                aria-current={
                  isActive ? "true" : undefined
                }
                sx={{
                  width: isActive ? 34 : 12,
                  height: 4,
                  p: 0,
                  border: 0,
                  borderRadius: 0,
                  cursor: "pointer",
                  bgcolor: isActive
                    ? "primary.main"
                    : "rgba(255, 255, 255, 0.55)",
                  transition:
                    "width 220ms ease, background-color 220ms ease",

                  "&:hover": {
                    bgcolor: isActive
                      ? "primary.light"
                      : "rgba(255, 255, 255, 0.9)",
                  },

                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                  },
                }}
              />
            );
          })}
        </Box>
      )}
    </Box>
  );
}