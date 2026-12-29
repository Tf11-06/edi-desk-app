import { ConvertPanel } from "./convert-panel";

export const metadata = { title: "Convert" };

export default function ConvertPage() {
  return <ConvertPanel googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true"} />;
}
