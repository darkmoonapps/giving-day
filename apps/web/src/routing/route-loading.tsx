import { LoadingState } from '@giving-day/ui';
import { useTranslation } from 'react-i18next';
import { AppChrome } from '../layout/app-chrome';

export function RouteLoading(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <AppChrome>
      <LoadingState label={t('loading')} />
    </AppChrome>
  );
}
