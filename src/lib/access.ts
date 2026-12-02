export const homeFor = (role: string) =>
  ({ conductor: "/conductores", ayudante: "/perfil", contador: "/finanzas" })[
    role
  ] || "/dashboard";
export function canVisit(role: string, path: string) {
  const area = path.split("/")[1];
  return (
    role === "administrador" ||
    area === "perfil" ||
    (role === "conductor" && area === "conductores") ||
    (role === "contador" && ["finanzas", "reports"].includes(area))
  );
}
