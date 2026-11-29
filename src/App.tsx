import { useMatch } from './state/useMatch';
import { SettingsScreen } from './screens/SettingsScreen';
import { CoinFlipScreen } from './screens/CoinFlipScreen';
import { PrepScreen } from './screens/PrepScreen';
import { DraftScreen } from './screens/DraftScreen';

export default function App() {
  const [match, dispatch] = useMatch();

  switch (match.stage) {
    case 'settings':
      return <SettingsScreen match={match} dispatch={dispatch} />;
    case 'coinflip':
      return <CoinFlipScreen match={match} dispatch={dispatch} />;
    case 'prep':
      return <PrepScreen match={match} dispatch={dispatch} />;
    case 'draft':
      return <DraftScreen match={match} dispatch={dispatch} />;
  }
}
