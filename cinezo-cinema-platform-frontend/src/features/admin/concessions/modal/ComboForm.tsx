/* eslint-disable @next/next/no-img-element */
"use client";

import type { ChangeEvent, MouseEvent } from "react";
import React, { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import {
  Minus,
  Package,
  Plus,
  Search,
  Tag,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import {
  CartItem,
  Combo,
  ICombo,
  IComboData,
  IComboItem,
  useCreateComboMutation,
  useEditComboMutation,
} from "@/types/data/concession";
import {
  convertCartItemToComboItemData,
  convertComboItemToCartItem,
  convertIComboToISCombo,
  initialComboData,
} from "@/utils/combo-logic";
import { createVoucherSchema } from "@/types/data/voucher/schema/voucher";
import { notify } from "@/lib/notifications";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import AppInput from "@/components/common/AppInput";
import AppButton from "@/components/common/AppButton";
import AppIconButton from "@/components/common/AppIconButton";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppEmptyState from "@/components/common/AppEmptyState";

export default function ComboForm({
  onClose,
  refetchCombo,
  type,
  combo,
  comboItem,
  formId,
  hideFooter = false,
  onPendingChange,
}: {
  onClose: () => void;
  refetchCombo: () => Promise<unknown> | void;
  type: "create" | "edit";
  combo?: ICombo | null;
  comboItem?: IComboItem[];
  formId?: string;
  hideFooter?: boolean;
  onPendingChange?: (_pending: boolean) => void;
}) {
  const urlImage = process.env.NEXT_PUBLIC_IMAGE_URL || "";

  const queryParams = useMemo(() => ({ page: 1, size: 1000 }), []);

  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [imageCleared, setImageCleared] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() =>
    comboItem ? comboItem.map(convertComboItemToCartItem) : []
  );
  const [searchTerm, setSearchTerm] = useState("");

  const { data } = useQuery({
    ...Combo.adminProductPaginateQueryFactory(queryParams),
  });

  const filteredProducts = useMemo(() => {
    const productList = data?.data || [];
    if (!searchTerm.trim()) return productList;
    const kw = searchTerm.trim().toLowerCase();
    return productList.filter((item) => item.name?.toLowerCase().includes(kw));
  }, [data?.data, searchTerm]);

  const selectedQuantityMap = useMemo(() => {
    return new Map(cart.map((item) => [item.productId, Number(item.quantity || 0)]));
  }, [cart]);

  const { mutate: createCombo, isPending: isCreating } = useCreateComboMutation();
  const { mutate: updateCombo, isPending: isUpdating } = useEditComboMutation();
  const isPending = isCreating || isUpdating;

  useEffect(() => {
    onPendingChange?.(isPending);
  }, [isPending, onPendingChange]);

  const modCombo = useMemo(
    () => (type === "edit" && combo ? convertIComboToISCombo(combo as ICombo) : null),
    [type, combo]
  );

  const methods = useForm<any>({
    defaultValues: modCombo ?? initialComboData,
    mode: "onChange",
    resolver: yupResolver(createVoucherSchema()),
  });

  const isPriceDirty = Boolean(methods.formState.dirtyFields?.price);

  useEffect(() => {
    if (type === "edit" && modCombo) {
      methods.reset(modCombo);
    } else if (type === "create") {
      methods.reset(initialComboData);
    }
  }, [type, modCombo, methods]);

  const existingPreview =
    type === "edit" && combo?.imageUrl && !imageCleared
      ? combo.imageUrl.startsWith("http")
        ? combo.imageUrl
        : `${urlImage}${combo.imageUrl}`
      : null;
  const bannerPreview = uploadedPreview ?? existingPreview;

  const showStockWarningToast = (productName: string, stock: number) => {
    notify.warning("Không đủ tồn kho", {
      description:
        stock > 0
          ? `${productName} chỉ còn ${stock} sản phẩm trong kho.`
          : `${productName} hiện đã hết hàng.`,
      duration: 3200,
    });
  };

  const increase = (productId: number) => {
    const targetItem = cart.find((item) => item.productId === productId);
    if (!targetItem) return;
    const itemStock = Number(targetItem.stock || 0);
    if (Number(targetItem.quantity || 0) >= itemStock) {
      showStockWarningToast(targetItem.name, itemStock);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity: Math.min(Number(item.stock || 0), Number(item.quantity || 0) + 1),
            }
          : item
      )
    );
  };

  const decrease = (productId: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item
      )
    );
  };

  const handleAdd = (product: ICombo) => {
    const productStock = Number(product.stock || 0);
    if (productStock <= 0) {
      showStockWarningToast(product.name, productStock);
      return;
    }

    const selectedItem = cart.find((item) => item.productId === product.id);
    if (selectedItem && selectedItem.quantity >= productStock) {
      showStockWarningToast(product.name, productStock);
      return;
    }

    setCart((prev) => {
      const index = prev.findIndex((p) => p.productId === product.id);
      if (index !== -1) {
        return prev.map((item, i) =>
          i === index
            ? {
                ...item,
                quantity: Math.min(productStock, Number(item.quantity || 0) + 1),
              }
            : item
        );
      }

      return [
        ...prev,
        {
          ...product,
          id: 0,
          productId: product.id,
          quantity: 1,
        },
      ];
    });
  };

  const removeItem = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  useEffect(() => {
    if (type !== "create" || isPriceDirty) return;
    methods.setValue("price", total, {
      shouldValidate: true,
      shouldDirty: false,
    });
  }, [total, methods, type, isPriceDirty]);

  const price = methods.watch("price") ?? 0;

  const onSubmit = async (data: IComboData) => {
    const formData = new FormData();

    if (data.name) formData.append("name", String(data.name));
    if (data.price !== undefined && data.price !== null) {
      formData.append("price", String(data.price));
    }
    if (
      data.bannerFile &&
      data.bannerFile instanceof FileList &&
      data.bannerFile.length > 0
    ) {
      formData.append("bannerFile", data.bannerFile[0]);
    }

    formData.append(
      "item",
      JSON.stringify(cart.map(convertCartItemToComboItemData))
    );

    try {
      if (type === "create") {
        await new Promise<void>((resolve, reject) => {
          createCombo(formData, {
            onSuccess: async () => {
              notify.success("Tạo combo thành công", {
                description: "Combo mới đã được thêm vào danh sách F&B.",
              });
              methods.reset(initialComboData);
              setCart([]);
              setUploadedPreview(null);
              await Promise.resolve(refetchCombo());
              onClose();
              resolve();
            },
            onError: (error) => {
              notify.error("Tạo combo thất bại", {
                description:
                  error.message || "Đã có lỗi xảy ra. Vui lòng thử lại.",
              });
              reject(error);
            },
          });
        });
      } else {
        await new Promise<void>((resolve, reject) => {
          updateCombo(
            { id: Number(combo?.id), payload: formData },
            {
              onSuccess: async () => {
                notify.success("Cập nhật combo thành công", {
                  description: "Thông tin combo đã được cập nhật.",
                });
                await Promise.resolve(refetchCombo());
                onClose();
                resolve();
              },
              onError: (error) => {
                notify.error("Cập nhật combo thất bại", {
                  description:
                    error.message || "Đã có lỗi xảy ra. Vui lòng thử lại.",
                });
                reject(error);
              },
            }
          );
        });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedPreview(URL.createObjectURL(file));
      setImageCleared(false);
    }
  };

  const removeImage = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadedPreview(null);
    setImageCleared(true);
    methods.setValue("bannerFile", null as any);
  };

  return (
    <Box
      component="form"
      id={formId}
      method="post"
      onSubmit={methods.handleSubmit(onSubmit)}
      sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}
    >
      {/* Section 1: Thông tin cơ bản */}
      <AdminSection>
        <AdminSectionBlock sx={{ py: 1.75 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "6px",
                bgcolor: "var(--cz-accent-soft)",
                color: "primary.main",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Tag size={17} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Thông tin cơ bản
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Nhập tên combo, giá bán ưu đãi và ảnh đại diện.
              </Typography>
            </Box>
          </Box>
        </AdminSectionBlock>

        <AdminSectionBlock noBorder>
          <Grid container spacing={2.5} alignItems="stretch">
            <Grid size={{ xs: 12, lg: 8 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <AppInput
                    id="combo_name"
                    size="small"
                    label="Tên combo"
                    placeholder="Ví dụ: Combo Solo Tiết Kiệm"
                    InputLabelProps={{ shrink: true }}
                    required
                    {...methods.register("name")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    id="combo_price"
                    size="small"
                    label="Giá bán ưu đãi"
                    type="number"
                    inputProps={{ min: 0, max: total }}
                    endAdornment={
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                        VNĐ
                      </Typography>
                    }
                    InputLabelProps={{ shrink: true }}
                    {...methods.register("price")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <Box
                    sx={{
                      height: "100%",
                      minHeight: 44,
                      px: 2,
                      py: 1,
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: "var(--cz-accent)",
                      bgcolor: "var(--cz-accent-soft)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1.5,
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700, color: "primary.main" }}>
                      Tổng giá lẻ
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      className="tabular-nums"
                      sx={{ fontWeight: 800, color: "text.primary" }}
                    >
                      {total.toLocaleString("vi-VN")} đ
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <Box
                sx={{
                  height: 152,
                  borderRadius: "8px",
                  border: "1px dashed",
                  borderColor: "divider",
                  bgcolor: "background.default",
                  overflow: "hidden",
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {bannerPreview ? (
                  <>
                    <img
                      src={bannerPreview}
                      alt="Xem trước ảnh combo"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                      <AppIconButton
                        title="Xóa ảnh"
                        color="error"
                        onClick={removeImage}
                        sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider" }}
                      >
                        <Trash2 size={16} />
                      </AppIconButton>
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
                      gap: 0.5,
                      cursor: "pointer",
                      p: 2,
                      textAlign: "center",
                    }}
                  >
                    <UploadCloud size={24} color="var(--cz-accent)" />
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      Tải ảnh combo
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      JPEG, PNG, WEBP
                    </Typography>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      {...methods.register("bannerFile", {
                        onChange: handleFileChange,
                      })}
                    />
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </AdminSectionBlock>
      </AdminSection>

      {/* Section 2: Thành phần combo */}
      <AdminSection>
        <AdminSectionBlock sx={{ py: 1.75 }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "6px",
                  bgcolor: "var(--cz-accent-soft)",
                  color: "primary.main",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Package size={17} />
              </Box>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Thành phần combo
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Chọn sản phẩm lẻ bên trái và điều chỉnh số lượng từng món bên phải.
                </Typography>
              </Box>
            </Box>

            <AppStatusBadge status="primary" label={`${cart.length} món đã chọn`} />
          </Box>
        </AdminSectionBlock>

        <AdminSectionBlock noBorder>
          <Grid container spacing={2.5} alignItems="stretch">
            {/* Left column: Available products */}
            <Grid size={{ xs: 12, lg: 6 }}>
              <AdminSection sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                <AdminSectionBlock sx={{ p: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
                    Danh sách sản phẩm lẻ
                  </Typography>
                  <AppInput
                    size="small"
                    placeholder="Tìm sản phẩm lẻ..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    startAdornment={<Search size={16} />}
                  />
                </AdminSectionBlock>

                <Box sx={{ flex: 1, maxHeight: 390, overflowY: "auto", p: 2 }}>
                  {filteredProducts.length === 0 ? (
                    <AppEmptyState
                      title="Không tìm thấy sản phẩm"
                      description="Hãy thử tìm bằng từ khóa khác."
                      minHeight={220}
                    />
                  ) : (
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
                      {filteredProducts.map((item) => {
                        const itemStock = Number(item.stock || 0);
                        const selectedQuantity = Number(
                          selectedQuantityMap.get(item.id) || 0
                        );
                        const isOutOfStock = itemStock <= 0;
                        const hasReachedStock =
                          selectedQuantity >= itemStock && itemStock > 0;
                        const isAddDisabled = isOutOfStock || hasReachedStock;

                        return (
                          <Box
                            key={`pro1-${item.id}`}
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1.5,
                              p: 1.5,
                              borderRadius: "8px",
                              border: "1px solid",
                              borderColor: "divider",
                              bgcolor: "background.default",
                              opacity: isAddDisabled ? 0.65 : 1,
                              transition: "border-color 150ms ease",
                              "&:hover": isAddDisabled
                                ? undefined
                                : { borderColor: "primary.main" },
                            }}
                          >
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0, flex: 1 }}>
                              <Box
                                sx={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: "6px",
                                  border: "1px solid",
                                  borderColor: "divider",
                                  bgcolor: "background.paper",
                                  backgroundImage: item.imageUrl
                                    ? `url(${urlImage}${item.imageUrl})`
                                    : "none",
                                  backgroundSize: "cover",
                                  backgroundPosition: "center",
                                  flexShrink: 0,
                                }}
                              />
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                                  {item.name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                                  {item.price.toLocaleString("vi-VN")} đ
                                  {item.description ? ` • ${item.description}` : ""}
                                </Typography>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.75 }}>
                                  <AppStatusBadge
                                    status={isOutOfStock ? "error" : "neutral"}
                                    label={`Tồn kho: ${itemStock}`}
                                  />
                                  <AppStatusBadge
                                    status={selectedQuantity > 0 ? "warning" : "default"}
                                    label={`Đã chọn: ${selectedQuantity}`}
                                  />
                                </Box>
                              </Box>
                            </Box>

                            <AppButton
                              type="button"
                              size="small"
                              variantType={isAddDisabled ? "outline" : "primary"}
                              disabled={isAddDisabled}
                              onClick={() => handleAdd(item)}
                              sx={{ minWidth: 38, px: 1.25, py: 0.75, flexShrink: 0 }}
                            >
                              <Plus size={16} />
                            </AppButton>
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </Box>
              </AdminSection>
            </Grid>

            {/* Right column: Selected items in combo */}
            <Grid size={{ xs: 12, lg: 6 }}>
              <AdminSection sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                <AdminSectionBlock sx={{ p: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Sản phẩm đã chọn
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Điều chỉnh số lượng từng món trong combo
                    </Typography>
                  </Box>
                  <AppStatusBadge status="info" label={`${cart.length} món`} />
                </AdminSectionBlock>

                <Box sx={{ flex: 1, maxHeight: 330, overflowY: "auto", p: 2 }}>
                  {cart.length === 0 ? (
                    <AppEmptyState
                      title="Chưa có sản phẩm nào"
                      description="Bấm dấu + ở danh sách bên trái để thêm món vào combo."
                      minHeight={220}
                    />
                  ) : (
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
                      {cart.map((item) => (
                        <Box
                          key={`cart-${type}-${item.productId}`}
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1.5,
                            p: 1.5,
                            borderRadius: "8px",
                            border: "1px solid",
                            borderColor: "divider",
                            bgcolor: "background.default",
                          }}
                        >
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0, flex: 1 }}>
                            <Box
                              sx={{
                                width: 46,
                                height: 46,
                                borderRadius: "6px",
                                border: "1px solid",
                                borderColor: "divider",
                                bgcolor: "background.paper",
                                backgroundImage: item.imageUrl
                                  ? `url(${urlImage}${item.imageUrl})`
                                  : "none",
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                flexShrink: 0,
                              }}
                            />

                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                                {item.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                                {item.description || `${Number(item.price || 0).toLocaleString("vi-VN")} đ`}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                Kho: {item.quantity}/{Number(item.stock || 0)}
                              </Typography>
                            </Box>
                          </Box>

                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
                            <Box
                              sx={{
                                display: "inline-flex",
                                alignItems: "center",
                                border: "1px solid",
                                borderColor: "divider",
                                borderRadius: "6px",
                                bgcolor: "background.paper",
                                overflow: "hidden",
                              }}
                            >
                              <AppIconButton
                                title="Giảm"
                                onClick={() => decrease(item.productId)}
                                sx={{ borderRadius: 0, p: 0.75 }}
                              >
                                <Minus size={14} />
                              </AppIconButton>
                              <Typography
                                variant="body2"
                                className="tabular-nums"
                                sx={{
                                  minWidth: 32,
                                  textAlign: "center",
                                  fontWeight: 700,
                                  borderLeft: "1px solid",
                                  borderRight: "1px solid",
                                  borderColor: "divider",
                                  px: 0.75,
                                  py: 0.4,
                                }}
                              >
                                {item.quantity}
                              </Typography>
                              <AppIconButton
                                title="Tăng"
                                disabled={Number(item.quantity || 0) >= Number(item.stock || 0)}
                                onClick={() => increase(item.productId)}
                                sx={{ borderRadius: 0, p: 0.75 }}
                              >
                                <Plus size={14} />
                              </AppIconButton>
                            </Box>

                            <AppIconButton
                              title="Xóa khỏi combo"
                              color="error"
                              onClick={() => removeItem(item.productId)}
                              sx={{
                                border: "1px solid",
                                borderColor: "divider",
                                bgcolor: "background.paper",
                              }}
                            >
                              <Trash2 size={16} />
                            </AppIconButton>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Box>

                <AdminSectionBlock
                  noBorder
                  sx={{
                    p: 2,
                    borderTop: "1px solid",
                    borderColor: "divider",
                    bgcolor: "background.default",
                  }}
                >
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Tổng giá lẻ cộng dồn
                    </Typography>
                    <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {total.toLocaleString("vi-VN")} đ
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Giá bán combo
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      className="tabular-nums"
                      sx={{ fontWeight: 800, color: "primary.main" }}
                    >
                      {Number(price || 0).toLocaleString("vi-VN")} đ
                    </Typography>
                  </Box>
                </AdminSectionBlock>
              </AdminSection>
            </Grid>
          </Grid>
        </AdminSectionBlock>
      </AdminSection>

      {!hideFooter && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5, pt: 1 }}>
          <AppButton variantType="ghost" onClick={onClose} disabled={isPending}>
            Hủy
          </AppButton>
          <AppButton type="submit" variantType="primary" loading={isPending}>
            {type === "create" ? "Lưu combo mới" : "Cập nhật combo"}
          </AppButton>
        </Box>
      )}
    </Box>
  );
}
