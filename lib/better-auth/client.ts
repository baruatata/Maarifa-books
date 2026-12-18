"use client";

import { createAuthClient } from "better-auth/react";
import { phoneNumberClient, jwtClient, anonymousClient } from "better-auth/client/plugins";

export const betterAuthClient = createAuthClient({
  basePath: "/api/better-auth",
  plugins: [phoneNumberClient(), jwtClient(), anonymousClient()],
});
