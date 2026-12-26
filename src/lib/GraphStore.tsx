"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyContribution, type Contribution } from "./contribution";
import { GraphApiRepository } from "./GraphApiRepository";
import { emptyGraph, renamePerson } from "./store-core";
import type { GraphData } from "./types";

/** Every write resolves once the server has saved it, and rejects with a message to show. */
export interface GraphStoreValue {
  data: GraphData;
  /** Whether the graph has arrived. Stays false while a failed first load is retried. */
  hydrated: boolean;
  /** Why the last read failed. Reading is retried every few seconds. */
  error: string | null;
  claimedPersonId: string | null;
  retry: () => void;
  contribute: (change: Contribution) => Promise<void>;
  /** Save the signed-in member's own profile. */
  updateProfile: (profile: { name: string }) => Promise<void>;
  /** Permanently delete the signed-in member's profile, then leave for the sign-in screen. */
  deleteProfile: (password: string) => Promise<void>;
  /** Make an invite link for someone who hasn't joined. It replaces any earlier one. */
  createInvite: (personId: string) => Promise<string>;
}

/** Exported so the design preview can supply the same interface from fixtures. */
export const GraphStoreContext = createContext<GraphStoreValue | null>(null);

const REFRESH_MS = 15_000;

export function GraphStoreProvider({ children }: { children: React.ReactNode }) {
  const repository = useMemo(() => new GraphApiRepository(), []);
  const [data, setData] = useState<GraphData>(emptyGraph);
  const dataRef = useRef(data);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedPersonId, setClaimedPersonId] = useState<string | null>(null);

  // A write makes any read that started before it out of date.
  const readVersion = useRef(0);
  const reload = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const [graph, session] = await Promise.all([repository.load(), repository.session()]);
      if (version !== readVersion.current) return;
      setError(null);
      setHydrated(true);
      setClaimedPersonId(session.personId);
      // Most refreshes bring nothing new. Don't redraw everything for those.
      if (JSON.stringify(graph) !== JSON.stringify(dataRef.current)) {
        dataRef.current = graph;
        setData(graph);
      }
    } catch (cause) {
      if (version !== readVersion.current) return;
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [repository]);

  useEffect(() => {
    const first = window.setTimeout(() => void reload(), 0);
    // Keep up with everyone else's changes, but only while someone is looking.
    const refresh = () => { if (!document.hidden) void reload(); };
    const interval = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);

  const me = () => {
    if (!claimedPersonId) throw new Error("Please sign in again.");
    return claimedPersonId;
  };
  const apply = (next: GraphData) => {
    ++readVersion.current;
    dataRef.current = next;
    setData(next);
  };
  /** A refused write usually means the map here is out of date. */
  const orReload = async <T,>(write: Promise<T>) => {
    try {
      return await write;
    } catch (cause) {
      void reload();
      throw cause;
    }
  };

  const value: GraphStoreValue = {
    data,
    hydrated,
    error,
    claimedPersonId,
    retry: () => {
      setError(null);
      void reload();
    },
    contribute: async (change) => {
      const viewer = me();
      await orReload(repository.contribute(change));
      apply(applyContribution(dataRef.current, viewer, change));
    },
    updateProfile: async ({ name }) => {
      const viewer = me();
      await repository.updatePerson(viewer, { name });
      apply(renamePerson(dataRef.current, viewer, name));
    },
    deleteProfile: async (password) => {
      await repository.deletePerson(me(), password);
      window.location.replace("/");
    },
    createInvite: (personId) => orReload(repository.createInvite(personId)),
  };

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}

export function useGraphStore(): GraphStoreValue {
  const context = useContext(GraphStoreContext);
  if (!context) throw new Error("useGraphStore must be used within a GraphStoreProvider");
  return context;
}
