import { redirect } from "next/navigation";

/** Overview was merged into Home. The route stays so old links keep working. */
export default function OverviewPage() {
	redirect("/home");
}
