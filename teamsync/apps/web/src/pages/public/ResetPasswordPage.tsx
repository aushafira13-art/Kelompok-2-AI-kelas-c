import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PageMeta } from "@/components/shared/PageMeta";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { useAuth } from "@/features/auth/auth-context";

type ResetValues = { password: string; confirmPassword: string };

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { loading, session, updatePassword } = useAuth();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z
        .object({
          password: z.string().min(8, t("validation.passwordMin")),
          confirmPassword: z.string().min(1, t("validation.required")),
        })
        .refine((values) => values.password === values.confirmPassword, {
          path: ["confirmPassword"],
          message: t("validation.passwordMismatch"),
        }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ResetValues) => {
    setFormError(null);
    const { error } = await updatePassword(values.password);
    if (error) {
      setFormError(error);
      return;
    }
    setDone(true);
  };

  return (
    <>
      <PageMeta titleKey="auth.reset.metaTitle" />
      <AuthLayout
        title={t("auth.reset.title")}
        subtitle={t("auth.reset.subtitle")}
        footer={
          <Link to="/login" className="font-semibold text-primary-600 hover:underline">
            {t("auth.forgot.back")}
          </Link>
        }
      >
        {loading ? (
          <div className="grid place-items-center py-6" role="status">
            <Loader2 className="size-5 animate-spin text-primary-500" aria-hidden="true" />
            <span className="sr-only">{t("app.actions.loading")}</span>
          </div>
        ) : !session ? (
          <div className="rounded-3xl border border-peach bg-peach-soft p-6 text-sm leading-relaxed text-amber-900">
            {t("auth.reset.invalidLink")}
          </div>
        ) : done ? (
          <div className="rounded-3xl border border-mint bg-mint-soft p-6 text-sm leading-relaxed text-ink-soft">
            {t("auth.reset.success")}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">{t("auth.fields.password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={t("auth.fields.passwordPlaceholder")}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
                {...register("password")}
              />
              <FieldError id="password-error" message={errors.password?.message} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword">{t("auth.fields.confirmPassword")}</Label>
              <Input
                id="confirmPassword"
                type="password"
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
              {t("auth.reset.submit")}
            </Button>
          </form>
        )}
      </AuthLayout>
    </>
  );
}
