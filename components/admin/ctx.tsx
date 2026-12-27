"use client";
import { createContext, useContext } from "react";

export type R = {
  id: string; name: string; slug: string; owner_id: string; logo_url: string | null; template_id: string; primary_color: string; is_open: boolean;
  menu_language?: string; languages?: string[]; currency?: string; [k: string]: any;
};
export type AdminCtx = { r: R; setR: (r: R) => void; version: number; refresh: () => void; trialDays: number | null; newOrders: number; link: string };
export const Ctx = createContext<AdminCtx>(null as unknown as AdminCtx);
export const useAdmin = () => useContext(Ctx);
