"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useRouteQuery } from "@/hooks/useRouteQuery";
import { useNotification } from "@/hooks/useNotification";
import { useStaffTicketSellingAccess } from "@/hooks/useStaffTicketSellingAccess";
import { Cinema } from "@/types/data/cinema";
import { ShowtimePublic } from "@/types/data/showtime-public";
import { Seat } from "@/types/data/seat";
import { Combo, type IComboItem } from "@/types/data/combo";
import {
  type ICreateBookingForAdminForm,
  useCreateBookingForAdminMutation,
} from "@/types/data/booking";
import ShowtimeScheduleBoard, {
  toLocalDateKey,
  type SelectedShowtimeContext,
} from "./sell-tickets/ShowtimeScheduleBoard";
import PosSeatMap from "./sell-tickets/PosSeatMap";
import PosOrderSummary from "./sell-tickets/PosOrderSummary";
import { isSeatAvailable } from "@/components/common/CinemaSeatButton";

export default function AdminSellTickets() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();
  const { canAccessTicketSelling, isLoadingAccess } =
    useStaffTicketSellingAccess();
  const { searchQuery, updateQuery } = useRouteQuery();
  const n = useNotification();

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const dateFromUrl = searchQuery.get("date");
  const selectedDate = useMemo(() => {
    if (!dateFromUrl) return todayKey;
    const normalized = dateFromUrl.includes("T")
      ? dateFromUrl.slice(0, 10)
      : dateFromUrl;
    return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : todayKey;
  }, [dateFromUrl, todayKey]);

  const [selectedCinemaId, setSelectedCinemaId] = useState<number | null>(null);
  const [selectedContext, setSelectedContext] =
    useState<SelectedShowtimeContext | null>(null);
  const [rawSelectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [selectedComboQtys, setSelectedComboQtys] = useState<
    Record<number, number>
  >({});
  const [selectedProductQtys, setSelectedProductQtys] = useState<
    Record<number, number>
  >({});
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    "CASH" | "MOMO"
  >("CASH");

  const { mutate: createBookingForAdmin, isPending: isSubmitting } =
    useCreateBookingForAdminMutation();

  // Load cinemas so Admin gets auto-selected first cinema & Staff sees their cinema name
  const { data: cinemasResponse } = useQuery({
    ...Cinema.getCinemaPublic({ page: 1, perPage: 50 }),
    enabled: canAccessTicketSelling,
  });

  const cinemas = useMemo(
    () => cinemasResponse?.data ?? [],
    [cinemasResponse?.data],
  );

  const effectiveCinemaId = useMemo(() => {
    if (!isAdmin) {
      return user?.cinemaId != null ? Number(user.cinemaId) : null;
    }
    return selectedCinemaId ?? cinemas[0]?.id ?? null;
  }, [cinemas, isAdmin, selectedCinemaId, user?.cinemaId]);

  const userCinemaName = user?.cinemaName;
  const lockedCinemaName = useMemo(() => {
    if (userCinemaName) return userCinemaName;
    if (effectiveCinemaId == null) return undefined;
    return cinemas.find((c) => c.id === effectiveCinemaId)?.name;
  }, [cinemas, effectiveCinemaId, userCinemaName]);

  // Load ALL movies & showtimes playing at the cinema on the selected date (defaults to TODAY)
  const { data: movieGroups = [], isLoading: isLoadingShowtimes } = useQuery({
    ...ShowtimePublic.getByCinemaAndDate(
      effectiveCinemaId ?? 0,
      selectedDate,
    ),
    enabled: canAccessTicketSelling && effectiveCinemaId != null && effectiveCinemaId > 0,
  });

  const showtimeIdNum = selectedContext?.showtime.id ?? 0;
  const hasValidShowtimeId = showtimeIdNum > 0;

  const { data: dataSeatMap, isLoading: isLoadingSeatMap } = useQuery({
    ...Seat.getSeatMap(showtimeIdNum),
    enabled: hasValidShowtimeId,
    refetchOnMount: "always",
    staleTime: 0,
  });

  const { data: combosData } = useQuery({
    ...Combo.getCombos({ page: 1, perPage: 50 }),
    enabled: canAccessTicketSelling,
  });

  const dataCombo = useMemo((): IComboItem[] => {
    const raw = combosData?.data?.data ?? [];
    return Array.isArray(raw)
      ? raw.filter((item: IComboItem) => item.type === "COMBO")
      : [];
  }, [combosData?.data?.data]);

  const dataProducts = useMemo((): IComboItem[] => {
    const raw = combosData?.data?.data ?? [];
    return Array.isArray(raw)
      ? raw.filter((item: IComboItem) => item.type === "SINGLE")
      : [];
  }, [combosData?.data?.data]);

  const resetShowtimeAndSeats = useCallback(() => {
    setSelectedContext(null);
    setSelectedSeats([]);
  }, []);

  const handleSelectShowtime = useCallback(
    (context: SelectedShowtimeContext) => {
      setSelectedContext(context);
      setSelectedSeats([]);
    },
    [],
  );

  const handleCinemaChange = useCallback(
    (cinemaId: number) => {
      setSelectedCinemaId(cinemaId);
      resetShowtimeAndSeats();
    },
    [resetShowtimeAndSeats],
  );

  const handleDateChange = useCallback(
    (dateKey: string) => {
      updateQuery({ date: dateKey === todayKey ? undefined : dateKey });
      resetShowtimeAndSeats();
    },
    [resetShowtimeAndSeats, todayKey, updateQuery],
  );

  const { seatPriceMap, seatCodeToIdMap, availableSeatCodes } = useMemo(() => {
    const priceMap: Record<string, number> = {};
    const idMap: Record<string, number> = {};
    const availableSet = new Set<string>();

    dataSeatMap?.seatMap?.forEach((row) => {
      row.seats?.forEach((seat) => {
        const code = seat.code || `${row.rowLabel}${seat.number}`;
        priceMap[code] = seat.price ?? 0;
        idMap[code] = seat.id;
        if (isSeatAvailable(seat)) {
          availableSet.add(code);
        }
      });
    });

    return {
      seatPriceMap: priceMap,
      seatCodeToIdMap: idMap,
      availableSeatCodes: availableSet,
    };
  }, [dataSeatMap]);

  // Tự động loại bỏ ghế nếu sơ đồ ghế cập nhật trạng thái đã bán / đang giữ
  const hasSeatMap = Boolean(dataSeatMap?.seatMap);
  const selectedSeats = useMemo(() => {
    if (!hasSeatMap) return rawSelectedSeats;
    return rawSelectedSeats.filter((code) => availableSeatCodes.has(code));
  }, [availableSeatCodes, hasSeatMap, rawSelectedSeats]);

  const toggleSeat = useCallback(
    (seatId: string) => {
      if (!availableSeatCodes.has(seatId)) return;
      setSelectedSeats((prev) => {
        const validPrev = prev.filter((code) => availableSeatCodes.has(code));
        return validPrev.includes(seatId)
          ? validPrev.filter((s) => s !== seatId)
          : [...validPrev, seatId];
      });
    },
    [availableSeatCodes],
  );

  const clearSeats = useCallback(() => {
    setSelectedSeats([]);
  }, []);

  const updateComboQty = useCallback((comboId: number, delta: number) => {
    setSelectedComboQtys((prev) => {
      const next = (prev[comboId] ?? 0) + delta;
      if (next <= 0) {
        const nextState = { ...prev };
        delete nextState[comboId];
        return nextState;
      }
      return { ...prev, [comboId]: next };
    });
  }, []);

  const updateProductQty = useCallback((productId: number, delta: number) => {
    setSelectedProductQtys((prev) => {
      const next = (prev[productId] ?? 0) + delta;
      if (next <= 0) {
        const nextState = { ...prev };
        delete nextState[productId];
        return nextState;
      }
      return { ...prev, [productId]: next };
    });
  }, []);

  const seatsSubtotal = useMemo(
    () => selectedSeats.reduce((sum, code) => sum + (seatPriceMap[code] ?? 0), 0),
    [selectedSeats, seatPriceMap],
  );

  const combosSubtotal = useMemo(
    () =>
      dataCombo.reduce(
        (sum, c) => sum + c.price * (selectedComboQtys[c.id] ?? 0),
        0,
      ),
    [dataCombo, selectedComboQtys],
  );

  const productsSubtotal = useMemo(
    () =>
      dataProducts.reduce(
        (sum, p) => sum + p.price * (selectedProductQtys[p.id] ?? 0),
        0,
      ),
    [dataProducts, selectedProductQtys],
  );

  const concessionsSubtotal = combosSubtotal + productsSubtotal;
  const totalSubtotal = seatsSubtotal + concessionsSubtotal;

  const seatIdsForPayload = useMemo(
    () =>
      selectedSeats
        .filter((code) => availableSeatCodes.has(code))
        .map((code) => seatCodeToIdMap[code])
        .filter((id): id is number => id != null && id > 0),
    [availableSeatCodes, selectedSeats, seatCodeToIdMap],
  );

  const combosForPayload = useMemo(
    (): ICreateBookingForAdminForm["combos"] =>
      dataCombo
        .filter((combo) => (selectedComboQtys[combo.id] ?? 0) > 0)
        .map((combo) => ({
          comboId: combo.id,
          quantity: selectedComboQtys[combo.id] ?? 0,
        })),
    [dataCombo, selectedComboQtys],
  );

  const productsForPayload = useMemo(
    (): NonNullable<ICreateBookingForAdminForm["products"]> =>
      dataProducts
        .filter((product) => (selectedProductQtys[product.id] ?? 0) > 0)
        .map((product) => ({
          productId: product.id,
          quantity: selectedProductQtys[product.id] ?? 0,
        })),
    [dataProducts, selectedProductQtys],
  );

  const onSubmit = useCallback(() => {
    if (!selectedContext) {
      n.error("Vui lòng chọn suất chiếu");
      return;
    }
    if (seatIdsForPayload.length === 0) {
      n.error("Vui lòng chọn ít nhất một ghế");
      return;
    }

    const payload: ICreateBookingForAdminForm = {
      showtimeId: Number(selectedContext.showtime.id),
      seatIds: seatIdsForPayload,
      combos: combosForPayload,
      products: productsForPayload,
      voucherCode: "",
      paymentMethod: selectedPaymentMethod,
      staffId: Number(user?.id),
    };

    createBookingForAdmin(payload, {
      onSuccess: (data) => {
        queryClient.invalidateQueries({
          queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
        });
        if (selectedPaymentMethod === "CASH") {
          n.success("Đặt vé thành công");
          resetShowtimeAndSeats();
          setSelectedComboQtys({});
          setSelectedProductQtys({});
          if (data.data?.bookingCode) {
            router.push(`/admin/tickets/${data.data.bookingCode}`);
          }
          return;
        }

        if (data.data?.paymentUrl) {
          window.location.href = data.data.paymentUrl;
          return;
        }

        n.success("Đặt vé thành công");
        resetShowtimeAndSeats();
        setSelectedComboQtys({});
        setSelectedProductQtys({});
      },
      onError: (error) => {
        queryClient.invalidateQueries({
          queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
        });
        n.error(error.message || "Không thể tạo đơn vé.");
      },
    });
  }, [
    combosForPayload,
    createBookingForAdmin,
    n,
    productsForPayload,
    queryClient,
    resetShowtimeAndSeats,
    router,
    seatIdsForPayload,
    selectedContext,
    selectedPaymentMethod,
    showtimeIdNum,
    user?.id,
  ]);

  if (isLoadingAccess) {
    return (
      <Paper
        elevation={0}
        sx={{
          p: 3,
          borderRadius: "6px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Đang kiểm tra quyền truy cập chức năng bán vé...
        </Typography>
      </Paper>
    );
  }

  if (!canAccessTicketSelling) {
    return (
      <Paper
        elevation={0}
        sx={{
          p: 3,
          borderRadius: "6px",
          border: "1px solid",
          borderColor: "warning.main",
          bgcolor: "background.paper",
        }}
      >
        <Typography
          variant="body2"
          color="warning.main"
          sx={{ fontWeight: 700 }}
        >
          Chỉ nhân viên `TICKET_SELLER` đang trong ca làm hiện tại mới được mở
          màn hình bán vé.
        </Typography>
      </Paper>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
        color: "text.primary",
        minHeight: "calc(100vh - 96px)",
      }}
    >
      {/* 1. Compact POS Selection Bar (auto defaults to TODAY + cinema + live movies) */}
      <ShowtimeScheduleBoard
        isAdmin={isAdmin}
        cinemas={cinemas}
        selectedCinemaId={effectiveCinemaId}
        lockedCinemaName={lockedCinemaName}
        onCinemaChange={handleCinemaChange}
        selectedDate={selectedDate}
        todayKey={todayKey}
        onDateChange={handleDateChange}
        movieGroups={movieGroups}
        isLoading={isLoadingShowtimes}
        selectedContext={selectedContext}
        onSelectShowtime={handleSelectShowtime}
      />

      {/* 2. Seat Map & Order Summary */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <PosSeatMap
            selectedContext={selectedContext}
            seatMapData={dataSeatMap}
            isLoading={isLoadingSeatMap}
            selectedSeats={selectedSeats}
            onToggleSeat={toggleSeat}
            onClearSeats={clearSeats}
          />
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <PosOrderSummary
            selectedContext={selectedContext}
            selectedDate={selectedDate}
            selectedSeats={selectedSeats}
            seatsSubtotal={seatsSubtotal}
            combos={dataCombo}
            products={dataProducts}
            selectedComboQtys={selectedComboQtys}
            selectedProductQtys={selectedProductQtys}
            onUpdateComboQty={updateComboQty}
            onUpdateProductQty={updateProductQty}
            concessionsSubtotal={concessionsSubtotal}
            totalSubtotal={totalSubtotal}
            paymentMethod={selectedPaymentMethod}
            onPaymentMethodChange={setSelectedPaymentMethod}
            onSubmit={onSubmit}
            isSubmitting={isSubmitting}
          />
        </Grid>
      </Grid>
    </Box>
  );
}
