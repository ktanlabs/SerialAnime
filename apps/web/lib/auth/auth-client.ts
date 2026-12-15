import { createAuthClient } from "better-auth/react";
import { passkeyClient } from "@better-auth/passkey/client";
import { emailOTPClient, inferAdditionalFields, usernameClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    usernameClient(),
    passkeyClient(),
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        birthDate: { type: "string", required: true },
        adultContentEnabled: { type: "boolean", required: false },
        onboardingCompleted: { type: "boolean", required: false },
        isPrivate: { type: "boolean", required: false },
        bio: { type: "string", required: false },
        showOnlineStatus: { type: "boolean", required: false },
        autoSkipIntro: { type: "boolean", required: false },
        autoplayNextEpisode: { type: "boolean", required: false },
        wrappedPublic: { type: "boolean", required: false },
      },
    }),
  ],
});
