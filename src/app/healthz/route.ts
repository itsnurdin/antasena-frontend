// Liveness and readiness target for the UI pod (BL-FE-2). Outside the (app) group, so no session
// check and no redirect. The Ingress does not route /healthz to the BFF, probes use the pod IP.
export const dynamic = "force-dynamic";

export function GET() {
	return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
