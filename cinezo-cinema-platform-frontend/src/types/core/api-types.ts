import type { InternalAxiosRequestConfig } from "axios";

/**
 * Matches backend com.cinezo.common.dtos.ErrorResponse
 * (plus optional fields from Spring Boot's default /error payload).
 */
export interface IServerError {
  message?: string;
  code?: string | number;
  statusCode?: number;
  status?: number;
  error?: boolean | string;
  validationErrors?: Record<string, string>;
  errors?: Record<string, string[]> | Record<string, string> | string[][];
}

export interface IHttpError {
  status?: number;
  statusCode?: number;
  code?: string;
  message: string;
  validationErrors?: Record<string, string>;
  errors?: Record<string, string[]> | Record<string, string> | string[][];
  error: boolean;
}

/**
 * Matches backend com.cinezo.common.dtos.Meta and PageResponse.Meta
 */
export interface IPaginateMeta {
  page: number;
  total: number;
  perPage: number;
}

/**
 * Matches backend com.cinezo.common.dtos.PageResponse<T>
 */
export interface IPaginateResponse<T> {
  message: string;
  data: T[];
  meta: IPaginateMeta;
}

/**
 * Matches backend com.cinezo.common.dtos.ApiResponse<T>
 */
export interface IResponse<T, M = IPaginateMeta | Record<string, unknown>> {
  message: string;
  data: T;
  meta?: M;
}

export interface IServiceConstructorData {
  path: string;
  baseUrl?: string;
  model?: string;
  headers?: Record<string, string>;
}

export interface RetryableAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _csrfRetry?: boolean;
}
