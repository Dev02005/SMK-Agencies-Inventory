"use client";

import { createContext, useContext, type ReactNode } from "react";
import { defaultPartyTypes, partyKindLabel, type PartyType } from "@/lib/party-kinds";

const fallback: PartyType[] = defaultPartyTypes.map((value) => ({ value, label: partyKindLabel(value) }));
const PartyTypesContext = createContext<PartyType[]>(fallback);

/** Hands the saved party types (Settings › Lists) to every screen; the app layout reads them once per page load. */
export function PartyTypesProvider({ types, children }: { types: PartyType[]; children: ReactNode }) {
  return <PartyTypesContext.Provider value={types.length ? types : fallback}>{children}</PartyTypesContext.Provider>;
}

/** The types of party we sell to, in the saved order. */
export const usePartyTypes = () => useContext(PartyTypesContext);
