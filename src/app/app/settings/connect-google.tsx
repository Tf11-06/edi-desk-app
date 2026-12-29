"use client";

import { Button } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function ConnectGoogle() {
  return (
    <Button variant="primary" onClick={() => authClient.linkSocial({ provider: "google", callbackURL: "/app/settings" })}>
      Connect Google
    </Button>
  );
}
