import type { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { getSharedHttpClient, normalizeHttpError } from "@/lib/api-client";
import type {
  IHttpError,
  IServerError,
  IServiceConstructorData,
} from "./api-types";

export type {
  IHttpError,
  IPaginateMeta,
  IPaginateResponse,
  IResponse,
  IServerError,
  IServiceConstructorData,
  RetryableAxiosRequestConfig,
} from "./api-types";

export class Api {
  http: AxiosInstance;
  path = "";
  defaultHeaders: Record<string, string> = {};

  constructor(config: IServiceConstructorData) {
    const { path, baseUrl, headers = {} } = config;
    this.path = path;
    this.defaultHeaders = headers;
    this.http = getSharedHttpClient(baseUrl);
  }

  private mergeHeaders(
    headers?: AxiosRequestConfig["headers"],
    extraHeaders?: Record<string, string>,
  ): AxiosRequestConfig["headers"] {
    if (
      Object.keys(this.defaultHeaders).length === 0 &&
      !extraHeaders
    ) {
      return headers;
    }

    return {
      ...this.defaultHeaders,
      ...(headers as Record<string, string> | undefined),
      ...extraHeaders,
    };
  }

  handleError(err: AxiosError<Partial<IServerError>>): Promise<never> {
    const finalError: IHttpError = normalizeHttpError(err);
    return Promise.reject(finalError);
  }

  get<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, headers, ...requestConfig } = config;
    return this.http.get<T>(url, {
      ...requestConfig,
      headers: this.mergeHeaders(headers),
    });
  }

  post<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.post<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers),
    });
  }

  postFormData<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.post<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers, {
        "Content-Type": "multipart/form-data",
      }),
    });
  }

  put<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.put<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers),
    });
  }

  putFormData<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.put<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers, {
        "Content-Type": "multipart/form-data",
      }),
    });
  }

  patch<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.patch<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers),
    });
  }

  delete<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, headers, ...requestConfig } = config;
    return this.http.delete<T>(url, {
      ...requestConfig,
      headers: this.mergeHeaders(headers),
    });
  }

  upload<T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, data, headers, ...requestConfig } = config;
    return this.http.post<T>(url, data, {
      ...requestConfig,
      headers: this.mergeHeaders(headers, {
        "Content-Type": "multipart/form-data",
      }),
    });
  }

  uploadFile<T>(url: string, file: File, otherFields?: Record<string, string | Blob>) {
    const formData = new FormData();
    formData.append("file", file);
    if (otherFields) {
      Object.entries(otherFields).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }
    return this.upload<T>({ url, data: formData });
  }

  async downloadFile(
    url: string,
    fileName: string,
    options?: AxiosRequestConfig,
  ) {
    const { data } = await this.http.get(url, {
      ...options,
      responseType: "blob",
    });

    const objectUrl = URL.createObjectURL(new Blob([data]));
    const link = document.createElement("a");
    link.href = objectUrl;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }
}
