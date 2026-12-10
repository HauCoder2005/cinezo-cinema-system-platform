import { appConfig } from "@/config";
import type { IServiceConstructorData } from "./api-types";
import { Api } from "./api";

/**
 * Core model, every model extending this class initializes an Api service instance.
 */
export class Model {
  static api: Api;
  static path: string;

  static setup(
    modelConfig: IServiceConstructorData = {
      path: "",
    },
  ) {
    const { path, baseUrl, headers } = modelConfig;

    this.api = new Api({
      path,
      baseUrl: baseUrl || appConfig.apiEndpoint,
      headers,
    });
    this.path = path;
  }
}
