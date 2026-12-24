/**
 * Safe multipart FormData serializer for Spring @ModelAttribute DTOs.
 *
 * Prevents serializing empty FileList instances or null/undefined file fields
 * as `"{}"` strings (which trigger Spring MultipartFile BindException 400).
 */
export interface BuildFormDataOptions {
  /** Keys treated as file fields (accepts File, FileList, or null/undefined). */
  fileFields?: readonly string[];
  /** Keys to skip completely (e.g. preview URLs or derived UI fields). */
  omitFields?: readonly string[];
  /** Optional key rename map (e.g. { imageFile: "imageUrl" }). */
  renameFields?: Record<string, string>;
}

function isFileListLike(value: unknown): value is FileList {
  return (
    typeof FileList !== "undefined" &&
    value instanceof FileList
  );
}

function isFileLike(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

function isBlobLike(value: unknown): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob;
}

export function buildMultipartFormData(
  data: Record<string, unknown>,
  options: BuildFormDataOptions = {},
): FormData {
  const {
    fileFields = [],
    omitFields = [],
    renameFields = {},
  } = options;

  const fileFieldSet = new Set(fileFields);
  const omitFieldSet = new Set(omitFields);
  const formData = new FormData();

  for (const [rawKey, value] of Object.entries(data)) {
    if (omitFieldSet.has(rawKey) || value === undefined || value === null) {
      continue;
    }

    const targetKey = renameFields[rawKey] ?? rawKey;

    if (fileFieldSet.has(rawKey) || isFileListLike(value) || isFileLike(value)) {
      if (isFileLike(value)) {
        formData.append(targetKey, value);
      } else if (isFileListLike(value)) {
        if (value.length > 0 && value[0]) {
          formData.append(targetKey, value[0]);
        }
      }
      continue;
    }

    if (isBlobLike(value)) {
      formData.append(targetKey, value);
      continue;
    }

    if (typeof value === "object") {
      formData.append(targetKey, JSON.stringify(value));
      continue;
    }

    formData.append(targetKey, String(value));
  }

  return formData;
}
