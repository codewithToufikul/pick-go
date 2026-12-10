"use client";

import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useAuth } from "@/hooks/useAuth";
import type { UserRole } from "@/types/user";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export function GoogleAuthButton({
  role = "customer",
  onSuccess,
  onError,
}: {
  role?: UserRole;
  onSuccess: () => void;
  onError: (message: string) => void;
}) {
  const { loginWithGoogle } = useAuth();

  if (!GOOGLE_CLIENT_ID) {
    return (
      <button
        type="button"
        onClick={() =>
          onError(
            "Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to frontend/.env.local to enable Google Sign-In."
          )
        }
        className="w-full h-12 rounded-[14px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-medium text-[#1C1917] transition-colors"
      >
        or continue with Google
      </button>
    );
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <div className="flex justify-center">
        <GoogleLogin
          onSuccess={async (credentialResponse) => {
            if (!credentialResponse.credential) {
              onError("Google did not return a credential.");
              return;
            }
            try {
              await loginWithGoogle(credentialResponse.credential, role);
              onSuccess();
            } catch (err) {
              onError(
                err instanceof Error
                  ? err.message
                  : "Google Sign-In failed."
              );
            }
          }}
          onError={() => onError("Google Sign-In was cancelled or failed.")}
          shape="pill"
          size="large"
          width="360"
          text="continue_with"
        />
      </div>
    </GoogleOAuthProvider>
  );
}
