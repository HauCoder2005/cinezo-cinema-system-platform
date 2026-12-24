/* eslint-disable @next/next/no-img-element */
"use client";

import React, { ChangeEvent, MouseEvent, useRef } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Trash2, UploadCloud } from "lucide-react";
import { resolveMediaUrl } from "@/utils/media";
import AppButton from "./AppButton";
import AppIconButton from "./AppIconButton";

export interface AppImageUploaderProps {
  label?: string;
  uploadText?: string;
  hint?: string;
  previewUrl?: string | null;
  alt?: string;
  onFileSelect: (file: File, fileList: FileList) => void;
  onRemove?: () => void;
  onError?: (message: string) => void;
  accept?: string;
  acceptedMimeTypes?: string[];
  maxSizeMB?: number;
  height?: number | string;
  aspectRatio?: string;
  error?: string;
  variant?: "dropzone" | "compact";
  removable?: boolean;
  replaceButtonText?: string;
}

export default function AppImageUploader({
  label,
  uploadText = "Tải ảnh lên",
  hint = "PNG, JPG hoặc WEBP",
  previewUrl,
  alt = "Xem trước hình ảnh",
  onFileSelect,
  onRemove,
  onError,
  accept = "image/*",
  acceptedMimeTypes,
  maxSizeMB,
  height = 180,
  aspectRatio,
  error,
  variant = "dropzone",
  removable = true,
  replaceButtonText = "Chọn ảnh mới",
}: AppImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const resolvedPreview = previewUrl
    ? previewUrl.startsWith("blob:") || previewUrl.startsWith("data:")
      ? previewUrl
      : resolveMediaUrl(previewUrl)
    : null;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    const file = files?.[0];
    if (!file || !files) return;

    if (acceptedMimeTypes?.length && !acceptedMimeTypes.includes(file.type)) {
      onError?.("Định dạng ảnh không hợp lệ. Vui lòng chọn JPEG, PNG hoặc WEBP.");
      event.target.value = "";
      return;
    }

    if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
      onError?.(`Dung lượng ảnh không được vượt quá ${maxSizeMB} MB.`);
      event.target.value = "";
      return;
    }

    onFileSelect(file, files);
    event.target.value = "";
  };

  const handleRemove = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onRemove?.();
  };

  if (variant === "compact") {
    return (
      <Box>
        <Box
          sx={{
            p: 2,
            borderRadius: "8px",
            bgcolor: "background.default",
            border: "1px dashed",
            borderColor: error ? "error.main" : "divider",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              {resolvedPreview && (
                <img
                  src={resolvedPreview}
                  alt={alt}
                  style={{
                    width: 56,
                    height: 56,
                    objectFit: "cover",
                    borderRadius: 8,
                    border: "1px solid var(--cz-border)",
                  }}
                />
              )}
              <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 700, color: "text.primary" }}>
                  {label || "Hình ảnh đại diện"}
                </Typography>
                {hint && (
                  <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                    {hint}
                  </Typography>
                )}
              </Box>
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {resolvedPreview && removable && onRemove && (
                <AppIconButton
                  title="Xóa ảnh"
                  color="error"
                  onClick={handleRemove}
                >
                  <Trash2 size={16} />
                </AppIconButton>
              )}
              <AppButton variantType="outline" component="label" size="small">
                {resolvedPreview ? replaceButtonText : uploadText}
                <input
                  ref={inputRef}
                  type="file"
                  hidden
                  accept={accept}
                  onChange={handleChange}
                />
              </AppButton>
            </Box>
          </Stack>
        </Box>
        {error && (
          <Typography variant="caption" color="error.main" sx={{ mt: 0.5, display: "block" }}>
            {error}
          </Typography>
        )}
      </Box>
    );
  }

  return (
    <Box>
      {label && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 700, mb: 1, display: "block" }}
        >
          {label}
        </Typography>
      )}

      <Box
        sx={{
          position: "relative",
          width: "100%",
          ...(aspectRatio ? { aspectRatio } : { height }),
          borderRadius: "8px",
          border: "1px dashed",
          borderColor: error ? "error.main" : "divider",
          bgcolor: "background.default",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {resolvedPreview ? (
          <>
            <img
              src={resolvedPreview}
              alt={alt}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <Box
              sx={{
                position: "absolute",
                top: 8,
                right: 8,
                display: "flex",
                gap: 0.75,
              }}
            >
              <AppIconButton
                title={replaceButtonText}
                color="primary"
                component="label"
                sx={{
                  bgcolor: "background.paper",
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <UploadCloud size={16} />
                <input
                  ref={inputRef}
                  type="file"
                  accept={accept}
                  hidden
                  onChange={handleChange}
                />
              </AppIconButton>

              {removable && onRemove && (
                <AppIconButton
                  type="button"
                  title="Xóa ảnh"
                  color="error"
                  onClick={handleRemove}
                  sx={{
                    bgcolor: "background.paper",
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Trash2 size={16} />
                </AppIconButton>
              )}
            </Box>
          </>
        ) : (
          <Box
            component="label"
            sx={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.75,
              cursor: "pointer",
              p: 2,
              textAlign: "center",
              color: "text.secondary",
              "&:hover": { color: "primary.main" },
            }}
          >
            <UploadCloud size={26} color="var(--cz-accent)" />
            <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>
              {uploadText}
            </Typography>
            {hint && (
              <Typography variant="caption" color="text.secondary">
                {hint}
              </Typography>
            )}
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              hidden
              onChange={handleChange}
            />
          </Box>
        )}
      </Box>

      {error && (
        <Typography variant="caption" color="error.main" sx={{ mt: 0.5, display: "block" }}>
          {error}
        </Typography>
      )}
    </Box>
  );
}
