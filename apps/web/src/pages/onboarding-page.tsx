import { NativeSelect, Stack, TextInput } from '@mantine/core';
import {
  birthDateInputValue,
  onboardingFormSchema,
  toOnboardingRequest,
  type LanguageCode,
  type OnboardingFormValues,
} from '@giving-day/shared';
import {
  AppAlert,
  AppButton,
  AppText,
  AppTitle,
  LoadingState,
} from '@giving-day/ui';
import type { TFunction } from 'i18next';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../auth/session-provider';
import { postAuthPath } from '../join/join-token-storage';
import {
  canPromptInstall,
  promptInstall,
  shouldShowIosInstallHelp,
} from '../auth/pwa-install';
import {
  fetchVapidPublicKey,
  isWebPushSupported,
  subscribeAndSavePushSubscription,
} from '../auth/web-push';
import { LTR_INPUT_STYLES } from '../a11y/ltr-input-styles';
import { useLanguage } from '../i18n/use-language';
import { AppChrome } from '../layout/app-chrome';

const VALIDATION_KEYS = ['required', 'phone_e164', 'invalid_date'] as const;

type ValidationKey = (typeof VALIDATION_KEYS)[number];
type OnboardingPhase = 'form' | 'notifications' | 'install';

interface FormErrors {
  firstName?: string;
  lastName?: string;
  phone?: string;
  birthDate?: string;
}

function isValidationKey(value: string): value is ValidationKey {
  return (VALIDATION_KEYS as readonly string[]).includes(value);
}

function validationMessage(t: TFunction<'validation'>, key: string): string {
  return t(isValidationKey(key) ? key : 'required');
}

function inputValue(
  event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
): string {
  return event.currentTarget.value;
}

function emptyForm(locale: LanguageCode): OnboardingFormValues {
  return {
    firstName: '',
    lastName: '',
    phone: '',
    birthDate: '',
    locale,
  };
}

