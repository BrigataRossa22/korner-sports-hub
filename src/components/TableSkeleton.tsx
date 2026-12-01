import { Loader } from "@/components/Loader";

/** Mjesto učitavanja tabela i popisa: Korner znak u krugu (rows i cols se više ne koriste, ostali su da se ništa drugo ne mora mijenjati). */
export function TableSkeleton(_props: { rows?: number; cols?: number }) {
  return <Loader />;
}
