import type { AxiosRequestConfig } from "axios";
import { useMutation } from "@tanstack/react-query";
import type {
  IHttpError,
  IPaginateResponse,
  IResponse,
  IServiceConstructorData,
} from "./api-types";
import { Api } from "./api";

/**
 * Implement common CRUD methods and TanStack Query factories for a model.
 */
export class ObjectsFactory<T> {
  service: Api;
  path = "";
  queryKeys: Record<string, string> = {};
  model?: string;
  headers: Record<string, string> = {};

  static factory<M>(
    data: IServiceConstructorData,
    queryKeys?: Record<string, string>,
  ) {
    return new ObjectsFactory<M>(data, queryKeys);
  }

  constructor(
    { path, baseUrl, model, headers }: IServiceConstructorData,
    queryKeys?: Record<string, string>,
  ) {
    this.service = new Api({ path, baseUrl, headers });
    this.path = path;
    this.queryKeys = queryKeys || {};
    if (model) this.model = model;
    if (headers) this.headers = headers;
  }

  findAll(config: AxiosRequestConfig = {}) {
    const { url = this.path, ...rest } = config;
    return this.service.get<IPaginateResponse<T>>({ ...rest, url });
  }

  paginate<U = T>(config: AxiosRequestConfig = {}) {
    const { url = this.path, ...rest } = config;
    return this.service.get<IPaginateResponse<U>>({ url, ...rest });
  }

  findOnePaginate(id: number | string, config: AxiosRequestConfig = {}) {
    const { url = `${this.path}/${id}`, ...rest } = config;
    return this.service.get<IPaginateResponse<T>>({ url, ...rest });
  }

  findOne(id: number | string, config: AxiosRequestConfig = {}) {
    const { url = `${this.path}/${id}`, ...rest } = config;
    return this.service.get<IResponse<T>>({ url, ...rest }).then((r) => r.data);
  }

  create(data: unknown, config: AxiosRequestConfig = {}) {
    const { url = this.path, ...rest } = config;
    return this.service.post<T>({ url, ...rest, data });
  }

  createFormData(data: unknown, config: AxiosRequestConfig = {}) {
    const { url = this.path, ...rest } = config;
    if (config.method?.toUpperCase() === "PUT") {
      return this.service.putFormData({ url, ...rest, data });
    }
    return this.service.postFormData({ url, ...rest, data });
  }

  update(id: number | string, data: unknown, config: AxiosRequestConfig = {}) {
    const { url = `${this.path}/${id}`, ...rest } = config;
    return this.service.put<IResponse<T>>({ url, ...rest, data });
  }

  delete(id: number | string, config: AxiosRequestConfig = {}) {
    const { url = `${this.path}/${id}`, ...rest } = config;
    return this.service.delete({ url, ...rest });
  }

  paginateQueryFactory(params?: unknown, headers?: Record<string, string>) {
    return {
      queryKey: [this.queryKeys.paginate, this.model, params],
      queryFn: () => {
        return this.paginate({ params, headers }).then((r) => r.data);
      },
    };
  }

  findOneQueryFactory(id: number | string, options = {}) {
    return {
      queryKey: [this.queryKeys.findOne, this.model, id],
      queryFn: () => this.findOne(id).then((r) => r.data),
      ...options,
    };
  }

  getCommonMutations() {
    return {
      useCreateMutation: () => {
        return useMutation<T, IHttpError, Partial<T>>({
          mutationFn: (data) => {
            return this.create(data).then((r) => r.data);
          },
        });
      },

      useCreateFormDataMutation: () => {
        return useMutation<T, IHttpError, Partial<T>>({
          mutationFn: (data) => {
            return this.createFormData(data).then((r) => r.data as T);
          },
        });
      },

      useUpdateMutation: () => {
        return useMutation<
          IResponse<T>,
          IHttpError,
          { id: string | number; data: Partial<T> }
        >({
          mutationFn: ({ id, data }) => {
            return this.update(id, data).then((r) => r.data);
          },
        });
      },

      useDeleteMutation: () => {
        return useMutation<unknown, IHttpError, string | number>({
          mutationFn: (id) => {
            return this.delete(id);
          },
        });
      },
    };
  }
}
