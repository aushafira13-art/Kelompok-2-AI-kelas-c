"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  loginAction,
  registerAction,
  type AuthFormState,
} from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

function PasswordInput({
  id,
  name,
  autoComplete,
  error,
  defaultValue,
}: {
  id: string;
  name: string;
  autoComplete: string;
  error?: string;
  defaultValue?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={8}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="pr-12"
        placeholder="Minimal 8 karakter"
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted hover:text-ink"
      >
        {visible ? (
          <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
        ) : (
          <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export function AuthForm({
  mode,
  nextPath,
  demoEmail,
  demoPassword,
}: {
  mode: "login" | "register";
  nextPath?: string;
  demoEmail?: string;
  demoPassword?: string;
}) {
  const action = mode === "login" ? loginAction : registerAction;
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    action,
    null,
  );
  const isLogin = mode === "login";

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {state?.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {!isLogin ? (
        <Field label="Nama panggilan" htmlFor="name" error={state?.fieldErrors?.name}>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={60}
            placeholder="Mis. Aulia"
            defaultValue={state?.values?.name}
            aria-invalid={state?.fieldErrors?.name ? true : undefined}
          />
        </Field>
      ) : null}

      <Field label="Email" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="nama@email.com"
          defaultValue={state?.values?.email ?? (isLogin ? demoEmail : undefined)}
          aria-invalid={state?.fieldErrors?.email ? true : undefined}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={state?.fieldErrors?.password}
        hint={isLogin ? undefined : "Gunakan minimal 8 karakter, jangan pakai tanggal lahir."}
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          error={state?.fieldErrors?.password}
          defaultValue={isLogin ? demoPassword : undefined}
        />
      </Field>

      {!isLogin ? (
        <Field
          label="Ulangi password"
          htmlFor="confirmPassword"
          error={state?.fieldErrors?.confirmPassword}
        >
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            error={state?.fieldErrors?.confirmPassword}
          />
        </Field>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Memproses…
          </>
        ) : isLogin ? (
          "Masuk"
        ) : (
          "Buat akun"
        )}
      </Button>

      <p className="pt-1 text-center text-sm text-muted">
        {isLogin ? (
          <>
            Belum punya akun?{" "}
            <Link href="/register" className="font-semibold text-brand-strong dark:text-brand">
              Daftar gratis
            </Link>
          </>
        ) : (
          <>
            Sudah punya akun?{" "}
            <Link href="/login" className="font-semibold text-brand-strong dark:text-brand">
              Masuk
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
