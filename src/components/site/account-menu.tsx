import { authErrorText } from "@/lib/auth-errors";
import { lazy, Suspense, useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocale } from "./locale";

const SignedInMenu = lazy(() =>
  import("./signed-in-menu").then((m) => ({ default: m.SignedInMenu })),
);

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 1) || "?").toUpperCase();
}

export function AccountAvatar({
  name,
  avatarUrl,
  size = 28,
}: {
  name: string;
  avatarUrl: string | null;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  if (avatarUrl && !broken) {
    return (
      <img
        className="account-avatar-img"
        src={avatarUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <span className="account-avatar-fallback" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function AccountMenu() {
  const { locale, t } = useLocale();
  const auth = useAuth();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!auth.userId) {
    const signInLabel = {
      zh: "登录",
      "zh-TW": "登入",
      en: "Sign in",
      ko: "로그인",
      ja: "ログイン",
    }[locale];
    return (
      <div className="account-login-wrap">
        <button
          type="button"
          className="site-button small account-login"
          aria-label={t("用 Google 登录")}
          title={t("用 Google 登录")}
          onClick={() => void auth.signInWithGoogle()}
          disabled={!mounted || auth.signingIn}
        >
          {auth.signingIn ? t("正在登录") : signInLabel}
        </button>

        {auth.error && (
          <p className="account-login-error" role="alert">
            {authErrorText(auth.error, locale)}
          </p>
        )}
      </div>
    );
  }

  return (
    <Suspense
      fallback={<AccountAvatar name={auth.name || auth.email || ""} avatarUrl={auth.avatarUrl} />}
    >
      <SignedInMenu />
    </Suspense>
  );
}
