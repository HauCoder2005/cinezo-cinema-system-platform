import type { IPaginateMeta, IPaginateResponse, IResponse } from "@/types/core/api-types";
import type { ICombo, IComboItem } from "@/types/data/concession/type";

interface IRawComboItem extends Partial<IComboItem> {
  name?: string;
  imageUrl?: string;
  isActive?: boolean | number;
}

interface IRawCombo extends Partial<Omit<ICombo, "isActive" | "itemList">> {
  isActive?: boolean | number;
  itemList?: IRawComboItem[] | null;
}

interface IRawPaginateWrapper {
  message?: string;
  data?:
    | IRawCombo[]
    | {
        data?: IRawCombo[];
        content?: IRawCombo[];
        meta?: IPaginateMeta;
      };
  content?: IRawCombo[];
  meta?: IPaginateMeta;
}

export function normalizeIsActive(
  value: boolean | number | null | undefined,
): boolean {
  if (typeof value === "number") return value === 1;
  return value === true;
}

export function normalizeType(
  value: string | null | undefined,
  itemList?: IRawComboItem[] | null,
): "COMBO" | "SINGLE" {
  const normalizedValue = value?.trim().toUpperCase();

  if (normalizedValue === "COMBO") return "COMBO";
  if (
    normalizedValue === "SINGLE" ||
    normalizedValue === "PRODUCT" ||
    normalizedValue === "PRODUCT_SINGLE"
  ) {
    return "SINGLE";
  }

  return Array.isArray(itemList) ? "COMBO" : "SINGLE";
}

export function normalizeComboItems(
  itemList: IRawComboItem[] | null | undefined,
  productLookup: Map<number, ICombo>,
): IComboItem[] {
  if (!Array.isArray(itemList)) {
    return [];
  }

  return itemList.map((comboItem) => {
    const productId = Number(comboItem?.productId ?? 0);
    const product = productLookup.get(productId);

    return {
      ...comboItem,
      id: Number(comboItem?.id ?? 0),
      comboId: Number(comboItem?.comboId ?? 0),
      productId,
      quantity: Number(comboItem?.quantity ?? 0),
      productName: String(
        comboItem?.productName ??
          comboItem?.name ??
          product?.name ??
          `Sản phẩm #${productId || "?"}`,
      ),
      description: String(comboItem?.description ?? product?.description ?? ""),
      image_url: String(
        comboItem?.image_url ?? comboItem?.imageUrl ?? product?.imageUrl ?? "",
      ),
      stock: Number(comboItem?.stock ?? product?.stock ?? 0),
      is_active:
        typeof comboItem?.is_active === "boolean"
          ? comboItem.is_active
          : normalizeIsActive(comboItem?.isActive ?? product?.isActive),
      price: Number(comboItem?.price ?? product?.price ?? 0),
    } satisfies IComboItem;
  });
}

function extractRawItems(payload?: IRawPaginateWrapper): IRawCombo[] {
  if (!payload) return [];
  if (Array.isArray(payload.data)) return payload.data;
  if (payload.data && Array.isArray(payload.data.data)) return payload.data.data;
  if (payload.data && Array.isArray(payload.data.content)) return payload.data.content;
  if (Array.isArray(payload.content)) return payload.content;
  return [];
}

export function normalizePaginateResponse(
  payload: IPaginateResponse<ICombo> | IResponse<ICombo[]> | undefined,
  params?: { page?: number; size?: number },
): IPaginateResponse<ICombo> {
  const rawPayload = payload as IRawPaginateWrapper | undefined;
  const rawData = extractRawItems(rawPayload);

  const normalizedData = rawData.map((item) => ({
    id: Number(item.id ?? 0),
    name: item.name ?? "",
    description: item.description ?? "",
    imageUrl: item.imageUrl ?? "",
    createdAt: item.createdAt ?? "",
    type: normalizeType(item.type, item.itemList),
    isActive: normalizeIsActive(item.isActive),
    stock: Number(item.stock ?? 0),
    price: Number(item.price ?? 0),
    rawItemList: item.itemList,
  }));

  const productLookup = new Map<number, ICombo>(
    normalizedData
      .filter((item) => item.type === "SINGLE")
      .map((item) => [
        item.id,
        {
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          isActive: item.isActive,
          createdAt: item.createdAt,
          stock: item.stock,
          type: item.type,
          itemList: [],
        },
      ]),
  );

  const data: ICombo[] = normalizedData.map(({ rawItemList, ...item }) => ({
    ...item,
    itemList: normalizeComboItems(rawItemList, productLookup),
  }));

  const nestedMeta =
    rawPayload?.data && !Array.isArray(rawPayload.data)
      ? rawPayload.data.meta
      : undefined;
  const meta: IPaginateMeta = nestedMeta ||
    rawPayload?.meta || {
      page: params?.page ?? 1,
      total: data.length,
      perPage: params?.size ?? data.length,
    };

  return {
    message: rawPayload?.message || "",
    data,
    meta,
  };
}

export function filterConcessionsByType(
  response: IPaginateResponse<ICombo>,
  type: "COMBO" | "SINGLE",
): IPaginateResponse<ICombo> {
  const filteredData = response.data.filter((item) => item.type === type);

  return {
    ...response,
    data: filteredData,
    meta: {
      ...response.meta,
      total: filteredData.length,
      perPage: filteredData.length,
    },
  };
}
