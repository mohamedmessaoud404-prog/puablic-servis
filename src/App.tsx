import { ApiProvider } from '@/app/providers/ApiProvider';
import { ClockProvider } from '@/app/providers/ClockProvider';
import { I18nProvider } from '@/app/providers/I18nProvider';
import { SessionProvider } from '@/app/providers/SessionProvider';
import { AppRouter } from '@/app/router';

export default function App() {
  return (
    <I18nProvider>
      <ApiProvider>
        <ClockProvider>
          <SessionProvider>
            <AppRouter />
          </SessionProvider>
        </ClockProvider>
      </ApiProvider>
    </I18nProvider>
  );
}
