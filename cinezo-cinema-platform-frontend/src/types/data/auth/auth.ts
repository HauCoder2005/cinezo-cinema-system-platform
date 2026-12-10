import { appConfig } from "@/config";
import { IHttpError, IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { useMutation, useQuery } from "@tanstack/react-query";
import type {
  ICurrentUserPosition,
  ILoginPayload,
  IOAuthProvidersMap,
  IRegisterPayload,
  OAuthProvider,
} from "./type";

export const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Bạn đã hủy đăng nhập bằng tài khoản mạng xã hội.",
  account_exists:
    "Email này đã có tài khoản Cinezo. Vui lòng đăng nhập bằng email và mật khẩu.",
  invalid_account:
    "Tài khoản không hợp lệ hoặc đang bị vô hiệu hóa. Vui lòng liên hệ hỗ trợ.",
  provider_error:
    "Không thể xác thực với nhà cung cấp đăng nhập. Vui lòng thử lại sau.",
};

export function getOAuthErrorMessage(reason?: string | null): string {
  if (!reason) return "";
  return (
    OAUTH_ERROR_MESSAGES[reason] ||
    "Đăng nhập mạng xã hội thất bại. Vui lòng thử lại."
  );
}

export class Auth extends Model {
    static queryKeys = {
      currentPosition: "AUTH_CURRENT_POSITION_QUERY",
      oauthProviders: "AUTH_OAUTH_PROVIDERS_QUERY",
    };

    static getOAuthBaseUrl() {
      return `${appConfig.apiEndpoint.replace(/\/+$/, "")}/auth/oauth2`;
    }

    static getOAuthStartUrl(provider: OAuthProvider) {
      return `${this.getOAuthBaseUrl()}/${provider}/start`;
    }

    static getOAuthCallbackUrl(provider: OAuthProvider) {
      return `${this.getOAuthBaseUrl()}/${provider}/callback`;
    }

    static getOAuthProviders() {
      return this.api.get<IOAuthProvidersMap | IResponse<IOAuthProvidersMap>>({
        url: "/auth/oauth2/providers",
      });
    }

    static getOAuthProvidersQuery() {
      return {
        queryKey: [this.queryKeys.oauthProviders],
        queryFn: async (): Promise<IOAuthProvidersMap> => {
          const response = await this.getOAuthProviders();
          const payload = response.data as any;
          const map = payload?.data ?? payload;
          return {
            google: Boolean(map?.google),
            facebook: Boolean(map?.facebook),
          };
        },
      };
    }

    static login(payload: ILoginPayload) {
      return this.api.post<IResponse<any>>({
        url: "/auth/login",
        data: payload,
      });
    }

    static logout() {
      return this.api.post({
        url: "/auth/logout",
      });
    }

    static getMe() {
      return this.api.get<IResponse<any>>({
        url: "/users/me",
      });
    }

    static getPosition() {
      return this.api.get<IResponse<ICurrentUserPosition>>({
        url: "/users/position",
      });
    }

    static getPositionQuery() {
      return {
        queryKey: [this.queryKeys.currentPosition],
        queryFn: () => this.getPosition().then((r) => r.data),
      };
    }

    static sendOtp({ email }: { email: string }) {
      return this.api.post({
        url: "/auth/register/send-otp",
        data: { email },
      });
    }

    static registerOtp({ email }: { email: string }) {
      return this.api.post<IResponse<any>>({
        url: "/auth/register/send-otp",
        data: { email },
      });
    }

    static register({ payload }: { payload: IRegisterPayload }) {
      return this.api.post<IResponse<any>>({
        url: "/auth/register/client",
        data: payload,
      });
    }

    static registerClient(payload: Partial<IRegisterPayload>) {
      return this.api.post<IResponse<any>>({
        url: "/auth/register/client",
        data: payload,
      });
    }

    static forgotSendOtp(data: { email: string }) {
      return this.api.post<IResponse<string>>({
        url: "/auth/forgot/send-otp",
        data,
      });
    }

    static forgotVerifyOtp(data: { email: string; otp: string }) {
      return this.api.post<IResponse<string>>({
        url: "/auth/forgot/verify-otp",
        data,
      });
    }

    static forgotResetPassword(data: { email: string; otp: string; newPassword: string }) {
      return this.api.post<IResponse<string>>({
        url: "/auth/forgot/reset-password",
        data,
      });
    }

    static changePassword(data: { oldPassword?: string; newPassword?: string; currentPassword?: string }) {
      return this.api.post<IResponse<string>>({
        url: "/auth/password/change",
        data,
      });
    }
  }

  Auth.setup();

  export function useLoginMutation() {
    return useMutation<
      IResponse<//ILoginResponse
      any>,
      IHttpError,
      ILoginPayload
    >({
      mutationFn: (payload) => {
        return Auth.login(payload).then((r) => r.data);
      },
    });
  }

  export function useLogoutMutation() {
    return useMutation<any, IHttpError, void>({
      mutationFn: () => Auth.logout().then((r) => r.data),
    });
  }
  export function useRegisterOtpMutation() {
    return useMutation<
      IResponse<any>,
      IHttpError,
      {email: string}
    >({
      mutationFn: (payload) => {
        return Auth.registerOtp(payload).then((r) => r.data);
      },
    });
  }
  export function useRegisterMutation() {
    return useMutation<
      IResponse<any>,
      IHttpError,
      IRegisterPayload
    >({
      mutationFn: (payload) => {
        return Auth.register({payload}).then((r) => r.data);
      },
    });
  }

  export function useCurrentUserPositionQuery(enabled = true) {
    return useQuery<IResponse<ICurrentUserPosition>, IHttpError>({
      ...Auth.getPositionQuery(),
      enabled,
    });
  }

  export function useOAuthProvidersQuery(enabled = true) {
    return useQuery<IOAuthProvidersMap, IHttpError>({
      ...Auth.getOAuthProvidersQuery(),
      enabled,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 15,
      refetchOnWindowFocus: false,
      retry: 1,
    });
  }
