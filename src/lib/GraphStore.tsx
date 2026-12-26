"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { GraphData, PersonAttributes } from "./types";
import { emptyGraph, renamePerson, setAttributes as applyAttributes } from "./store-core";
import { applyContribution, type Contribution } from "./contribution";
import { GraphApiRepository } from "./GraphApiRepository";

export interface GraphStoreValue {
  data: GraphData;
  /** Whether the graph has arrived. Stays false while a failed first load is retried. */
  hydrated: boolean;
  loading: boolean;
  error: string | null;
  claimedPersonId: string | null;
  contribute: (change: Contribution) => Promise<void>;
  /** Save the signed-in member's own profile. Rejects, changing nothing, if the server refuses it. */
  updateProfile: (profile: PersonAttributes & { name: string }) => Promise<void>;
  /**
   * Permanently delete the signed-in member's profile. Resolves to an error
   * message, or null on success (the page then leaves for the sign-in screen).
   */
  deleteProfile: (password: string) => Promise<string | null>;
  reload: () => Promise<void>;
}

/** Exported so the design preview can supply the same interface from fixtures. */
export const GraphStoreContext = createContext<GraphStoreValue | null>(null);

export function GraphStoreProvider({ children }: { children: React.ReactNode }) {
  const repository = useMemo(() => new GraphApiRepository(), []);
  const [data, setData] = useState<GraphData>(emptyGraph);
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedPersonId, setClaimedPersonId] = useState<string | null>(null);

  const readVersion = useRef(0);
  const reload = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const [graph, session] = await Promise.all([
        repository.load(),
        fetch("/api/auth/session", { cache: "no-store" }).then(r => r.json() as Promise<{ personId: string | null }>),
      ]);
      if (version !== readVersion.current) return;
      setError(null);
      setHydrated(true);
      setClaimedPersonId(session.personId);
      // The endpoint returns a JSON projection. Skip a render of every open
      // surface when polling delivers the same projection again.
      if (JSON.stringify(graph) !== JSON.stringify(dataRef.current)) {
        dataRef.current = graph;
        setData(graph);
      }
    } catch (cause) {
      if (version !== readVersion.current) return;
      setError(cause instanceof Error ? cause.message : "Unable to load Circle.");
    } finally {
      setLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void reload();
    }, 0);
    const interval = window.setInterval(() => { void reload(); }, 15_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [reload, repository]);

  const value: GraphStoreValue = {
    data,
    hydrated,
    loading,
    error,
    claimedPersonId,
    reload,
    contribute: async (change) => {
      if (!claimedPersonId) throw new Error("Sign in to change a connection.");
      try {
        await repository.contribute(change);
      } catch (cause) {
        void reload();
        throw cause;
      }
      ++readVersion.current;
      const next = applyContribution(dataRef.current, claimedPersonId, change);
      dataRef.current = next;
      setData(next);
    },
    updateProfile: async ({ name, ...attributes }) => {
      if (!claimedPersonId) throw new Error("Sign in to edit your profile.");
      await repository.updatePerson(claimedPersonId, { name, ...attributes });
      ++readVersion.current;
      const next = applyAttributes(renamePerson(dataRef.current, claimedPersonId, name), claimedPersonId, attributes);
      dataRef.current = next;
      setData(next);
    },
    deleteProfile: useCallback(
      async (password) => {
        if (!claimedPersonId) return "Please sign in again.";
        try {
          await repository.deletePerson(claimedPersonId, password);
        } catch (cause) {
          return cause instanceof Error ? cause.message : "Could not delete your profile.";
        }
        window.location.replace("/");
        return null;
      },
      [claimedPersonId, repository],
    ),
  };

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}

export function useGraphStore(): GraphStoreValue {
  const context = useContext(GraphStoreContext);
  if (!context) throw new Error("useGraphStore must be used within a GraphStoreProvider");
  return context;
}