export function OnboardingPage(): JSX.Element {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const { t: tValidation } = useTranslation('validation');
  const { language, setLanguage } = useLanguage();
  const { user, completeOnboarding, markReady } = useSession();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<OnboardingPhase>('form');
  const [values, setValues] = useState<OnboardingFormValues>(() =>
    emptyForm(language)
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationHint, setNotificationHint] = useState<
    'denied' | 'unsupported' | 'error' | null
  >(null);

  const shouldOfferNotifications = async (): Promise<boolean> => {
    if (!isWebPushSupported()) {
      return false;
    }

    try {
      const vapid = await fetchVapidPublicKey();
      return (
        vapid.configured &&
        vapid.publicKey !== null &&
        vapid.publicKey.length > 0
      );
    } catch {
      // Keep the prompt when the key lookup fails; enable still handles errors.
      return true;
    }
  };

  useEffect(() => {
    if (user === null) {
      return;
    }

    setValues({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      phone: user.phone ?? '',
      birthDate: birthDateInputValue(user.birthDate),
      locale: user.locale,
    });
  }, [user]);

  const finishAndGoHome = (): void => {
    markReady();
    void navigate(postAuthPath(), { replace: true });
  };

  const continueAfterNotifications = async (): Promise<void> => {
    if (canPromptInstall()) {
      await promptInstall();
    }

    if (shouldShowIosInstallHelp()) {
      setPhase('install');
      return;
    }

    finishAndGoHome();
  };

  const handleEnableNotifications = async (): Promise<void> => {
    setNotificationBusy(true);
    setNotificationHint(null);

    try {
      const result = await subscribeAndSavePushSubscription();
      if (result.status === 'permission_denied') {
        setNotificationHint('denied');
        return;
      }
      if (result.status === 'not_configured') {
        await continueAfterNotifications();
        return;
      }
      if (result.status === 'unsupported') {
        setNotificationHint('unsupported');
        return;
      }
      if (result.status === 'error') {
        setNotificationHint('error');
        return;
      }

      await continueAfterNotifications();
    } finally {
      setNotificationBusy(false);
    }
  };

  const handleSkipNotifications = async (): Promise<void> => {
    setNotificationBusy(true);
    setNotificationHint(null);
    try {
      await continueAfterNotifications();
    } finally {
      setNotificationBusy(false);
    }
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    setSubmitError(false);

    const parsed = onboardingFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          typeof key === 'string' &&
          nextErrors[key as keyof FormErrors] === undefined
        ) {
          nextErrors[key as keyof FormErrors] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      await completeOnboarding(toOnboardingRequest(parsed.data));
      await setLanguage(parsed.data.locale);
      if (await shouldOfferNotifications()) {
        setPhase('notifications');
        return;
      }
      await continueAfterNotifications();
    } catch {
      setSubmitError(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (phase === 'notifications') {
    return (
      <AppChrome>
        <Stack gap="lg" component="section" data-testid="notification-prompt">
          <div>
            <AppTitle order={1}>{t('notifications_title')}</AppTitle>
            <AppText mt="xs">{t('notifications_body')}</AppText>
          </div>

          {notificationHint === 'denied' ? (
            <AppAlert
              color="yellow"
              title={t('notifications_denied_title')}
              data-testid="notification-denied"
            >
              {t('notifications_denied_body')}
            </AppAlert>
          ) : null}
          {notificationHint === 'unsupported' ? (
            <AppAlert
              color="yellow"
              title={t('notifications_unsupported_title')}
              data-testid="notification-unsupported"
            >
              {t('notifications_unsupported_body')}
            </AppAlert>
          ) : null}
          {notificationHint === 'error' ? (
            <AppAlert
              color="red"
              title={tCommon('error.unexpected_title')}
              data-testid="notification-error"
            >
              {t('notifications_error_body')}
            </AppAlert>
          ) : null}

          <Stack gap="sm">
            {notificationHint === null ? (
              <AppButton
                disabled={notificationBusy}
                data-testid="notification-enable"
                onClick={() => {
                  void handleEnableNotifications();
                }}
              >
                {notificationBusy
                  ? t('notifications_enabling')
                  : t('notifications_enable')}
              </AppButton>
            ) : null}
            <AppButton
              variant="light"
              disabled={notificationBusy}
              data-testid="notification-skip"
              onClick={() => {
                void handleSkipNotifications();
              }}
            >
              {notificationHint === null
                ? t('notifications_skip')
                : t('notifications_continue')}
            </AppButton>
          </Stack>
        </Stack>
      </AppChrome>
    );
  }

  if (phase === 'install') {
    return (
      <AppChrome>
        <Stack gap="lg" component="section" data-testid="install-help">
          <div>
            <AppTitle order={1}>{t('install_title')}</AppTitle>
            <AppText mt="xs">{t('install_ios_body')}</AppText>
          </div>
          <AppButton
            onClick={() => {
              finishAndGoHome();
            }}
          >
            {t('install_continue')}
          </AppButton>
        </Stack>
      </AppChrome>
    );
  }

  return (
    <AppChrome>
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        data-testid="onboarding-page"
      >
        <Stack gap="lg">
          <div>
            <AppTitle order={1}>{t('onboarding_title')}</AppTitle>
            <AppText c="dimmed" mt="xs">
              {t('onboarding_subtitle')}
            </AppText>
          </div>

          {submitError ? (
            <AppAlert
              color="red"
              title={tCommon('error.unexpected_title')}
              data-testid="onboarding-error"
            >
              {t('onboarding_error')}
            </AppAlert>
          ) : null}

          <TextInput
            name="firstName"
            label={t('first_name')}
            value={values.firstName}
            onChange={(event) => {
              const firstName = inputValue(event);
              setValues((current) => ({
                ...current,
                firstName,
              }));
            }}
            error={
              errors.firstName === undefined
                ? undefined
                : validationMessage(tValidation, errors.firstName)
            }
            required
            withAsterisk
            autoComplete="given-name"
          />
          <TextInput
            name="lastName"
            label={t('last_name')}
            value={values.lastName}
            onChange={(event) => {
              const lastName = inputValue(event);
              setValues((current) => ({
                ...current,
                lastName,
              }));
            }}
            error={
              errors.lastName === undefined
                ? undefined
                : validationMessage(tValidation, errors.lastName)
            }
            required
            withAsterisk
            autoComplete="family-name"
          />
          <TextInput
            name="phone"
            label={t('phone')}
            description={t('phone_hint')}
            value={values.phone}
            onChange={(event) => {
              const phone = inputValue(event);
              setValues((current) => ({
                ...current,
                phone,
              }));
            }}
            error={
              errors.phone === undefined
                ? undefined
                : validationMessage(tValidation, errors.phone)
            }
            required
            withAsterisk
            autoComplete="tel"
            inputMode="tel"
            styles={LTR_INPUT_STYLES}
          />
          <TextInput
            name="birthDate"
            type="date"
            label={t('birth_date')}
            description={t('birth_date_optional')}
            value={values.birthDate ?? ''}
            onChange={(event) => {
              const birthDate = inputValue(event);
              setValues((current) => ({
                ...current,
                birthDate,
              }));
            }}
            error={
              errors.birthDate === undefined
                ? undefined
                : validationMessage(tValidation, errors.birthDate)
            }
            autoComplete="bday"
          />
          {user?.email ? (
            <TextInput
              name="email"
              type="email"
              label={t('email')}
              description={t('email_from_provider')}
              value={user.email}
              readOnly
            />
          ) : null}
          <NativeSelect
            name="locale"
            label={t('preferred_language')}
            value={values.locale}
            data={[
              { value: 'he', label: tCommon('language.he') },
              { value: 'en', label: tCommon('language.en') },
            ]}
            onChange={(event) => {
              const nextLocale = inputValue(event) === 'en' ? 'en' : 'he';
              setValues((current) => ({
                ...current,
                locale: nextLocale,
              }));
              void setLanguage(nextLocale);
            }}
          />

          <AppButton type="submit" disabled={submitting}>
            {submitting ? t('submitting') : t('submit_profile')}
          </AppButton>
          {submitting ? <LoadingState label={t('submitting')} /> : null}
        </Stack>
      </form>
    </AppChrome>
  );
}
