import { createContext } from "react";

// A mounted form is not necessarily authorized to mutate: background session
// validation keeps its state alive but closes this gate. Default to denied.
export const AdminMutationAccess = createContext<() => boolean>(() => false);
