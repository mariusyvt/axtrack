import { apiFetchJson } from "@/api/config/api.config";
import { ApiResponse } from "@/types/api.types";
import { Split } from "@/types/split.types";

export const getSplits = async () => apiFetchJson<ApiResponse<Split[]>>("/splits", { method: "GET" });

export const createSplit = async (payload: { name: string; is_active?: boolean }) =>
    apiFetchJson<ApiResponse<Split>>("/splits", { method: "POST", json: payload });

export const updateSplit = async (id: number, payload: { name?: string; is_active?: true }) =>
    apiFetchJson<ApiResponse<Split>>(`/splits/${id}`, { method: "PATCH", json: payload });

export const deleteSplit = async (id: number) =>
    apiFetchJson<ApiResponse<{ id: number }>>(`/splits/${id}`, { method: "DELETE" });

export const duplicateSplit = async (id: number, name?: string) =>
    apiFetchJson<ApiResponse<Split>>(`/splits/${id}/duplicate`, { method: "POST", json: name ? { name } : {} });
