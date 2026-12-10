"use client";

import Link from "next/link";
import { Check, Film, Ticket } from "lucide-react";
import { Box, Button, Card, CardContent, Typography } from "@mui/material";

interface BookingSuccessProps {
  bookingId?: string;
}

export default function BookingSuccess({ bookingId }: BookingSuccessProps) {
  return (
    <Box className="min-h-screen flex items-center justify-center bg-[var(--cz-canvas)] text-[var(--cz-text)] py-12 px-4">
      <Card
        className="max-w-md w-full border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] shadow-[var(--cz-shadow-window)]"
        sx={{ backgroundColor: "var(--cz-window)", backgroundImage: "none", color: "var(--cz-text)" }}
      >
        <CardContent className="p-8 text-center">
          <div className="mb-6">
            <div className="w-24 h-24 bg-[var(--cz-success-soft)] rounded-full flex items-center justify-center mx-auto mb-4">
              <Check size={48} className="text-[var(--cz-success)]" />
            </div>
            <Typography variant="h4" className="font-bold mb-2 text-[var(--cz-text)]">
              Đặt vé thành công!
            </Typography>
            <Typography variant="body1" className="text-[var(--cz-text-muted)] mb-2">
              Mã đặt vé của bạn:
            </Typography>
            <Typography variant="h5" className="font-bold text-[var(--cz-accent)] font-mono mb-4">
              {bookingId || "BK001234"}
            </Typography>
            <Typography variant="body2" className="text-[var(--cz-text-muted)]">
              Mã vé điện tử đã được gửi đến email của bạn.
            </Typography>
          </div>

          <div className="space-y-3 mb-6">
            <Button
              variant="contained"
              fullWidth
              sx={{
                backgroundColor: "var(--cz-accent)",
                "&:hover": { backgroundColor: "var(--cz-accent-hover)" },
              }}
              component={Link}
              href="/my-tickets"
              startIcon={<Ticket size={18} />}
            >
              Xem vé của tôi
            </Button>
            <Button
              variant="outlined"
              fullWidth
              sx={{
                borderColor: "var(--cz-border-strong)",
                color: "var(--cz-text)",
                "&:hover": { borderColor: "var(--cz-brand-blue)", backgroundColor: "var(--cz-elevated)" },
              }}
              component={Link}
              href="/movies"
              startIcon={<Film size={18} />}
            >
              Tiếp tục đặt vé
            </Button>
          </div>

          <Typography variant="caption" className="text-[var(--cz-text-subtle)]">
            Cảm ơn bạn đã sử dụng dịch vụ của chúng tôi!
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
