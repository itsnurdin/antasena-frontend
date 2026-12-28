import type { Metadata } from "next";
import { CreateStream } from "@/components/streams/create-stream";

export const metadata: Metadata = { title: "Create stream" };

export default function CreateStreamPage() {
	return <CreateStream />;
}
