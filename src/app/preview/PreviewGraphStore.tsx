"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { applyContribution } from "@/lib/contribution";
import { GraphStoreContext, type GraphStoreValue } from "@/lib/GraphStore";
import { renamePerson } from "@/lib/store-core";
import type { GraphData } from "@/lib/types";
import { ME, NEW_MEMBER_NETWORK, SMALL_NETWORK } from "./fixtures";
import { LARGE_NETWORK } from "./large-network";

const NETWORKS = { small: SMALL_NETWORK, large: LARGE_NETWORK, new: NEW_MEMBER_NETWORK };
export type PreviewNetwork = keyof typeof NETWORKS;

/**
 * The GraphStore interface backed by local state and the same pure functions
 * the real store applies after saving. Nothing leaves the browser.
 */
export function PreviewGraphStoreProvider({ network, children }: { network: PreviewNetwork; children: React.ReactNode }) {
  const [data, setData] = useState<GraphData>(NETWORKS[network]);
  // Like the real one, the graph only ever arrives in the browser.
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);

  const value = useMemo<GraphStoreValue>(() => ({
    data,
    hydrated,
    error: null,
    claimedPersonId: ME,
    retry: () => {},
    contribute: async (change) => setData((current) => applyContribution(current, ME, change)),
    updateProfile: async ({ name }) => setData((current) => renamePerson(current, ME, name)),
    deleteProfile: async () => { throw new Error("Deleting is turned off in the design preview."); },
    createInvite: async () => `${window.location.origin}/claim/preview`,
  }), [data, hydrated]);

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}
