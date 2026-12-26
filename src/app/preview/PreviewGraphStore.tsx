"use client";

import { useCallback, useMemo, useState } from "react";
import { GraphStoreContext, type GraphStoreValue } from "@/lib/GraphStore";
import { renamePerson, setAttributes } from "@/lib/store-core";
import { applyContribution } from "@/lib/contribution";
import type { GraphData } from "@/lib/types";
import { ME, NEW_MEMBER_NETWORK, SMALL_NETWORK } from "./fixtures";
import { LARGE_NETWORK } from "./large-network";

const NETWORKS = { small: SMALL_NETWORK, large: LARGE_NETWORK, new: NEW_MEMBER_NETWORK };
export type PreviewNetwork = keyof typeof NETWORKS;

/**
 * The GraphStore interface backed by local state and the same pure functions
 * the real store applies optimistically. Nothing leaves the browser.
 */
export function PreviewGraphStoreProvider({ network, children }: { network: PreviewNetwork; children: React.ReactNode }) {
  const [data, setData] = useState<GraphData>(NETWORKS[network]);
  const apply = useCallback((change: (current: GraphData) => GraphData) => setData(change), []);

  const value = useMemo<GraphStoreValue>(
    () => ({
      data,
      hydrated: true,
      loading: false,
      error: null,
      claimedPersonId: ME,
      reload: async () => {},
      contribute: async change => apply(current => applyContribution(current, ME, change)),
      updateProfile: async ({ name, ...attributes }) =>
        apply((current) => setAttributes(renamePerson(current, ME, name), ME, attributes)),
      deleteProfile: async () => "Deleting is turned off in the design preview.",
    }),
    [apply, data],
  );

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}
