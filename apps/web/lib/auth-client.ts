import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, usernameClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    usernameClient(),
    inferAdditionalFields({
      user: {
        birthDate: { type: "string", required: true },
        adultContentEnabled: { type: "boolean", required: false },
      },
    }),
  ],
});
