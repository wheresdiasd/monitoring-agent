import { Thread } from "@/components/thread";
import { Toaster } from "sonner";

export default function Page() {
  return (
    <>
      <Toaster position="top-center" />
      <Thread />
    </>
  );
}
