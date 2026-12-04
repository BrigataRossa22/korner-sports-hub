import { createFileRoute, redirect } from "@tanstack/react-router";

// Stranica "Statistika" se ne otvara: u izborniku je samo naslov podmenija.
// Ko dođe na ovu adresu, vraća se na početnu.
export const Route = createFileRoute("/statistika")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
