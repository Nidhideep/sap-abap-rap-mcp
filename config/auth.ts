import { env } from "./env.js";

export type AuthHeaders = Record<string, string>;

export function getBaseHeaders(): AuthHeaders {
  const base: AuthHeaders = {
    "sap-client": env.SAP_CLIENT,
    Accept: "application/json",
  };

  switch (env.AUTH_METHOD) {
    case "token": {
      if (!env.SAP_TOKEN) throw new Error("AUTH_METHOD=token but SAP_TOKEN is not set");
      return { ...base, Authorization: `Bearer ${env.SAP_TOKEN}` };
    }
    case "basic": {
      if (!env.SAP_USERNAME || !env.SAP_PASSWORD) {
        throw new Error("AUTH_METHOD=basic but SAP_USERNAME or SAP_PASSWORD is not set");
      }
      const encoded = Buffer.from(`${env.SAP_USERNAME}:${env.SAP_PASSWORD}`).toString("base64");
      return { ...base, Authorization: `Basic ${encoded}` };
    }
  }
}

export function adtUrl(path: string): string {
  return `${env.SAP_BASE_URL}${path}`;
}
