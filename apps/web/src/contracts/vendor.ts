/** Something a firm asks Galeeuz for. See README.md, "Requests to Galeeuz". */
export type VendorRequest = {
  kind: "sales" | "jurisdiction" | "coverage" | "error";
  /** What is asked for, in the person's words or the name of the thing. */
  detail: string;
};
