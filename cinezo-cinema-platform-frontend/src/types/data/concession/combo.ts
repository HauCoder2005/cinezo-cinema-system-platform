import { IHttpError, IPaginateResponse, IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { ObjectsFactory } from "@/types/core/objectFactory";
import { useMutation } from "@tanstack/react-query";
import {
  filterConcessionsByType,
  normalizePaginateResponse,
} from "@/utils/combo-logic";
import type { ICombo } from "./type";

const modelConfig = {
  path: "/public/combo",
  modal: "ConcessionList",
};

export class Combo extends Model {
  static queryKeys = {
    paginate: "COMBOS_PAGINATE_QUERY",
    adminPaginate: "COMBOS_ADMIN_PAGINATE_QUERY",
    findOne: "COMBOS_FIND_ONE_QUERY",
    updateComboActive: "COMBO_UPDATE_ACTIVE_MUTATION",
    updateProductActive: "PRODUCT_UPDATE_ACTIVE_MUTATION",
  };

  static objects = ObjectsFactory.factory<ICombo>(modelConfig, this.queryKeys);

  static fetchAdminConcessions(params?: { page?: number; size?: number }) {
    const urls = ["/combos", "/combo"];

    return (async () => {
      let lastError: unknown = null;

      for (const url of urls) {
        try {
          const response = await this.api.get<
            IPaginateResponse<ICombo> | IResponse<ICombo[]>
          >({
            url,
            params,
          });

          return normalizePaginateResponse(response.data, params);
        } catch (error) {
          lastError = error;
        }
      }

      if (lastError) throw lastError;

      return normalizePaginateResponse(undefined, params);
    })();
  }

  static adminSingleTypePaginateQueryFactory(
    type: "COMBO" | "SINGLE",
    params?: { page?: number; size?: number },
  ) {
    return {
      queryKey: [this.queryKeys.adminPaginate, type, params],
      queryFn: async () => {
        const response = await this.fetchAdminConcessions(params);
        return filterConcessionsByType(response, type);
      },
    };
  }

  static adminComboPaginateQueryFactory(params?: {
    page?: number;
    size?: number;
  }) {
    return this.adminSingleTypePaginateQueryFactory("COMBO", params);
  }

  static adminProductPaginateQueryFactory(params?: {
    page?: number;
    size?: number;
  }) {
    return this.adminSingleTypePaginateQueryFactory("SINGLE", params);
  }

  static adminPaginateQueryFactory(params?: { page?: number; size?: number }) {
    return {
      queryKey: [this.queryKeys.adminPaginate, params],
      queryFn: () => this.fetchAdminConcessions(params),
    };
  }

  static createCombo(payload: FormData) {
    return this.api.post<IResponse<ICombo>>({
      url: "/public/combo/add",
      data: payload,
    });
  }

  static createProduct(payload: FormData) {
    return this.api.post<IResponse<ICombo>>({
      url: "/product/add",
      data: payload,
    });
  }

  static editCombo(id: number, payload: FormData) {
    return this.api.put<IResponse<ICombo>>({
      url: `/public/combo/${id}`,
      data: payload,
    });
  }

  static editProduct(id: number, payload: FormData) {
    return this.api.put<IResponse<ICombo>>({
      url: `/public/product/${id}`,
      data: payload,
    });
  }

  static deleteCombo(id: number) {
    return this.api.delete<IResponse<ICombo>>({
      url: `/public/combo/${id}`,
    });
  }

  static deleteProduct(id: number) {
    return this.api.delete<IResponse<ICombo>>({
      url: `/public/product/${id}`,
    });
  }

  static activateComboAdmin(id: number) {
    return this.api.put<IResponse<unknown>>({
      url: `/combos/${id}/activate`,
    });
  }

  static deactivateComboAdmin(id: number) {
    return this.api.put<IResponse<unknown>>({
      url: `/combos/${id}/deactivate`,
    });
  }

  static activateProductAdmin(id: number) {
    return this.api.put<IResponse<unknown>>({
      url: `/products/${id}/activate`,
    });
  }

  static deactivateProductAdmin(id: number) {
    return this.api.put<IResponse<unknown>>({
      url: `/products/${id}/deactivate`,
    });
  }

  static toggleProductPublic(id: number) {
    return this.api.patch<IResponse<unknown>>({
      url: `/public/product/${id}/toggle-active`,
    });
  }

  static async toggleProductAdmin(id: number) {
    const urls = [
      `/product/${id}/toggle-active`,
      `/products/${id}/toggle-active`,
    ];

    let lastError: unknown = null;

    for (const url of urls) {
      try {
        return await this.api.patch<IResponse<unknown>>({
          url,
        });
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError;
  }

  static updateComboActiveAdmin(id: number, nextIsActive: boolean) {
    return nextIsActive
      ? this.activateComboAdmin(id)
      : this.deactivateComboAdmin(id);
  }

  static updateProductActiveAdmin(id: number, _nextIsActive: boolean) {
    return this.toggleProductAdmin(id);
  }
}

Combo.setup();

export function useCreateComboMutation() {
  return useMutation<IResponse<ICombo>, IHttpError, FormData>({
    mutationFn: (payload: FormData) => {
      return Combo.createCombo(payload).then((r) => r.data);
    },
  });
}

export function useCreateProductMutation() {
  return useMutation<IResponse<ICombo>, IHttpError, FormData>({
    mutationFn: (payload: FormData) => {
      return Combo.createProduct(payload).then((r) => r.data);
    },
  });
}

export function useEditComboMutation() {
  return useMutation<
    IResponse<ICombo>,
    IHttpError,
    { payload: FormData; id: number }
  >({
    mutationFn: ({ id, payload }: { id: number; payload: FormData }) => {
      return Combo.editCombo(id, payload).then((r) => r.data);
    },
  });
}

export function useEditProductMutation() {
  return useMutation<
    IResponse<ICombo>,
    IHttpError,
    { payload: FormData; id: number }
  >({
    mutationFn: ({ id, payload }: { id: number; payload: FormData }) => {
      return Combo.editProduct(id, payload).then((r) => r.data);
    },
  });
}

export function useDeleteComboMutation() {
  return useMutation<IResponse<ICombo>, IHttpError, number>({
    mutationFn: (id: number) => {
      return Combo.deleteCombo(id).then((r) => r.data);
    },
  });
}

export function useDeleteProductMutation() {
  return useMutation<IResponse<ICombo>, IHttpError, number>({
    mutationFn: (id: number) => {
      return Combo.deleteProduct(id).then((r) => r.data);
    },
  });
}

export function useUpdateComboActiveMutation() {
  return useMutation<
    IResponse<unknown>,
    IHttpError,
    { id: number; nextIsActive: boolean }
  >({
    mutationFn: ({
      id,
      nextIsActive,
    }: {
      id: number;
      nextIsActive: boolean;
    }) => {
      return Combo.updateComboActiveAdmin(id, nextIsActive).then((r) => r.data);
    },
  });
}

export function useUpdateProductActiveMutation() {
  return useMutation<
    IResponse<unknown>,
    IHttpError,
    { id: number; nextIsActive: boolean }
  >({
    mutationFn: ({
      id,
      nextIsActive,
    }: {
      id: number;
      nextIsActive: boolean;
    }) => {
      return Combo.updateProductActiveAdmin(id, nextIsActive).then(
        (r) => r.data,
      );
    },
  });
}
