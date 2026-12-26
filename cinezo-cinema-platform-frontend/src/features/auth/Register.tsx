"use client";

import React, { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  IconGift as Gift,
  IconKey as KeyRound,
  IconLoader as Loader2,
  IconLock as Lock,
  IconMail as Mail,
  IconPhone as Phone,
  IconStar as Star,
  IconTicket as Ticket,
  IconUser as User,
} from "@/components/icons/CinezoIcons";
import {
  useRegisterMutation,
  useRegisterOtpMutation,
  IRegisterPayload,
} from "@/types/data/auth";
import { AuthSplitLayout, ClientFormField } from "@/components/common/client";
import { useOtpCountdown } from "@/hooks/useOtpCountdown";
import { notify } from "@/lib/notifications";
import {
  buildLoginRedirectUrl,
  buildRegisterRedirectUrl,
  extractRedirectFromSearchParams,
  peekPendingAuthRedirect,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";
import SocialOAuthButtons from "./SocialOAuthButtons";

export default function RegisterPage() {
  const { otpSent, secondsLeft, isCoolingDown, markSent } =
    useOtpCountdown(120);

  const router = useRouter();
  const searchParams = useSearchParams();

  const storedRedirect = useSyncExternalStore(
    () => () => {},
    peekPendingAuthRedirect,
    () => null,
  );

  const redirectTarget = useMemo(
    () => extractRedirectFromSearchParams(searchParams) || storedRedirect,
    [searchParams, storedRedirect],
  );

  useEffect(() => {
    if (redirectTarget) {
      savePendingAuthRedirect(redirectTarget);
    }
  }, [redirectTarget]);

  const loginHref = buildLoginRedirectUrl(redirectTarget);
  const registerHref = buildRegisterRedirectUrl(redirectTarget);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<IRegisterPayload>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      otp: "",
    },
  });

  const { mutate: registerOtp, isPending: isSendingOtp } = useRegisterOtpMutation();
  const { mutate: registerUser, isPending: isRegistering } = useRegisterMutation();

  const handleOtp = (email: string) => {
    if (!email) {
      notify.error("Vui lòng nhập email trước khi gửi OTP");
      return;
    }
    registerOtp(
      { email },
      {
        onSuccess: () => {
          notify.success("Mã OTP đã được gửi đến email của bạn");
          markSent(120);
        },
        onError: (error: any) => {
          notify.error(error?.message || "Gửi mã OTP thất bại");
        },
      },
    );
  };

  const onSubmit = (data: IRegisterPayload) => {
    if (data.password !== data.confirmPassword) {
      notify.error("Mật khẩu không khớp");
      return;
    }

    registerUser(data, {
      onSuccess: () => {
        notify.success("Đăng ký thành công! Vui lòng đăng nhập.");
        router.push(loginHref);
      },
      onError: (error: any) => {
        notify.error(error?.message || "Đăng ký thất bại");
      },
    });
  };

  return (
    <AuthSplitLayout
      title="Tạo tài khoản Cinezo"
      subtitle="Đăng ký thành viên miễn phí để nhận ưu đãi vé xem phim và bắp nước."
      tabs={{ active: "register", loginHref, registerHref }}
      minHeightClass="lg:min-h-[680px]"
      formColClass="lg:col-span-7 lg:p-12"
      showcaseColClass="lg:col-span-5 lg:p-11"
      showcase={{
        badge: "Đặc quyền thành viên",
        imageSrc: "/auth/banner_login.png",
        imageAlt: "Cinezo Member",
        overlayClassName:
          "bg-gradient-to-t from-[#080D18] via-[#0E1726]/85 to-[#03599D]/45",
        heading: "Gia nhập cộng đồng yêu điện ảnh Cinezo",
        items: [
          {
            icon: <Gift size={19} />,
            iconClassName: "text-[#FF8FA3]",
            text: "Quà tặng sinh nhật và voucher giảm giá thành viên",
          },
          {
            icon: <Star size={19} />,
            iconClassName: "text-[#FFD166]",
            text: "Tích điểm cho mỗi giao dịch vé và combo bắp nước",
          },
          {
            icon: <Ticket size={19} />,
            iconClassName: "text-[#38BDF8]",
            text: "Quản lý lịch sử đặt vé & quét mã QR không cần in vé",
          },
        ],
      }}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ClientFormField
            label="Họ và tên"
            icon={<User size={18} />}
            placeholder="Nguyễn Văn A"
            error={errors.fullName?.message}
            {...register("fullName", { required: "Vui lòng nhập họ tên" })}
          />

          <ClientFormField
            label="Số điện thoại"
            icon={<Phone size={18} />}
            placeholder="0912345678"
            error={errors.phone?.message}
            {...register("phone", { required: "Vui lòng nhập số điện thoại" })}
          />
        </div>

        <ClientFormField
          label="Email nhận mã OTP"
          type="email"
          icon={<Mail size={18} />}
          placeholder="nhapemail@example.com"
          error={errors.email?.message}
          trailingAction={
            <button
              type="button"
              onClick={() => handleOtp(getValues("email"))}
              disabled={isSendingOtp || (otpSent && isCoolingDown)}
              className="h-12 min-h-[48px] w-full shrink-0 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSendingOtp
                ? "Đang gửi..."
                : otpSent && isCoolingDown
                  ? `Gửi lại (${secondsLeft}s)`
                  : "Gửi OTP"}
            </button>
          }
          {...register("email", { required: "Vui lòng nhập email" })}
        />

        <ClientFormField
          label="Mã xác thực OTP"
          icon={<KeyRound size={18} />}
          placeholder="Nhập 6 chữ số OTP từ email"
          error={errors.otp?.message}
          {...register("otp", { required: "Vui lòng nhập mã OTP" })}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ClientFormField
            label="Mật khẩu"
            icon={<Lock size={18} />}
            passwordToggle
            placeholder="Tối thiểu 6 ký tự"
            error={errors.password?.message}
            {...register("password", { required: "Vui lòng nhập mật khẩu" })}
          />

          <ClientFormField
            label="Xác nhận mật khẩu"
            icon={<Lock size={18} />}
            passwordToggle
            toggleShowAriaLabel="Hiện xác nhận mật khẩu"
            toggleHideAriaLabel="Ẩn xác nhận mật khẩu"
            placeholder="Nhập lại mật khẩu"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword", {
              required: "Vui lòng xác nhận mật khẩu",
            })}
          />
        </div>

        <button
          type="submit"
          disabled={isRegistering}
          className="mt-2 flex h-[52px] min-h-[48px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isRegistering && <Loader2 size={18} className="animate-spin" />}
          {isRegistering ? "Đang xử lý..." : "Hoàn tất đăng ký"}
        </button>

        <SocialOAuthButtons
          disabled={isRegistering}
          dividerLabel="Hoặc tiếp tục nhanh bằng"
          redirectTo={redirectTarget}
        />

        <p className="pt-1 text-center text-sm text-[var(--cz-text-muted)]">
          Đã có tài khoản?{" "}
          <Link
            href={loginHref}
            className="font-bold text-[var(--cz-brand-blue)] hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
