/**
 * Requests to the vendor: sales, a new jurisdiction, coverage, an error. A
 * person confirms before one leaves; locally it is only recorded.
 */
import { RepositoryError, type Repository } from "../../contracts";
import type { VendorRequest } from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { repository } from "../overview/repository";

export type VendorPort = {
  /** `recorded` when it stayed on this device. */
  send(request: VendorRequest): Promise<"sent" | "recorded">;
};

export function localVendor(store: Repository): VendorPort {
  return {
    async send(request) {
      if (!request.detail.trim())
        throw new RepositoryError("invalid", "Escribe qué necesitas.");
      const kept = JSON.parse(
        (await store.preferences()).vendorRequests || "[]",
      );
      await store.batch([
        {
          op: "prefs",
          values: { vendorRequests: JSON.stringify([...kept, request]) },
        },
      ]);
      return "recorded";
    },
  };
}

export function httpVendor(
  baseUrl: string,
  request?: typeof fetch,
): VendorPort {
  const { send } = httpClient(baseUrl, request);
  return {
    async send(body) {
      await send("POST", "vendor-requests", body);
      return "sent";
    },
  };
}

export const vendorPort = apiBase
  ? httpVendor(apiBase)
  : localVendor(repository);
