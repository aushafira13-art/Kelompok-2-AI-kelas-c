import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PageMeta } from "@/components/shared/PageMeta";
import { ConfigNotice } from "@/components/shared/ConfigNotice";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { createRegisterSchema, type RegisterValues } from "@/lib/validation";
import { useAuth } from "@/features/auth/auth-context";

export function RegisterPage() {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { signUp } = useAuth();
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const schema = useMemo(() => createRegisterSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    const { error, needsConfirmation } = await signUp({
      name: values.name,
      email: values.email,
      password: values.password,
      locale: i18n.language === "id" ? "id" : "en",
    });
    if (error) {
      setFormError(error);
      return;
    }
    if (needsConfirmation) {
      setSentTo(values.email);
      return;
    }
    navigate("/app", { replace: true });
  };

  return (
    <>
      <PageMeta titleKey="auth.register.metaTitle" />
      <AuthLayout
      title={t("auth.register.title")}
      subtitle={t("auth.register.subtitle")}
      footer={
        <>
          {t("auth.register.hasAccount")}{" "}
          <Link to="/login" className="font-semibold text-primary-600 hover:underline">
            {t("auth.register.signIn")}
          </Link>
        </>
      }
    >
      <ConfigNotice />
      {sentTo ? (
        <div className="rounded-3xl border border-mint bg-mint-soft p-6">
          <h2 className="font-display text-lg font-semibold text-ink">{t("auth.register.checkEmail.title")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {t("auth.register.checkEmail.body", { email: sentTo })}
          </p>
          <Link to="/login" className="mt-4 inline-flex text-sm font-semibold text-primary-600 hover:underline">
            {t("auth.register.checkEmail.back")}
          </Link>
        </div>
      ) : (
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">{t("auth.fields.name")}</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder={t("auth.fields.namePlaceholder")}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            {...register("name")}
          />
          <FieldError id="name-error" message={errors.name?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">{t("auth.fields.email")}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.fields.emailPlaceholder")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
          <FieldError id="email-error" message={errors.email?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">{t("auth.fields.password")}</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("auth.fields.passwordPlaceholder")}
              className="pr-12"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? t("auth.fields.hidePassword") : t("auth.fields.showPassword")}
              className="absolute right-1 top-1 grid size-9 place-items-center rounded-full text-ink-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <FieldError id="password-error" message={errors.password?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">{t("auth.fields.confirmPassword")}</Label>
          <Input
            id="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder={t("auth.fields.passwordPlaceholder")}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined}
            {...register("confirmPassword")}
          />
          <FieldError id="confirm-password-error" message={errors.confirmPassword?.message} />
        </div>

        {formError ? (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {formError}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {t("auth.register.submit")}
        </Button>
        <p className="text-center text-xs leading-relaxed text-ink-muted">{t("auth.register.terms")}</p>
      </form>
      )}
      </AuthLayout>
    </>
  );
}
