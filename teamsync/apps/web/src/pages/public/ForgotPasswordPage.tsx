import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PageMeta } from "@/components/shared/PageMeta";
import { ConfigNotice } from "@/components/shared/ConfigNotice";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { createForgotPasswordSchema, type ForgotPasswordValues } from "@/lib/validation";
import { isSupabaseConfigured } from "@/lib/env";

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const schema = useMemo(() => createForgotPasswordSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (_values: ForgotPasswordValues) => {
    if (!isSupabaseConfigured) {
      toast.error(t("auth.configNotice.title"));
      return;
    }
    toast.error(t("auth.configNotice.title"));
  };

  return (
    <>
      <PageMeta titleKey="auth.forgot.metaTitle" />
      <AuthLayout
      title={t("auth.forgot.title")}
      subtitle={t("auth.forgot.subtitle")}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary-600 hover:underline">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {t("auth.forgot.back")}
        </Link>
      }
    >
      <ConfigNotice />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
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
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {t("auth.forgot.submit")}
        </Button>
      </form>
      </AuthLayout>
    </>
  );
}
