"use client";

import dynamic from "next/dynamic";

/** The graph library needs a browser, so the map is never rendered on the server. */
export default dynamic(() => import("./GraphView"), { ssr: false });
