import { redirect } from "next/navigation";

/** Alert rules used to live in an external database. Officer-approved alerts now arrive in the inbox. */
export default function AlertsRedirect() { redirect("/inbox"); }
